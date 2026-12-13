import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import {
  availabilitySchema,
  reviewAvailabilitySchema,
} from "@/lib/validation/availability";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

function revalidateAvailability(teacherId?: string) {
  revalidatePath("/availability");
  revalidatePath("/modules");
  revalidatePath("/dashboard");

  if (teacherId) {
    revalidatePath(`/availability/${teacherId}`);
  }
}

function mapAvailabilityError(error: {
  code?: string;
  message: string;
}): ActionResult {
  if (error.code === "42501") {
    return { ok: false, error: error.message };
  }

  if (error.code === "23514" || error.code === "22023") {
    return { ok: false, error: error.message };
  }

  if (error.code === "P0002") {
    return { ok: false, error: "Disponibilidade não encontrada." };
  }

  console.error(
    "Erro ao salvar disponibilidade:",
    error.code,
    error.message,
  );
  return { ok: false, error: "Não foi possível salvar a disponibilidade." };
}

/**
 * Grava a disponibilidade do professor. O banco decide de quem é o cadastro:
 * professor grava o próprio; a equipe pode gravar em nome de outro.
 */
export async function saveAvailability(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const authorization = await getAuthorizedSession("availability.submit");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = availabilitySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_availability", {
    payload: {
      teacher_id: parsed.data.teacher_id,
      notes: parsed.data.notes,
      submit: parsed.data.submit,
      slots: parsed.data.slots,
    } satisfies Json,
  });

  if (error) {
    return mapAvailabilityError(error);
  }

  await recordAudit(supabase, {
    action: parsed.data.submit
      ? "availability.submitted"
      : "availability.saved",
    entity: "availability_submissions",
    entityId: data,
    details: {
      teacher_id: parsed.data.teacher_id,
      periods: parsed.data.slots.length,
      unavailable: parsed.data.slots.filter(
        (slot) => slot.kind === "unavailable",
      ).length,
      preferred: parsed.data.slots.filter((slot) => slot.kind === "preferred")
        .length,
    } satisfies Json,
  });

  revalidateAvailability(parsed.data.teacher_id ?? undefined);

  return { ok: true, data: { id: data } };
}

/** Aprova, rejeita ou devolve uma disponibilidade enviada para análise. */
export async function reviewAvailability(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("availability.review");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = reviewAvailabilitySchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_availability", {
    payload: {
      submission_id: parsed.data.submission_id,
      decision: parsed.data.decision,
      review_notes: parsed.data.review_notes,
    } satisfies Json,
  });

  if (error) {
    return mapAvailabilityError(error);
  }

  await recordAudit(supabase, {
    action: "availability.reviewed",
    entity: "availability_submissions",
    entityId: parsed.data.submission_id,
    details: {
      decision: parsed.data.decision,
      review_notes: parsed.data.review_notes,
    } satisfies Json,
  });

  revalidateAvailability();

  return { ok: true };
}
