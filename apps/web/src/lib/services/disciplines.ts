import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  disciplineSchema,
  disciplineStatusSchema,
  updateDisciplineSchema,
} from "@/lib/validation/disciplines";

function revalidateDisciplines() {
  revalidatePath("/disciplines");
  revalidatePath("/modules");
}

/** Traduz o erro de unicidade do Postgres em erro de campo legível. */
function uniqueFieldError(message: string): {
  fieldErrors: Record<string, string[]>;
} {
  const isShortName = message.includes("short_name");
  const field = isShortName ? "short_name" : "name";

  return {
    fieldErrors: {
      [field]: [
        isShortName
          ? "Já existe uma disciplina com esta sigla."
          : "Já existe uma disciplina com este nome.",
      ],
    },
  };
}

export async function createDiscipline(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = disciplineSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("disciplines")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      const { fieldErrors } = uniqueFieldError(error.message);
      return {
        ok: false,
        error: firstError(fieldErrors),
        fieldErrors,
      };
    }

    console.error("Erro ao criar disciplina:", error.message);
    return { ok: false, error: "Não foi possível cadastrar a disciplina." };
  }

  await recordAudit(supabase, {
    action: "discipline.created",
    entity: "disciplines",
    entityId: data.id,
    details: { name: parsed.data.name, after: parsed.data as unknown as Json },
  });

  revalidateDisciplines();

  return { ok: true, data: { id: data.id } };
}

export async function updateDiscipline(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updateDisciplineSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const { id, ...values } = parsed.data;
  const supabase = await createClient();

  const { data: current, error: readError } = await supabase
    .from("disciplines")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (readError) {
    console.error("Erro ao ler disciplina:", readError.message);
    return { ok: false, error: "Não foi possível carregar a disciplina atual." };
  }

  if (!current) {
    return { ok: false, error: "Disciplina não encontrada." };
  }

  const { error } = await supabase
    .from("disciplines")
    .update(values)
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      const { fieldErrors } = uniqueFieldError(error.message);
      return { ok: false, error: firstError(fieldErrors), fieldErrors };
    }

    console.error("Erro ao atualizar disciplina:", error.message);
    return { ok: false, error: "Não foi possível salvar a disciplina." };
  }

  const changed = Object.entries(values)
    .filter(([key, value]) => {
      const previous = current[key as keyof typeof current];
      return JSON.stringify(previous) !== JSON.stringify(value);
    })
    .map(([key]) => key);

  await recordAudit(supabase, {
    action: "discipline.updated",
    entity: "disciplines",
    entityId: id,
    details: {
      changed,
      before: current as unknown as Json,
      after: values as unknown as Json,
    },
  });

  revalidateDisciplines();
  revalidatePath(`/disciplines/${id}`);

  return { ok: true };
}

export async function setDisciplineStatus(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = disciplineStatusSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("disciplines")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("Erro ao alterar situação da disciplina:", error.message);
    return { ok: false, error: "Não foi possível alterar a situação." };
  }

  await recordAudit(supabase, {
    action: "discipline.status_changed",
    entity: "disciplines",
    entityId: parsed.data.id,
    details: { status: parsed.data.status },
  });

  revalidateDisciplines();
  revalidatePath(`/disciplines/${parsed.data.id}`);

  return { ok: true };
}
