"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import {
  approveScheduleVersion,
  discardScheduleVersion,
  generateSchedule,
  moveScheduleEntry,
  removeScheduleEntry,
  restoreScheduleVersion,
  startScheduleSimulation,
} from "@/lib/services/schedule";

export type GenerateState = {
  ok: boolean;
  error?: string;
  diagnostics?: string[];
} | null;

export async function generateScheduleAction(
  _previousState: GenerateState,
  formData: FormData,
): Promise<GenerateState> {
  const result = await generateSchedule({
    name: String(formData.get("name") ?? ""),
    mode: String(formData.get("mode") ?? "complete"),
    time_limit_seconds: String(formData.get("time_limit_seconds") ?? "30"),
  });

  if (result.ok) {
    // Fica na montagem: a nova grade aparece imediatamente na visão abaixo.
    redirect(`/schedule?version=${result.versionId}&created=1`);
  }

  return {
    ok: false,
    error: result.error,
    diagnostics: result.diagnostics,
  };
}

export async function approveScheduleAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return approveScheduleVersion({
    id: String(formData.get("id") ?? ""),
  });
}

export async function startSimulationAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await startScheduleSimulation({
    id: String(formData.get("id") ?? ""),
  });

  if (result.ok) {
    redirect(`/schedule/${result.data?.id ?? ""}?simulation=1`);
  }

  return result;
}

export async function restoreVersionAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await restoreScheduleVersion({
    id: String(formData.get("id") ?? ""),
  });

  if (result.ok) {
    redirect(`/schedule/${result.data?.id ?? ""}?simulation=1`);
  }

  return result;
}

export async function discardSimulationAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await discardScheduleVersion({
    id: String(formData.get("id") ?? ""),
  });

  if (result.ok) {
    redirect("/schedule");
  }

  return result;
}

export async function entryAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const intent = String(formData.get("intent") ?? "move");
  const entry_id = String(formData.get("entry_id") ?? "");
  const version_id = String(formData.get("version_id") ?? "");

  if (intent === "remove") {
    return removeScheduleEntry({ entry_id, version_id });
  }

  return moveScheduleEntry({
    entry_id,
    version_id,
    weekday: String(formData.get("weekday") ?? ""),
    period: String(formData.get("period") ?? ""),
  });
}
