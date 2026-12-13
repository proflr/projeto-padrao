import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import {
  getApprovedScheduleVersion,
  getScheduleContext,
  getScheduleVersion,
} from "@/lib/data/schedule";
import { getEngineUrl } from "@/lib/env";
import {
  buildSolveRequest,
  type EngineSolveRequest,
  type EngineSolveResult,
} from "@/lib/schedule/build-request";
import { detectVersionConflicts } from "@/lib/schedule/conflicts";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json, ScheduleEntryRow } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  approveVersionSchema,
  generateScheduleSchema,
  moveEntrySchema,
  removeEntrySchema,
} from "@/lib/validation/schedule";

export type ScheduleRunResult =
  | { ok: true; versionId: string }
  | { ok: false; error: string; diagnostics?: string[] };

function revalidateSchedule(versionId?: string) {
  revalidatePath("/schedule");
  revalidatePath("/modules");
  revalidatePath("/dashboard");

  if (versionId) {
    revalidatePath(`/schedule/${versionId}`);
  }
}

async function callEngine(
  request: EngineSolveRequest,
): Promise<{ ok: true; result: EngineSolveResult } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    (request.time_limit_seconds + 30) * 1000,
  );

  try {
    const response = await fetch(`${getEngineUrl()}/solve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("Motor respondeu com erro HTTP:", response.status);
      return {
        ok: false,
        error: `O motor de montagem respondeu com status ${response.status}.`,
      };
    }

    return { ok: true, result: (await response.json()) as EngineSolveResult };
  } catch (error) {
    console.error("Erro ao chamar o motor de montagem:", error);
    return {
      ok: false,
      error:
        "Motor de montagem indisponível. Verifique se o serviço do motor está em execução e tente novamente.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function entriesFromResult(result: EngineSolveResult): Json[] {
  return [
    ...result.lessons.map((lesson) => ({
      kind: "lesson",
      class_id: lesson.class_id,
      discipline_id: lesson.discipline_id,
      teacher_id: lesson.teacher_id,
      environment_id: lesson.environment_id,
      planning_category_id: null,
      weekday: lesson.weekday,
      period: lesson.period,
      locked: false,
    })),
    ...result.planning.map((planning) => ({
      kind: "planning",
      class_id: null,
      discipline_id: null,
      teacher_id: planning.teacher_id,
      environment_id: null,
      planning_category_id: planning.planning_category_id,
      weekday: planning.weekday,
      period: planning.period,
      locked: false,
    })),
  ];
}

function mapScheduleError(error: { code?: string; message: string }): string {
  if (error.code === "42501") {
    return "Você não tem permissão para esta operação.";
  }

  if (error.code === "23505") {
    return "A operação criaria um conflito de turma, professor ou ambiente no mesmo período.";
  }

  if (error.code === "23514" || error.code === "P0002") {
    return error.message;
  }

  console.error("Erro no sistema de montagem:", error.code, error.message);
  return "Não foi possível concluir a operação.";
}

/** Executa o motor CP-SAT e grava o resultado como uma versão em rascunho. */
export async function generateSchedule(
  input: unknown,
): Promise<ScheduleRunResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = generateScheduleSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors) };
  }

  const context = await getScheduleContext();

  if (context.error || !context.data) {
    return {
      ok: false,
      error: context.error ?? "Não foi possível carregar os dados da montagem.",
    };
  }

  const schedulableClasses = context.data.classes.filter(
    (schoolClass) =>
      schoolClass.status === "active" && schoolClass.disciplines.length > 0,
  );

  if (schedulableClasses.length === 0) {
    return {
      ok: false,
      error:
        "Nenhuma turma ativa tem grade cadastrada. Distribua as disciplinas nas turmas antes de montar.",
    };
  }

  let fixedEntries: ScheduleEntryRow[] = [];

  if (parsed.data.mode === "partial") {
    const approved = await getApprovedScheduleVersion();

    if (approved.error || !approved.data) {
      return {
        ok: false,
        error:
          "Não há versão aprovada para preservar. Use a montagem completa primeiro.",
      };
    }

    const detail = await getScheduleVersion(approved.data.id);

    if (detail.error || !detail.data) {
      return {
        ok: false,
        error:
          detail.error ?? "Não foi possível carregar a versão aprovada atual.",
      };
    }

    fixedEntries = detail.data.entries;
  }

  const request = buildSolveRequest({
    context: context.data,
    mode: parsed.data.mode,
    fixedEntries,
    timeLimitSeconds: parsed.data.time_limit_seconds,
  });

  const engine = await callEngine(request);

  if (!engine.ok) {
    return { ok: false, error: engine.error };
  }

  if (
    engine.result.status === "infeasible" ||
    engine.result.status === "unknown"
  ) {
    return {
      ok: false,
      error:
        engine.result.status === "infeasible"
          ? "Não foi possível montar uma grade válida com os dados atuais."
          : "A busca terminou sem confirmar uma grade. Aumente o tempo limite.",
      diagnostics:
        engine.result.diagnostics.length > 0
          ? engine.result.diagnostics
          : [engine.result.message],
    };
  }

  if (engine.result.lessons.length === 0 && engine.result.planning.length === 0) {
    return {
      ok: false,
      error: "O motor não retornou nenhuma aula. Confira a grade das turmas.",
    };
  }

  const name =
    parsed.data.name ??
    `Montagem ${new Date().toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
    })}`;

  const supabase = await createClient();
  const { data: versionId, error } = await supabase.rpc(
    "save_schedule_version",
    {
      payload: {
        name,
        mode: parsed.data.mode,
        engine_status: engine.result.status,
        stats: engine.result.stats,
        diagnostics: engine.result.diagnostics,
        preferences: {
          met: engine.result.preferences_met,
          total: engine.result.preferences_total,
        },
        entries: entriesFromResult(engine.result),
      } satisfies Json,
    },
  );

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.generated",
    entity: "schedule_versions",
    entityId: versionId,
    details: {
      name,
      mode: parsed.data.mode,
      engine_status: engine.result.status,
      stats: engine.result.stats,
      diagnostics: engine.result.diagnostics,
    } satisfies Json,
  });

  revalidateSchedule(versionId);

  return { ok: true, versionId };
}

/**
 * Cria uma simulação: rascunho com cópia da versão de origem. A versão original
 * permanece intacta até a aprovação da simulação.
 */
export async function startScheduleSimulation(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = approveVersionSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_schedule_version", {
    payload: { source_version_id: parsed.data.id } satisfies Json,
  });

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.simulation_started",
    entity: "schedule_versions",
    entityId: data,
    details: { source_version_id: parsed.data.id } satisfies Json,
  });

  revalidateSchedule(data);

  return { ok: true, data: { id: data } };
}

/**
 * Restaura uma versão antiga como novo rascunho. O histórico nunca é
 * sobrescrito: a versão restaurada é uma cópia que precisa de nova aprovação.
 */
export async function restoreScheduleVersion(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = approveVersionSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: source, error: readError } = await supabase
    .from("schedule_versions")
    .select("id, name")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError || !source) {
    return {
      ok: false,
      error: readError
        ? "Não foi possível carregar a versão de origem."
        : "Versão não encontrada.",
    };
  }

  const { data, error } = await supabase.rpc("duplicate_schedule_version", {
    payload: {
      source_version_id: source.id,
      name: `Restauração de ${source.name}`,
    } satisfies Json,
  });

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.restored",
    entity: "schedule_versions",
    entityId: data,
    details: {
      source_version_id: source.id,
      source_name: source.name,
    } satisfies Json,
  });

  revalidateSchedule(data);

  return { ok: true, data: { id: data } };
}

/** Descarta uma simulação/rascunho (exclusão lógica via status arquivado). */
export async function discardScheduleVersion(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = approveVersionSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: version, error: readError } = await supabase
    .from("schedule_versions")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    return { ok: false, error: "Não foi possível carregar a versão." };
  }

  if (!version) {
    return { ok: false, error: "Versão não encontrada." };
  }

  if (version.status !== "draft") {
    return {
      ok: false,
      error: "Somente rascunhos podem ser descartados.",
    };
  }

  const { error } = await supabase
    .from("schedule_versions")
    .update({ status: "archived" })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.discarded",
    entity: "schedule_versions",
    entityId: parsed.data.id,
    details: { name: version.name } satisfies Json,
  });

  revalidateSchedule(parsed.data.id);

  return { ok: true };
}

/** Aprova a versão em rascunho; a anterior aprovada vira substituída. */
export async function approveScheduleVersion(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = approveVersionSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  // Nunca aprovar uma grade com conflito crítico.
  const [context, detail] = await Promise.all([
    getScheduleContext(),
    getScheduleVersion(parsed.data.id),
  ]);

  if (context.error || !context.data) {
    return {
      ok: false,
      error: context.error ?? "Não foi possível conferir os conflitos.",
    };
  }

  if (detail.error || !detail.data) {
    return { ok: false, error: detail.error ?? "Versão não encontrada." };
  }

  if (detail.data.version.status !== "draft") {
    return { ok: false, error: "Somente versões em rascunho podem ser aprovadas." };
  }

  const conflicts = detectVersionConflicts({
    version: detail.data.version,
    entries: detail.data.entries,
    context: context.data,
  });
  const critical = conflicts.filter((conflict) => conflict.severity === "critical");

  if (critical.length > 0) {
    const types = [...new Set(critical.map((conflict) => conflict.type))];
    return {
      ok: false,
      error: `Esta versão tem ${critical.length} conflito(s) crítico(s): ${types
        .slice(0, 3)
        .join(", ")}. Corrija antes de aprovar.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_schedule_version", {
    payload: { id: parsed.data.id } satisfies Json,
  });

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.approved",
    entity: "schedule_versions",
    entityId: parsed.data.id,
    details: {} satisfies Json,
  });

  revalidateSchedule(parsed.data.id);

  return { ok: true };
}

async function loadDraftEntry(entryId: string, versionId: string) {
  const supabase = await createClient();

  const { data: version, error: versionError } = await supabase
    .from("schedule_versions")
    .select("*")
    .eq("id", versionId)
    .maybeSingle();

  if (versionError || !version) {
    return {
      ok: false as const,
      error: versionError
        ? "Não foi possível carregar a versão."
        : "Versão não encontrada.",
    };
  }

  if (version.status !== "draft") {
    return {
      ok: false as const,
      error:
        "Esta versão não é mais um rascunho. Crie uma nova montagem para alterar.",
    };
  }

  const { data: entry, error: entryError } = await supabase
    .from("schedule_entries")
    .select("*")
    .eq("id", entryId)
    .eq("version_id", versionId)
    .maybeSingle();

  if (entryError || !entry) {
    return {
      ok: false as const,
      error: entryError ? "Não foi possível carregar a aula." : "Aula não encontrada.",
    };
  }

  return { ok: true as const, supabase, entry };
}

export type ImproveScheduleResult =
  | {
      ok: true;
      versionId: string;
      stats: Record<string, number>;
      conflictsBefore: number;
      conflictsAfter: number | null;
    }
  | { ok: false; error: string; diagnostics?: string[] };

/**
 * Melhora um rascunho com conflitos: cria uma simulação, preserva as entradas
 * sem conflito e deixa o motor redistribuir as demais. A versão de origem nunca
 * é alterada; a proposta precisa de aprovação humana.
 */
export async function improveSchedule(
  input: unknown,
): Promise<ImproveScheduleResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = approveVersionSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors) };
  }

  const [context, detail] = await Promise.all([
    getScheduleContext(),
    getScheduleVersion(parsed.data.id),
  ]);

  if (context.error || !context.data) {
    return {
      ok: false,
      error: context.error ?? "Não foi possível carregar os dados da escola.",
    };
  }

  if (detail.error || !detail.data) {
    return {
      ok: false,
      error: detail.error ?? "Versão não encontrada.",
    };
  }

  const { version, entries } = detail.data;

  if (version.status !== "draft") {
    return {
      ok: false,
      error:
        "A otimização só altera rascunhos. Crie uma simulação a partir da versão aprovada.",
    };
  }

  const conflicts = detectVersionConflicts({
    version,
    entries,
    context: context.data,
  });

  if (conflicts.length === 0) {
    return { ok: false, error: "Nenhum conflito identificado nesta versão." };
  }

  const conflicting = new Set(
    conflicts
      .map((conflict) => conflict.entryId)
      .filter((value): value is string => Boolean(value)),
  );
  const fixedEntries = entries.filter((entry) => !conflicting.has(entry.id));

  const supabase = await createClient();
  const { data: draftId, error: copyError } = await supabase.rpc(
    "duplicate_schedule_version",
    {
      payload: {
        source_version_id: parsed.data.id,
        name: `Otimização de ${version.name}`,
      } satisfies Json,
    },
  );

  if (copyError || !draftId) {
    return {
      ok: false,
      error: copyError
        ? mapScheduleError(copyError)
        : "Não foi possível criar a simulação.",
    };
  }

  const request = buildSolveRequest({
    context: context.data,
    mode: "partial",
    fixedEntries,
    timeLimitSeconds: 40,
  });

  const engine = await callEngine(request);

  if (
    !engine.ok ||
    engine.result.status === "infeasible" ||
    engine.result.status === "unknown"
  ) {
    await supabase
      .from("schedule_versions")
      .update({ status: "archived" })
      .eq("id", draftId);

    return {
      ok: false,
      error: engine.ok
        ? "O motor não encontrou uma grade válida preservando as aulas sem conflito."
        : engine.error,
      diagnostics: engine.ok ? engine.result.diagnostics : undefined,
    };
  }

  const { error: saveError } = await supabase.rpc("save_schedule_version", {
    payload: {
      id: draftId,
      name: `Otimização de ${version.name}`,
      mode: "manual",
      engine_status: engine.result.status,
      stats: engine.result.stats,
      diagnostics: engine.result.diagnostics,
      preferences: {
        met: engine.result.preferences_met,
        total: engine.result.preferences_total,
      },
      entries: entriesFromResult(engine.result),
    } satisfies Json,
  });

  if (saveError) {
    await supabase
      .from("schedule_versions")
      .update({ status: "archived" })
      .eq("id", draftId);

    return { ok: false, error: mapScheduleError(saveError) };
  }

  await recordAudit(supabase, {
    action: "schedule.improved",
    entity: "schedule_versions",
    entityId: draftId,
    details: {
      source_version_id: parsed.data.id,
      conflicts_before: conflicts.length,
      stats: engine.result.stats,
    } satisfies Json,
  });

  const afterDetail = await getScheduleVersion(draftId);
  const conflictsAfter = afterDetail.data
    ? detectVersionConflicts({
        version: afterDetail.data.version,
        entries: afterDetail.data.entries,
        context: context.data,
      }).length
    : null;

  revalidateSchedule(draftId);

  return {
    ok: true,
    versionId: draftId,
    stats: engine.result.stats,
    conflictsBefore: conflicts.length,
    conflictsAfter,
  };
}

/** Move uma aula ou planejamento dentro de um rascunho, com validação imediata. */
export async function moveScheduleEntry(input: unknown): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = moveEntrySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const loaded = await loadDraftEntry(
    parsed.data.entry_id,
    parsed.data.version_id,
  );

  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { supabase, entry } = loaded;
  const { weekday, period } = parsed.data;

  if (entry.weekday === weekday && entry.period === period) {
    return { ok: true };
  }

  // Planejamento também respeita as regras da própria categoria.
  if (entry.kind === "planning" && entry.planning_category_id) {
    const { data: category } = await supabase
      .from("planning_categories")
      .select("name, allowed_weekdays, allowed_periods")
      .eq("id", entry.planning_category_id)
      .maybeSingle();

    if (
      category &&
      (!category.allowed_weekdays.includes(weekday) ||
        !category.allowed_periods.includes(period))
    ) {
      return {
        ok: false,
        error: `${category.name} não permite este dia/período.`,
      };
    }
  }

  if (entry.teacher_id) {
    const submission = await supabase
      .from("availability_submissions")
      .select("id")
      .eq("teacher_id", entry.teacher_id)
      .maybeSingle();

    if (submission.data) {
      const unavailable = await supabase
        .from("availability_slots")
        .select("weekday")
        .eq("submission_id", submission.data.id)
        .eq("weekday", weekday)
        .eq("period", period)
        .eq("kind", "unavailable")
        .maybeSingle();

      if (unavailable.data) {
        return {
          ok: false,
          error: "O professor está indisponível neste período.",
        };
      }
    }

    const teacherConflict = await supabase
      .from("schedule_entries")
      .select("id")
      .eq("version_id", parsed.data.version_id)
      .eq("teacher_id", entry.teacher_id)
      .eq("weekday", weekday)
      .eq("period", period)
      .neq("id", entry.id)
      .limit(1);

    if ((teacherConflict.data ?? []).length > 0) {
      return {
        ok: false,
        error: "O professor já tem atividade neste período.",
      };
    }
  }

  if (entry.class_id) {
    const classConflict = await supabase
      .from("schedule_entries")
      .select("id")
      .eq("version_id", parsed.data.version_id)
      .eq("class_id", entry.class_id)
      .eq("weekday", weekday)
      .eq("period", period)
      .neq("id", entry.id)
      .limit(1);

    if ((classConflict.data ?? []).length > 0) {
      return { ok: false, error: "A turma já tem aula neste período." };
    }
  }

  if (entry.environment_id) {
    const environmentConflict = await supabase
      .from("schedule_entries")
      .select("id")
      .eq("version_id", parsed.data.version_id)
      .eq("environment_id", entry.environment_id)
      .eq("weekday", weekday)
      .eq("period", period)
      .neq("id", entry.id)
      .limit(1);

    if ((environmentConflict.data ?? []).length > 0) {
      return { ok: false, error: "O ambiente já está em uso neste período." };
    }
  }

  const { error } = await supabase
    .from("schedule_entries")
    .update({ weekday, period })
    .eq("id", entry.id)
    .eq("version_id", parsed.data.version_id);

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.entry_moved",
    entity: "schedule_entries",
    entityId: entry.id,
    details: {
      version_id: parsed.data.version_id,
      before: { weekday: entry.weekday, period: entry.period },
      after: { weekday, period },
    } satisfies Json,
  });

  revalidateSchedule(parsed.data.version_id);

  return { ok: true };
}

/** Remove uma entrada do rascunho (o período volta a ficar livre). */
export async function removeScheduleEntry(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("schedule.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = removeEntrySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const loaded = await loadDraftEntry(
    parsed.data.entry_id,
    parsed.data.version_id,
  );

  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { supabase, entry } = loaded;
  const { error } = await supabase
    .from("schedule_entries")
    .delete()
    .eq("id", entry.id)
    .eq("version_id", parsed.data.version_id);

  if (error) {
    return { ok: false, error: mapScheduleError(error) };
  }

  await recordAudit(supabase, {
    action: "schedule.entry_removed",
    entity: "schedule_entries",
    entityId: entry.id,
    details: {
      version_id: parsed.data.version_id,
      kind: entry.kind,
      weekday: entry.weekday,
      period: entry.period,
      class_id: entry.class_id,
      teacher_id: entry.teacher_id,
    } satisfies Json,
  });

  revalidateSchedule(parsed.data.version_id);

  return { ok: true };
}
