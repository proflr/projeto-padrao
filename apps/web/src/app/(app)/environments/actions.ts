"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  createEnvironment,
  setEnvironmentStatus,
  updateEnvironment,
} from "@/lib/services/environments";

function parseList(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || value.trim() === "") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readEnvironmentForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    capacity: String(formData.get("capacity") ?? ""),
    restrictions: String(formData.get("restrictions") ?? ""),
    discipline_ids: parseList(formData.get("discipline_ids")),
    teacher_ids: parseList(formData.get("teacher_ids")),
    class_ids: parseList(formData.get("class_ids")),
    blocks: parseList(formData.get("blocks")),
  };
}

export async function createEnvironmentAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createEnvironment(readEnvironmentForm(formData));

  if (result.ok) {
    redirect(
      result.data
        ? `/environments/${result.data.id}?created=1`
        : "/environments",
    );
  }

  return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
}

export async function updateEnvironmentAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateEnvironment({
    ...readEnvironmentForm(formData),
    id: String(formData.get("id") ?? ""),
  });
}

export async function setEnvironmentStatusAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return setEnvironmentStatus({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
}
