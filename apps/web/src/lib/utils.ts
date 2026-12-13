import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ProfileStatus, UserRole } from "@/lib/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  coordination: "Coordenação",
  teacher: "Professor",
  management: "Gestão",
};

export const STATUS_LABELS: Record<ProfileStatus, string> = {
  active: "Ativo",
  inactive: "Inativo",
};

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
  7: "Domingo",
};

export const WEEKDAY_SHORT_LABELS: Record<number, string> = {
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
  7: "Dom",
};

/** Dia ISO da data (1 = segunda … 7 = domingo), sem depender do fuso local. */
export function isoWeekday(date: string): number {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return ((day + 6) % 7) + 1;
}

/** Soma dias a uma data ISO (YYYY-MM-DD) sem depender do fuso local. */
export function addDaysIso(date: string, amount: number): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + amount);
  return parsed.toISOString().slice(0, 10);
}

/** Data de hoje (YYYY-MM-DD) no fuso informado. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Primeira data letiva a partir de hoje. Usada para sugerir uma data válida
 * quando a página é aberta em um fim de semana ou feriado semanal.
 */
export function nextActiveDate(
  today: string,
  activeWeekdays: readonly number[],
): string {
  if (activeWeekdays.length === 0) return today;

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = addDaysIso(today, offset);
    if (activeWeekdays.includes(isoWeekday(candidate))) {
      return candidate;
    }
  }

  return today;
}

export function formatDateTime(value: string, timeZone = "America/Sao_Paulo") {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

export function formatDate(value: string, timeZone = "America/Sao_Paulo") {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone,
  }).format(new Date(value));
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR").format(value);
}
