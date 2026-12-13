"use server";

import type { ActionResult } from "@/lib/action-result";
import { updateSchoolSettings } from "@/lib/services/settings";

export async function updateSchoolSettingsAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const weekdays = formData
    .getAll("active_weekdays")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value >= 1 && value <= 7);

  return updateSchoolSettings({
    school_name: String(formData.get("school_name") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
    lesson_minutes: Number(formData.get("lesson_minutes")),
    days_per_week: weekdays.length,
    periods_per_day: Number(formData.get("periods_per_day")),
    active_weekdays: weekdays,
  });
}
