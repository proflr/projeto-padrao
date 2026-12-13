import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { ClassRow, Json } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  classSchema,
  classStatusSchema,
  updateClassSchema,
  type ClassInput,
} from "@/lib/validation/classes";

function revalidateClasses() {
  revalidatePath("/classes");
  revalidatePath("/modules");
}

function toPayload(input: ClassInput & { id?: string }): Json {
  return {
    id: input.id ?? null,
    name: input.name,
    grade_level: input.grade_level,
    shift: input.shift,
    student_count: input.student_count,
    days_per_week: input.days_per_week,
    periods_per_day: input.periods_per_day,
    notes: input.notes,
    disciplines: input.disciplines.map((item) => ({
      discipline_id: item.discipline_id,
      weekly_periods: item.weekly_periods,
      teacher_id: item.teacher_id,
    })),
  };
}

function mapRpcError(error: { code?: string; message: string }): ActionResult {
  if (error.code === "23505") {
    if (error.message.includes("classes_name_unique_idx")) {
      return {
        ok: false,
        error: "Já existe uma turma com este nome.",
        fieldErrors: { name: ["Já existe uma turma com este nome."] },
      };
    }

    return {
      ok: false,
      error: "Uma disciplina foi informada mais de uma vez na grade.",
      fieldErrors: {
        disciplines: ["Uma disciplina foi informada mais de uma vez na grade."],
      },
    };
  }

  if (error.code === "23514") {
    return {
      ok: false,
      error: error.message,
      fieldErrors: { disciplines: [error.message] },
    };
  }

  if (error.code === "23503") {
    return {
      ok: false,
      error:
        "Uma disciplina ou professor selecionado não existe mais. Atualize a página.",
      fieldErrors: {
        disciplines: [
          "Uma disciplina ou professor selecionado não existe mais. Atualize a página.",
        ],
      },
    };
  }

  if (error.code === "42501") {
    return {
      ok: false,
      error: "Você não tem permissão para alterar turmas.",
    };
  }

  if (error.code === "P0002") {
    return { ok: false, error: "Turma não encontrada." };
  }

  console.error("Erro ao salvar turma:", error.code, error.message);
  return { ok: false, error: "Não foi possível salvar a turma." };
}

export async function createClass(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = classSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_class", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    return mapRpcError(error);
  }

  await recordAudit(supabase, {
    action: "class.created",
    entity: "classes",
    entityId: data,
    details: {
      name: parsed.data.name,
      periods: parsed.data.disciplines.reduce(
        (total, item) => total + item.weekly_periods,
        0,
      ),
      after: parsed.data as unknown as Json,
    },
  });

  revalidateClasses();

  return { ok: true, data: { id: data } };
}

export async function updateClass(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updateClassSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("classes")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    console.error("Erro ao ler turma:", readError.code, readError.message);
    return { ok: false, error: "Não foi possível carregar a turma atual." };
  }

  if (!current) {
    return { ok: false, error: "Turma não encontrada." };
  }

  const { error } = await supabase.rpc("save_class", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    return mapRpcError(error);
  }

  const fields: (keyof ClassRow)[] = [
    "name",
    "grade_level",
    "shift",
    "student_count",
    "days_per_week",
    "periods_per_day",
    "notes",
  ];

  const changed = fields.filter((field) => {
    const previous = current[field];
    const next = parsed.data[field as keyof typeof parsed.data];
    return JSON.stringify(previous) !== JSON.stringify(next ?? null);
  });

  await recordAudit(supabase, {
    action: "class.updated",
    entity: "classes",
    entityId: parsed.data.id,
    details: {
      changed,
      discipline_count: parsed.data.disciplines.length,
      before: current as unknown as Json,
      after: parsed.data as unknown as Json,
    },
  });

  revalidateClasses();
  revalidatePath(`/classes/${parsed.data.id}`);

  return { ok: true };
}

export async function setClassStatus(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = classStatusSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("classes")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("Erro ao alterar situação da turma:", error.code, error.message);
    return { ok: false, error: "Não foi possível alterar a situação." };
  }

  await recordAudit(supabase, {
    action: "class.status_changed",
    entity: "classes",
    entityId: parsed.data.id,
    details: { status: parsed.data.status },
  });

  revalidateClasses();
  revalidatePath(`/classes/${parsed.data.id}`);

  return { ok: true };
}
