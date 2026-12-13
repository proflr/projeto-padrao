"use server";

import type { ActionResult } from "@/lib/action-result";
import { updateTeacherWorkload } from "@/lib/services/workloads";

export async function updateWorkloadAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return updateTeacherWorkload({
    id: String(formData.get("id") ?? ""),
    weekly_teaching_periods: String(
      formData.get("weekly_teaching_periods") ?? "",
    ),
    weekly_planning_periods: String(
      formData.get("weekly_planning_periods") ?? "",
    ),
  });
}
