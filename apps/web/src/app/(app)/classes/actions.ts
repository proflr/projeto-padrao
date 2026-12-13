"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  createClass,
  setClassStatus,
  updateClass,
} from "@/lib/services/classes";

function parseDisciplines(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || value.trim() === "") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readClassForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    grade_level: String(formData.get("grade_level") ?? ""),
    shift: String(formData.get("shift") ?? "morning"),
    student_count: String(formData.get("student_count") ?? ""),
    days_per_week: String(formData.get("days_per_week") ?? "5"),
    periods_per_day: String(formData.get("periods_per_day") ?? "9"),
    notes: String(formData.get("notes") ?? ""),
    disciplines: parseDisciplines(formData.get("disciplines")),
  };
}

export async function createClassAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createClass(readClassForm(formData));

  if (result.ok) {
    redirect(result.data ? `/classes/${result.data.id}?created=1` : "/classes");
  }

  return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
}

export async function updateClassAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateClass({
    ...readClassForm(formData),
    id: String(formData.get("id") ?? ""),
  });
}

export async function setClassStatusAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return setClassStatus({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
}
