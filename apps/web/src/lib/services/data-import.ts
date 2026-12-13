import "server-only";

import { getAuthorizedSession } from "@/lib/auth/session";
import type {
  ClassImportPayload,
  DisciplineImportPayload,
  EnvironmentImportPayload,
  ImportApplyResult,
  ImportLookup,
  ImportPlan,
  ImportPlanRecord,
  TeacherImportPayload,
} from "@/lib/import/types";
import { parseWorkbook } from "@/lib/import/parse";
import { normalizeKey, validateImport } from "@/lib/import/validate";
import { createClient } from "@/lib/supabase/server";
import { getSchoolSettings } from "@/lib/data/settings";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type ImportActionResult =
  | { ok: true; mode: "preview"; plan: ImportPlan }
  | {
      ok: true;
      mode: "applied";
      result: ImportApplyResult;
    }
  | { ok: false; error: string };

async function loadLookup(): Promise<
  { ok: true; lookup: ImportLookup } | { ok: false; error: string }
> {
  const supabase = await createClient();

  const [settings, disciplines, teachers, classes, environments, teacherDisciplines] =
    await Promise.all([
      getSchoolSettings(),
      supabase.from("disciplines").select("*"),
      supabase.from("teachers").select("*"),
      supabase.from("classes").select("*"),
      supabase.from("environments").select("*"),
      supabase.from("teacher_disciplines").select("*"),
    ]);

  const error =
    settings.error ??
    disciplines.error ??
    teachers.error ??
    classes.error ??
    environments.error ??
    teacherDisciplines.error;

  if (error || !settings.data) {
    return {
      ok: false,
      error: "Não foi possível carregar os cadastros para validar o arquivo.",
    };
  }

  const teacherDisciplineIds: Record<string, string[]> = {};
  for (const link of teacherDisciplines.data ?? []) {
    const list = teacherDisciplineIds[link.teacher_id] ?? [];
    list.push(link.discipline_id);
    teacherDisciplineIds[link.teacher_id] = list;
  }

  return {
    ok: true,
    lookup: {
      weekdays: settings.data.active_weekdays,
      periodsPerDay: settings.data.periods_per_day,
      disciplines: disciplines.data ?? [],
      teachers: teachers.data ?? [],
      classes: classes.data ?? [],
      environments: environments.data ?? [],
      teacherDisciplineIds,
    },
  };
}

function failure(
  results: ImportApplyResult["results"],
  record: ImportPlanRecord,
  error: string,
) {
  results.push({
    entity: record.entity,
    key: record.key,
    ok: false,
    error,
  });
}

/**
 * Lê o arquivo enviado, valida e, quando confirmado e sem erros, grava os
 * registros usando as mesmas funções e regras dos formulários.
 */
export async function importData(
  formData: FormData,
): Promise<ImportActionResult> {
  const authorization = await getAuthorizedSession("import.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const file = formData.get("file");
  const confirm = String(formData.get("confirm") ?? "") === "1";

  if (!(file instanceof File)) {
    return { ok: false, error: "Selecione um arquivo .xlsx." };
  }

  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { ok: false, error: "O arquivo precisa ser .xlsx." };
  }

  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: "O arquivo passa de 5 MB." };
  }

  let raw;
  try {
    raw = await parseWorkbook(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    console.error("Erro ao ler planilha de importação:", error);
    return {
      ok: false,
      error: "Não foi possível ler o arquivo. Use o modelo .xlsx do Horaria.",
    };
  }

  const loaded = await loadLookup();

  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const plan = validateImport(raw, loaded.lookup);

  if (!confirm) {
    return { ok: true, mode: "preview", plan };
  }

  if (plan.summary.errors > 0) {
    return {
      ok: false,
      error: "O arquivo ainda tem erros. Corrija-os e valide novamente.",
    };
  }

  if (plan.records.length === 0) {
    return { ok: false, error: "Nada para importar." };
  }

  const results: ImportApplyResult["results"] = [];
  const supabase = await createClient();

  // 1. Disciplinas
  for (const record of plan.records.filter(
    (item) => item.entity === "discipline",
  )) {
    const payload = record.payload as DisciplineImportPayload;
    const values = {
      name: payload.name,
      short_name: payload.short_name,
      color_key: payload.color_key,
      default_weekly_periods: payload.default_weekly_periods,
      requires_environment: payload.requires_environment,
      allows_consecutive: payload.allows_consecutive,
    };

    const { error } = payload.id
      ? await supabase.from("disciplines").update(values).eq("id", payload.id)
      : await supabase.from("disciplines").insert(values);

    if (error) {
      console.error("Importação de disciplina:", error.message);
      failure(results, record, error.message);
    } else {
      results.push({ entity: record.entity, key: record.key, ok: true });
    }
  }

  const disciplinesResult = await supabase.from("disciplines").select("*");
  const disciplineBySigla = new Map(
    (disciplinesResult.data ?? []).map((discipline) => [
      normalizeKey(discipline.short_name),
      discipline,
    ]),
  );

  // 2. Professores
  for (const record of plan.records.filter(
    (item) => item.entity === "teacher",
  )) {
    const payload = record.payload as TeacherImportPayload;
    const disciplineIds = payload.discipline_siglas
      .map((sigla) => disciplineBySigla.get(normalizeKey(sigla))?.id)
      .filter((value): value is string => Boolean(value));

    const { error } = await supabase.rpc("save_teacher", {
      payload: {
        id: payload.id ?? null,
        full_name: payload.full_name,
        functional_id: payload.functional_id,
        email: payload.email,
        phone: payload.phone,
        contract_hours: payload.contract_hours,
        weekly_teaching_periods: payload.weekly_teaching_periods,
        weekly_planning_periods: payload.weekly_planning_periods,
        profile_id: payload.profile_id,
        notes: payload.notes,
        discipline_ids: disciplineIds,
      },
    });

    if (error) {
      console.error("Importação de professor:", error.message);
      failure(results, record, error.message);
    } else {
      results.push({ entity: record.entity, key: record.key, ok: true });
    }
  }

  const teachersResult = await supabase.from("teachers").select("*");
  const teacherByFunctional = new Map(
    (teachersResult.data ?? [])
      .filter((teacher) => teacher.functional_id)
      .map((teacher) => [normalizeKey(teacher.functional_id), teacher]),
  );
  const teacherByName = new Map(
    (teachersResult.data ?? []).map((teacher) => [
      normalizeKey(teacher.full_name),
      teacher,
    ]),
  );

  // 3. Turmas (com a grade completa)
  for (const record of plan.records.filter((item) => item.entity === "class")) {
    const payload = record.payload as ClassImportPayload;
    const disciplines = payload.disciplines.map((item) => ({
      discipline_id:
        disciplineBySigla.get(normalizeKey(item.discipline_sigla))?.id ?? null,
      weekly_periods: item.weekly_periods,
      teacher_id: item.teacher_matricula
        ? (teacherByFunctional.get(normalizeKey(item.teacher_matricula))?.id ??
          null)
        : item.teacher_name
          ? (teacherByName.get(normalizeKey(item.teacher_name))?.id ?? null)
          : null,
    }));

    const { error } = await supabase.rpc("save_class", {
      payload: {
        id: payload.id ?? null,
        name: payload.name,
        grade_level: payload.grade_level,
        shift: payload.shift,
        student_count: payload.student_count,
        days_per_week: payload.days_per_week,
        periods_per_day: payload.periods_per_day,
        notes: payload.notes,
        disciplines,
      },
    });

    if (error) {
      console.error("Importação de turma:", error.message);
      failure(results, record, error.message);
    } else {
      results.push({ entity: record.entity, key: record.key, ok: true });
    }
  }

  // 4. Ambientes (somente novos, conforme o plano)
  const classesResult = await supabase.from("classes").select("id, name");
  const classByName = new Map(
    (classesResult.data ?? []).map((schoolClass) => [
      normalizeKey(schoolClass.name),
      schoolClass,
    ]),
  );
  const teacherFullByName = new Map(
    (teachersResult.data ?? []).map((teacher) => [
      normalizeKey(teacher.full_name),
      teacher,
    ]),
  );

  for (const record of plan.records.filter(
    (item) => item.entity === "environment",
  )) {
    const payload = record.payload as EnvironmentImportPayload;

    const { error } = await supabase.rpc("save_environment", {
      payload: {
        name: payload.name,
        description: payload.description,
        capacity: payload.capacity === null ? null : String(payload.capacity),
        restrictions: null,
        discipline_ids: payload.discipline_siglas
          .map((sigla) => disciplineBySigla.get(normalizeKey(sigla))?.id)
          .filter((value): value is string => Boolean(value)),
        teacher_ids: payload.teacher_names
          .map((name) => teacherFullByName.get(normalizeKey(name))?.id)
          .filter((value): value is string => Boolean(value)),
        class_ids: payload.class_names
          .map((name) => classByName.get(normalizeKey(name))?.id)
          .filter((value): value is string => Boolean(value)),
        blocks: payload.blocks,
      },
    });

    if (error) {
      console.error("Importação de ambiente:", error.message);
      failure(results, record, error.message);
    } else {
      results.push({ entity: record.entity, key: record.key, ok: true });
    }
  }

  const succeeded = results.filter((item) => item.ok).length;

  return {
    ok: true,
    mode: "applied",
    result: {
      results,
      summary: { succeeded, failed: results.length - succeeded },
    },
  };
}
