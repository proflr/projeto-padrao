import type { ScheduleVersionStatus } from "@/lib/types/database";

export const SCHEDULE_STATUS_LABELS: Record<ScheduleVersionStatus, string> = {
  draft: "Rascunho",
  approved: "Aprovada",
  superseded: "Substituída",
  archived: "Arquivada",
};

export const SCHEDULE_STATUS_BADGE: Record<
  ScheduleVersionStatus,
  "neutral" | "info" | "success" | "warning" | "danger"
> = {
  draft: "warning",
  approved: "success",
  superseded: "neutral",
  archived: "neutral",
};

export const SCHEDULE_MODE_LABELS: Record<string, string> = {
  complete: "Completa",
  partial: "Parcial",
  manual: "Ajuste manual",
};

export const ENGINE_STATUS_LABELS: Record<string, string> = {
  optimal: "Ótimo",
  feasible: "Viável",
  infeasible: "Impossível",
  unknown: "Indeterminado",
};
