import type { ClassShift } from "@/lib/types/database";

export const CLASS_SHIFTS: readonly ClassShift[] = [
  "morning",
  "afternoon",
  "evening",
  "full_time",
] as const;

export const CLASS_SHIFT_LABELS: Record<ClassShift, string> = {
  morning: "Matutino",
  afternoon: "Vespertino",
  evening: "Noturno",
  full_time: "Integral",
};

export const CLASS_SHIFT_BADGE: Record<
  ClassShift,
  "info" | "brand" | "neutral" | "warning"
> = {
  morning: "info",
  afternoon: "brand",
  evening: "neutral",
  full_time: "warning",
};
