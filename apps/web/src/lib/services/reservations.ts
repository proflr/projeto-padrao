import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { can } from "@/lib/auth/permissions";
import { getAuthorizedSession } from "@/lib/auth/session";
import { getSchoolSettings } from "@/lib/data/settings";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import { isoWeekday, todayIn } from "@/lib/utils";
import { firstError, toFieldErrors } from "@/lib/validation/errors";
import {
  cancelReservationSchema,
  reservationSchema,
} from "@/lib/validation/reservations";

function revalidateReservations() {
  revalidatePath("/reservations");
  revalidatePath("/environments");
  revalidatePath("/dashboard");
}

function mapReservationError(error: { code?: string; message: string }): string {
  if (error.code === "23505") {
    return "Uma das aulas já está reservada neste ambiente para este dia.";
  }

  if (error.code === "23514" || error.code === "22023") {
    return error.message;
  }

  if (error.code === "42501") {
    return "Você não tem permissão para esta reserva.";
  }

  console.error("Erro na reserva de ambiente:", error.code, error.message);
  return "Não foi possível concluir a reserva.";
}

export async function createReservation(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("environment.reserve");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = reservationSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  let teacherId = parsed.data.teacher_id;

  if (!can(authorization.session.profile.role, "school.manage")) {
    const { data: own } = await supabase
      .from("teachers")
      .select("id")
      .eq("profile_id", authorization.session.id)
      .maybeSingle();

    if (!own) {
      return {
        ok: false,
        error:
          "Seu usuário não está vinculado a um cadastro docente. Peça à coordenação para vincular antes de reservar.",
      };
    }

    teacherId = own.id;
  }

  if (!teacherId) {
    return { ok: false, error: "Selecione o professor responsável." };
  }

  const settings = await getSchoolSettings();

  if (!settings.data) {
    return { ok: false, error: settings.error ?? "Configuração indisponível." };
  }

  if (parsed.data.reservation_date < todayIn(settings.data.timezone)) {
    return {
      ok: false,
      error: "Não é possível reservar uma data passada.",
      fieldErrors: {
        reservation_date: ["Escolha uma data a partir de hoje."],
      },
    };
  }

  const invalidPeriods = parsed.data.periods.filter(
    (period) => period > settings.data.periods_per_day,
  );

  if (invalidPeriods.length > 0) {
    return {
      ok: false,
      error: `A escola possui ${settings.data.periods_per_day} aulas por dia.`,
      fieldErrors: {
        periods: [
          `Aulas fora da faixa: ${invalidPeriods.join(", ")}.`,
        ],
      },
    };
  }

  const weekday = isoWeekday(parsed.data.reservation_date);

  if (!settings.data.active_weekdays.includes(weekday)) {
    return {
      ok: false,
      error:
        "A data escolhida não é dia letivo. As reservas seguem a semana da escola (segunda a sexta por padrão).",
      fieldErrors: {
        reservation_date: ["A data escolhida não é dia letivo."],
      },
    };
  }

  // Confere antes para devolver quais aulas estão ocupadas; o índice único e a
  // função transacional continuam sendo a garantia final.
  const { data: busy, error: busyError } = await supabase
    .from("environment_reservations")
    .select("period")
    .eq("environment_id", parsed.data.environment_id)
    .eq("reservation_date", parsed.data.reservation_date)
    .eq("status", "reserved")
    .in("period", parsed.data.periods);

  if (busyError) {
    return {
      ok: false,
      error: "Não foi possível conferir as aulas já reservadas.",
    };
  }

  if ((busy ?? []).length > 0) {
    const labels = (busy ?? [])
      .map((item) => `${item.period}ª`)
      .sort((a, b) => Number.parseInt(a) - Number.parseInt(b))
      .join(", ");

    return {
      ok: false,
      error: `Já reservadas neste ambiente: ${labels}. Escolha outras aulas.`,
      fieldErrors: { periods: [`Aulas ocupadas: ${labels}.`] },
    };
  }

  const { error } = await supabase.rpc("save_reservations", {
    payload: {
      environment_id: parsed.data.environment_id,
      teacher_id: teacherId,
      class_id: parsed.data.class_id,
      reservation_date: parsed.data.reservation_date,
      periods: parsed.data.periods,
      notes: parsed.data.notes,
    } satisfies Json,
  });

  if (error) {
    return { ok: false, error: mapReservationError(error) };
  }

  await recordAudit(supabase, {
    action: "reservation.created",
    entity: "environment_reservations",
    details: {
      environment_id: parsed.data.environment_id,
      teacher_id: teacherId,
      reservation_date: parsed.data.reservation_date,
      periods: parsed.data.periods,
    } satisfies Json,
  });

  revalidateReservations();

  return { ok: true };
}

export async function cancelReservation(
  input: unknown,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("environment.reserve");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = cancelReservationSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const supabase = await createClient();
  const { data: reservation, error: readError } = await supabase
    .from("environment_reservations")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (readError || !reservation) {
    return { ok: false, error: "Reserva não encontrada." };
  }

  if (reservation.status === "cancelled") {
    return { ok: true };
  }

  if (!can(authorization.session.profile.role, "school.manage")) {
    const { data: own } = await supabase
      .from("teachers")
      .select("id")
      .eq("profile_id", authorization.session.id)
      .maybeSingle();

    if (!own || own.id !== reservation.teacher_id) {
      return { ok: false, error: "Você só pode cancelar as próprias reservas." };
    }
  }

  const { error } = await supabase
    .from("environment_reservations")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: mapReservationError(error) };
  }

  await recordAudit(supabase, {
    action: "reservation.cancelled",
    entity: "environment_reservations",
    entityId: parsed.data.id,
    details: {
      environment_id: reservation.environment_id,
      teacher_id: reservation.teacher_id,
      reservation_date: reservation.reservation_date,
      period: reservation.period,
    } satisfies Json,
  });

  revalidateReservations();

  return { ok: true };
}
