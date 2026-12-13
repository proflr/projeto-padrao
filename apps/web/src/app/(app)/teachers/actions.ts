"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  createTeacher,
  setTeacherStatus,
  updateTeacher,
} from "@/lib/services/teachers";

function readTeacherForm(formData: FormData) {
  return {
    full_name: String(formData.get("full_name") ?? ""),
    functional_id: String(formData.get("functional_id") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    contract_hours: String(formData.get("contract_hours") ?? ""),
    weekly_teaching_periods: String(
      formData.get("weekly_teaching_periods") ?? "0",
    ),
    weekly_planning_periods: String(
      formData.get("weekly_planning_periods") ?? "0",
    ),
    profile_id: String(formData.get("profile_id") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    discipline_ids: formData
      .getAll("discipline_ids")
      .map((value) => String(value))
      .filter(Boolean),
  };
}

export async function createTeacherAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await createTeacher(readTeacherForm(formData));

  if (result.ok) {
    redirect(
      result.data ? `/teachers/${result.data.id}?created=1` : "/teachers",
    );
  }

  return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
}

export async function updateTeacherAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateTeacher({
    ...readTeacherForm(formData),
    id: String(formData.get("id") ?? ""),
  });
}

export async function setTeacherStatusAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return setTeacherStatus({
    id: String(formData.get("id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
}
