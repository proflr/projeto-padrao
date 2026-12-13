import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { EnvironmentRow, Json } from "@/lib/types/database";
import {
  environmentSchema,
  environmentStatusSchema,
  updateEnvironmentSchema,
  type EnvironmentInput,
} from "@/lib/validation/environments";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

function revalidateEnvironments(id?: string) {
  revalidatePath("/environments");
  revalidatePath("/modules");

  if (id) {
    revalidatePath(`/environments/${id}`);
  }
}

function toPayload(input: EnvironmentInput & { id?: string }): Json {
  return {
    id: input.id ?? null,
    name: input.name,
    description: input.description,
    capacity: input.capacity === null ? null : String(input.capacity),
    restrictions: input.restrictions,
    discipline_ids: input.discipline_ids,
    teacher_ids: input.teacher_ids,
    class_ids: input.class_ids,
    blocks: input.blocks.map((block) => ({
      weekday: block.weekday,
      period: block.period,
    })),
  };
}

function mapRpcError(error: { code?: string; message: string }): ActionResult {
  if (error.code === "23505") {
    return {
      ok: false,
      error: "Já existe um ambiente com este nome.",
      fieldErrors: { name: ["Já existe um ambiente com este nome."] },
    };
  }

  if (error.code === "23514" || error.code === "22023") {
    return {
      ok: false,
      error: error.message,
      fieldErrors: { blocks: [error.message] },
    };
  }

  if (error.code === "42501") {
    return {
      ok: false,
      error: "Você não tem permissão para alterar ambientes.",
    };
  }

  if (error.code === "P0002") {
    return { ok: false, error: "Ambiente não encontrado." };
  }

  console.error("Erro ao salvar ambiente:", error.code, error.message);
  return { ok: false, error: "Não foi possível salvar o ambiente." };
}

export async function createEnvironment(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = environmentSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_environment", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    return mapRpcError(error);
  }

  await recordAudit(supabase, {
    action: "environment.created",
    entity: "environments",
    entityId: data,
    details: {
      name: parsed.data.name,
      disciplines: parsed.data.discipline_ids.length,
      teachers: parsed.data.teacher_ids.length,
      classes: parsed.data.class_ids.length,
      blocks: parsed.data.blocks.length,
    } satisfies Json,
  });

  revalidateEnvironments();

  return { ok: true, data: { id: data } };
}

export async function updateEnvironment(input: unknown): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updateEnvironmentSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("environments")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError) {
    console.error(
      "Erro ao ler ambiente:",
      readError.code,
      readError.message,
    );
    return { ok: false, error: "Não foi possível carregar o ambiente atual." };
  }

  if (!current) {
    return { ok: false, error: "Ambiente não encontrado." };
  }

  const { error } = await supabase.rpc("save_environment", {
    payload: toPayload(parsed.data),
  });

  if (error) {
    return mapRpcError(error);
  }

  const fields: (keyof EnvironmentRow)[] = [
    "name",
    "description",
    "capacity",
    "restrictions",
  ];
  const changed = fields.filter(
    (field) =>
      JSON.stringify(current[field]) !==
      JSON.stringify(parsed.data[field as keyof typeof parsed.data] ?? null),
  );

  await recordAudit(supabase, {
    action: "environment.updated",
    entity: "environments",
    entityId: parsed.data.id,
    details: {
      changed,
      disciplines: parsed.data.discipline_ids.length,
      teachers: parsed.data.teacher_ids.length,
      classes: parsed.data.class_ids.length,
      blocks: parsed.data.blocks.length,
    } satisfies Json,
  });

  revalidateEnvironments(parsed.data.id);

  return { ok: true };
}

export async function setEnvironmentStatus(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("school.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = environmentStatusSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("environments")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) {
    console.error(
      "Erro ao alterar situação do ambiente:",
      error.code,
      error.message,
    );
    return { ok: false, error: "Não foi possível alterar a situação." };
  }

  await recordAudit(supabase, {
    action: "environment.status_changed",
    entity: "environments",
    entityId: parsed.data.id,
    details: { status: parsed.data.status } satisfies Json,
  });

  revalidateEnvironments(parsed.data.id);

  return { ok: true };
}
