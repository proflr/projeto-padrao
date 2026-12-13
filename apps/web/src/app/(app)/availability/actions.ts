"use server";

import type { ActionResult } from "@/lib/action-result";
import {
  reviewAvailability,
  saveAvailability,
} from "@/lib/services/availability";

function parseSlots(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || value.trim() === "") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readAvailabilityForm(formData: FormData) {
  return {
    teacher_id: String(formData.get("teacher_id") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    submit: formData.get("submit") === "1",
    slots: parseSlots(formData.get("slots")),
  };
}

export async function saveAvailabilityAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await saveAvailability(readAvailabilityForm(formData));

  if (result.ok) {
    return { ok: true };
  }

  return result;
}

export async function reviewAvailabilityAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return reviewAvailability({
    submission_id: String(formData.get("submission_id") ?? ""),
    decision: String(formData.get("decision") ?? ""),
    review_notes: String(formData.get("review_notes") ?? ""),
  });
}
