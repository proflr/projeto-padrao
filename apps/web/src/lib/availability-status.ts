import type { AvailabilityStatus } from "@/lib/types/database";

export const AVAILABILITY_STATUS_LABELS: Record<AvailabilityStatus, string> = {
  draft: "Rascunho",
  submitted: "Aguardando análise",
  approved: "Aprovada",
  rejected: "Rejeitada",
  changes_requested: "Ajustes solicitados",
};

export const AVAILABILITY_STATUS_BADGE: Record<
  AvailabilityStatus,
  "neutral" | "info" | "success" | "danger" | "warning"
> = {
  draft: "neutral",
  submitted: "info",
  approved: "success",
  rejected: "danger",
  changes_requested: "warning",
};

export const AVAILABILITY_KIND_LABELS = {
  preferred: "Preferencial",
  unavailable: "Indisponível",
} as const;
