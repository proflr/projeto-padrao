"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  createDiscipline,
  setDisciplineStatus,
  updateDiscipline,
} from "@/lib/services/disciplines";

function readDisciplineForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    short_name: String(formData.get("short_name") ?? ""),
    color_key: String(formData.get("color_key") ?? "brand"),
    default_weekly_periods: formData.get("default_weekly_periods"),
    allows_consecutive: formData.get("allows_consecutive") === "on",
    requires_environment: formData.get("requires_environment") === "on",
    pedagogical_notes: formData.get("pedagogical_notes"),
  };
}

export async function createDisciplineAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createDiscipline(readDisciplineForm(formData));

  if (result.ok) {
    redirect(
      result.data ? `/disciplines/${result.data.id}?created=1` : "/disciplines",
    );
  }

  return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
}

export async function updateDisciplineAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateDiscipline({
    ...readDisciplineForm(formData),
    id: String(formData.get("id") ?? ""),
  });
}

export async function setDisciplineStatusAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return setDisciplineStatus({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
}
