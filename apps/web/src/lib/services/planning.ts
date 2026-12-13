import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  planningCategorySchema,
  planningStatusSchema,
  updatePlanningCategorySchema,
} from "@/lib/validation/planning";

function revalidatePlanning(id?: string) {
  revalidatePath("/planning");
  revalidatePath("/modules");
  revalidatePath("/dashboard");

  if (id) {
    revalidatePath(`/planning/${id}`);
  }
}

function mapWriteError(
  error: { code?: string; message: string },
  field: string,
): ActionResult {
  if (error.code === "23505") {
    const message =
      field === "key"
        ? "Já existe uma categoria com esta chave."
        : "Já existe uma categoria com esta chave.";
    return { ok: false, error: message, fieldErrors: { key: [message] } };
  }

  if (error.code === "23514") {
    return { ok: false, error: error.message };
  }

  if (error.code === "42501") {
    return {
      ok: false,
      error: "Você não tem permissão para alterar planejamentos.",
    };
  }

  console.error("Erro ao salvar categoria de planejamento:", error.code, error.message);
  return { ok: false, error: "Não foi possível salvar a categoria." };
}

export async function createPlanningCategory(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = planningCategorySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planning_categories")
    .insert(parsed.data)
    .select("id")
    .maybeSingle();

  if (error) {
    return mapWriteError(error, "key");
  }

  await recordAudit(supabase, {
    action: "planning.created",
    entity: "planning_categories",
    entityId: data?.id ?? null,
    details: {
      key: parsed.data.key,
      name: parsed.data.name,
      after: parsed.data as unknown as Json,
    } satisfies Json,
  });

  revalidatePlanning();

  return { ok: true, data: { id: data?.id ?? "" } };
}

export async function updatePlanningCategory(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updatePlanningCategorySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("planning_categories")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    console.error(
      "Erro ao ler categoria de planejamento:",
      readError.code,
      readError.message,
    );
    return { ok: false, error: "Não foi possível carregar a categoria atual." };
  }

  if (!current) {
    return { ok: false, error: "Categoria não encontrada." };
  }

  const { id, ...values } = parsed.data;
  const { error } = await supabase
    .from("planning_categories")
    .update(values)
    .eq("id", id);

  if (error) {
    return mapWriteError(error, "key");
  }

  const fields = [
    "key",
    "name",
    "description",
    "color_key",
    "requires_presence",
    "default_weekly_periods",
    "allowed_weekdays",
    "allowed_periods",
    "sort_order",
  ] as const;
  const changed = fields.filter(
    (field) =>
      JSON.stringify(current[field]) !== JSON.stringify(values[field] ?? null),
  );

  await recordAudit(supabase, {
    action: "planning.updated",
    entity: "planning_categories",
    entityId: id,
    details: {
      changed,
      before: current as unknown as Json,
      after: values as unknown as Json,
    } satisfies Json,
  });

  revalidatePlanning(id);

  return { ok: true };
}

export async function setPlanningCategoryStatus(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = planningStatusSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("planning_categories")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) {
    console.error(
      "Erro ao alterar situação da categoria:",
      error.code,
      error.message,
    );
    return { ok: false, error: "Não foi possível alterar a situação." };
  }

  await recordAudit(supabase, {
    action: "planning.status_changed",
    entity: "planning_categories",
    entityId: parsed.data.id,
    details: { status: parsed.data.status } satisfies Json,
  });

  revalidatePlanning(parsed.data.id);

  return { ok: true };
}
