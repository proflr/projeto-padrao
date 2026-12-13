import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/services/audit";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types/database";
import {
  schoolSettingsSchema,
  type SchoolSettingsInput,
} from "@/lib/validation/settings";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

export async function updateSchoolSettings(
  input: SchoolSettingsInput,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("settings.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = schoolSettingsSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const values = {
    school_name: parsed.data.school_name,
    timezone: parsed.data.timezone,
    lesson_minutes: parsed.data.lesson_minutes,
    days_per_week: parsed.data.days_per_week,
    periods_per_day: parsed.data.periods_per_day,
    active_weekdays: [...new Set(parsed.data.active_weekdays)].sort((a, b) => a - b),
  };

  const supabase = await createClient();

  const { data: current, error: readError } = await supabase
    .from("school_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (readError) {
    console.error("Erro ao ler configurações:", readError.message);
    return { ok: false, error: "Não foi possível carregar as configurações atuais." };
  }

  if (!current) {
    return {
      ok: false,
      error: "Configuração institucional não encontrada. Aplique as migrações do banco.",
    };
  }

  // Reduzir a semana não pode deixar disponibilidades, bloqueios ou aulas
  // apontando para dias/períodos que deixariam de existir.
  const removedDays = current.active_weekdays.filter(
    (day) => !values.active_weekdays.includes(day),
  );
  const reducedPeriods = values.periods_per_day < current.periods_per_day;

  if (removedDays.length > 0 || reducedPeriods) {
    const [availabilityRows, blockRows, entryRows] = await Promise.all([
      supabase.from("availability_slots").select("weekday, period"),
      supabase.from("environment_blocks").select("weekday, period"),
      supabase.from("schedule_entries").select("weekday, period"),
    ]);

    const outside = (rows: { weekday: number; period: number }[] | null) =>
      (rows ?? []).filter(
        (row) =>
          !values.active_weekdays.includes(row.weekday) ||
          row.period > values.periods_per_day,
      ).length;

    const problems: string[] = [];
    const availabilityOutside = outside(availabilityRows.data);
    const blocksOutside = outside(blockRows.data);
    const entriesOutside = outside(entryRows.data);

    if (availabilityOutside > 0) {
      problems.push(`${availabilityOutside} período(s) de disponibilidade`);
    }
    if (blocksOutside > 0) {
      problems.push(`${blocksOutside} bloqueio(s) de ambiente`);
    }
    if (entriesOutside > 0) {
      problems.push(`${entriesOutside} atividade(s) de horário`);
    }

    if (problems.length > 0) {
      return {
        ok: false,
        error: `A semana menor deixaria dados fora da faixa: ${problems.join(", ")}. Remova ou ajuste esses registros antes de alterar a configuração.`,
      };
    }
  }

  const { error } = await supabase
    .from("school_settings")
    .update(values)
    .eq("id", 1);

  if (error) {
    console.error("Erro ao salvar configurações:", error.message);
    return { ok: false, error: "Não foi possível salvar as configurações." };
  }

  const changed = Object.entries(values)
    .filter(([key, value]) => {
      const previous = current[key as keyof typeof current];
      return JSON.stringify(previous) !== JSON.stringify(value);
    })
    .map(([key]) => key);

  await recordAudit(supabase, {
    action: "settings.updated",
    entity: "school_settings",
    entityId: "1",
    details: {
      changed,
      before: current as unknown as Json,
      after: values as unknown as Json,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  revalidatePath("/availability");
  revalidatePath("/environments");

  return { ok: true };
}
