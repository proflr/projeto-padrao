"use server";

import type { ActionResult } from "@/lib/action-result";
import {
  cancelReservation,
  createReservation,
} from "@/lib/services/reservations";

function parsePeriods(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || value.trim() === "") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function createReservationAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return createReservation({
    environment_id: String(formData.get("environment_id") ?? ""),
    teacher_id: String(formData.get("teacher_id") ?? ""),
    class_id: String(formData.get("class_id") ?? ""),
    reservation_date: String(formData.get("reservation_date") ?? ""),
    periods: parsePeriods(formData.get("periods")),
    notes: String(formData.get("notes") ?? ""),
  });
}

export async function cancelReservationAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return cancelReservation({ id: String(formData.get("id") ?? "") });
}
