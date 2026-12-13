import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json, TeacherRow } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  teacherSchema,
  teacherStatusSchema,
  updateTeacherSchema,
  type TeacherInput,
} from "@/lib/validation/teachers";

function revalidateTeachers() {
  revalidatePath("/teachers");
  revalidatePath("/modules");
}

function toPayload(input: TeacherInput & { id?: string }): Json {
  return {
    id: input.id ?? null,
    full_name: input.full_name,
    functional_id: input.functional_id,
    email: input.email,
    phone: input.phone,
    contract_hours: input.contract_hours,
    weekly_teaching_periods: input.weekly_teaching_periods,
    weekly_planning_periods: input.weekly_planning_periods,
    profile_id: input.profile_id,
    notes: input.notes,
    discipline_ids: input.discipline_ids,
  };
}

function uniqueFieldError(message: string) {
  if (message.includes("functional_id")) {
    return {
      field: "functional_id",
      message: "Já existe um professor com esta matrícula.",
    };
  }

  if (message.includes("profile_id")) {
    return {
      field: "profile_id",
      message: "Esta conta de acesso já está vinculada a outro professor.",
    };
  }

  return {
    field: "email",
    message: "Já existe um professor com este e-mail.",
  };
}

/**
 * Confere se as disciplinas informadas existem antes de gravar. O banco também
 * garante a integridade, mas assim o usuário recebe um erro de campo legível.
 */
async function validateDisciplines(
  disciplineIds: string[],
): Promise<string | null> {
  if (disciplineIds.length === 0) return null;

  const uniqueIds = [...new Set(disciplineIds)];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("disciplines")
    .select("id")
    .in("id", uniqueIds);

  if (error) {
    console.error("Erro ao validar disciplinas do professor:", error.message);
    return "Não foi possível validar as disciplinas selecionadas.";
  }

  if ((data ?? []).length !== uniqueIds.length) {
    return "Uma das disciplinas selecionadas não existe mais. Atualize a página.";
  }

  return null;
}

async function validateProfile(
  profileId: string | null | undefined,
): Promise<string | null> {
  if (!profileId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, status")
    .eq("id", profileId)
    .maybeSingle();

  if (error) {
    console.error("Erro ao validar conta de acesso:", error.message);
    return "Não foi possível validar a conta de acesso.";
  }

  if (!data) {
    return "A conta de acesso selecionada não existe.";
  }

  if (data.role !== "teacher") {
    return "A conta vinculada precisa ter o perfil Professor.";
  }

  if (data.status !== "active") {
    return "A conta vinculada precisa estar ativa.";
  }

  return null;
}

export async function createTeacher(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = teacherSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const profileError = await validateProfile(parsed.data.profile_id);

  if (profileError) {
    return {
      ok: false,
      error: profileError,
      fieldErrors: { profile_id: [profileError] },
    };
  }

  const disciplineError = await validateDisciplines(parsed.data.discipline_ids);

  if (disciplineError) {
    return {
      ok: false,
      error: disciplineError,
      fieldErrors: { discipline_ids: [disciplineError] },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_teacher", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    if (error.code === "23505") {
      const conflict = uniqueFieldError(error.message);
      return {
        ok: false,
        error: conflict.message,
        fieldErrors: { [conflict.field]: [conflict.message] },
      };
    }

    if (error.code === "42501") {
      return { ok: false, error: "Você não tem permissão para cadastrar professores." };
    }

    console.error("Erro ao criar professor:", error.code, error.message);
    return { ok: false, error: "Não foi possível cadastrar o professor." };
  }

  await recordAudit(supabase, {
    action: "teacher.created",
    entity: "teachers",
    entityId: data,
    details: {
      full_name: parsed.data.full_name,
      disciplines: parsed.data.discipline_ids.length,
      after: parsed.data as unknown as Json,
    },
  });

  revalidateTeachers();

  return { ok: true, data: { id: data } };
}

export async function updateTeacher(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updateTeacherSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const profileError = await validateProfile(parsed.data.profile_id);

  if (profileError) {
    return {
      ok: false,
      error: profileError,
      fieldErrors: { profile_id: [profileError] },
    };
  }

  const disciplineError = await validateDisciplines(parsed.data.discipline_ids);

  if (disciplineError) {
    return {
      ok: false,
      error: disciplineError,
      fieldErrors: { discipline_ids: [disciplineError] },
    };
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("teachers")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    console.error("Erro ao ler professor:", readError.message);
    return { ok: false, error: "Não foi possível carregar o professor atual." };
  }

  if (!current) {
    return { ok: false, error: "Professor não encontrado." };
  }

  const { error } = await supabase.rpc("save_teacher", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    if (error.code === "23505") {
      const conflict = uniqueFieldError(error.message);
      return {
        ok: false,
        error: conflict.message,
        fieldErrors: { [conflict.field]: [conflict.message] },
      };
    }

    if (error.code === "42501") {
      return { ok: false, error: "Você não tem permissão para alterar professores." };
    }

    console.error("Erro ao atualizar professor:", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar o professor." };
  }

  const fields: (keyof TeacherRow)[] = [
    "full_name",
    "functional_id",
    "email",
    "phone",
    "contract_hours",
    "weekly_teaching_periods",
    "weekly_planning_periods",
    "profile_id",
    "notes",
  ];

  const changed = fields.filter((field) => {
    const previous = current[field];
    const next = parsed.data[field as keyof typeof parsed.data];
    return JSON.stringify(previous) !== JSON.stringify(next ?? null);
  });

  await recordAudit(supabase, {
    action: "teacher.updated",
    entity: "teachers",
    entityId: parsed.data.id,
    details: {
      changed,
      discipline_count: parsed.data.discipline_ids.length,
      before: current as unknown as Json,
      after: parsed.data as unknown as Json,
    },
  });

  revalidateTeachers();
  revalidatePath(`/teachers/${parsed.data.id}`);

  return { ok: true };
}

export async function setTeacherStatus(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = teacherStatusSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("teachers")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("Erro ao alterar situação do professor:", error.code, error.message);
    return { ok: false, error: "Não foi possível alterar a situação." };
  }

  await recordAudit(supabase, {
    action: "teacher.status_changed",
    entity: "teachers",
    entityId: parsed.data.id,
    details: { status: parsed.data.status },
  });

  revalidateTeachers();
  revalidatePath(`/teachers/${parsed.data.id}`);

  return { ok: true };
}
