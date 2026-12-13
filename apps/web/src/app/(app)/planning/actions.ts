"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  createPlanningCategory,
  setPlanningCategoryStatus,
  updatePlanningCategory,
} from "@/lib/services/planning";

function parseNumberList(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || value.trim() === "") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readPlanningForm(formData: FormData) {
  return {
    key: String(formData.get("key") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    color_key: String(formData.get("color_key") ?? "slate"),
    requires_presence: formData.get("requires_presence") === "1",
    default_weekly_periods: String(
      formData.get("default_weekly_periods") ?? "",
    ),
    allowed_weekdays: parseNumberList(formData.get("allowed_weekdays")),
    allowed_periods: parseNumberList(formData.get("allowed_periods")),
    sort_order: String(formData.get("sort_order") ?? "0"),
  };
}

export async function createPlanningCategoryAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createPlanningCategory(readPlanningForm(formData));

  if (result.ok) {
    redirect(
      result.data?.id
        ? `/planning/${result.data.id}?created=1`
        : "/planning",
    );
  }

  return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
}

export async function updatePlanningCategoryAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updatePlanningCategory({
    ...readPlanningForm(formData),
    id: String(formData.get("id") ?? ""),
  });
}

export async function setPlanningCategoryStatusAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return setPlanningCategoryStatus({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
}
