import type { ScheduleEntryRow } from "@/lib/types/database";

export type EntryIdentity = Pick<
  ScheduleEntryRow,
  | "kind"
  | "class_id"
  | "discipline_id"
  | "teacher_id"
  | "environment_id"
  | "planning_category_id"
  | "weekday"
  | "period"
>;

export type ScheduleDiff = {
  added: EntryIdentity[];
  removed: EntryIdentity[];
  unchanged: number;
};

/** Identidade de uma entrada: o que muda quando ela é movida ou substituída. */
export function entryKey(entry: EntryIdentity): string {
  return [
    entry.kind,
    entry.class_id ?? "",
    entry.discipline_id ?? "",
    entry.teacher_id ?? "",
    entry.environment_id ?? "",
    entry.planning_category_id ?? "",
    entry.weekday,
    entry.period,
  ].join("|");
}

/**
 * Compara a versão de origem com a proposta. Uma aula movida aparece como uma
 * entrada removida no período antigo e outra adicionada no novo.
 */
export function diffEntries(
  base: EntryIdentity[],
  next: EntryIdentity[],
): ScheduleDiff {
  const baseKeys = new Set(base.map(entryKey));
  const nextKeys = new Set(next.map(entryKey));

  const sort = (items: EntryIdentity[]) =>
    [...items].sort(
      (a, b) =>
        a.weekday - b.weekday ||
        a.period - b.period ||
        entryKey(a).localeCompare(entryKey(b)),
    );

  const added = sort(next.filter((entry) => !baseKeys.has(entryKey(entry))));
  const removed = sort(base.filter((entry) => !nextKeys.has(entryKey(entry))));

  return {
    added,
    removed,
    unchanged: next.filter((entry) => baseKeys.has(entryKey(entry))).length,
  };
}
