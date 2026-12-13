import { describe, expect, it } from "vitest";

import { diffEntries, entryKey, type EntryIdentity } from "@/lib/schedule/diff";

function entry(overrides: Partial<EntryIdentity> = {}): EntryIdentity {
  return {
    kind: "lesson",
    class_id: "c1",
    discipline_id: "d1",
    teacher_id: "t1",
    environment_id: null,
    planning_category_id: null,
    weekday: 1,
    period: 1,
    ...overrides,
  };
}

describe("comparação de versões", () => {
  it("não aponta alterações quando as grades são iguais", () => {
    const diff = diffEntries([entry()], [entry()]);

    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.unchanged).toBe(1);
  });

  it("mostra uma aula movida como remoção e inclusão", () => {
    const diff = diffEntries(
      [entry({ weekday: 1, period: 1 })],
      [entry({ weekday: 2, period: 3 })],
    );

    expect(diff.removed).toEqual([entry({ weekday: 1, period: 1 })]);
    expect(diff.added).toEqual([entry({ weekday: 2, period: 3 })]);
    expect(diff.unchanged).toBe(0);
  });

  it("distingue troca de professor e de ambiente", () => {
    const base = entry();
    const withOtherTeacher = entry({ teacher_id: "t2" });
    const withEnvironment = entry({ environment_id: "e1" });

    expect(entryKey(base)).not.toBe(entryKey(withOtherTeacher));
    expect(entryKey(base)).not.toBe(entryKey(withEnvironment));

    const diff = diffEntries([base], [withOtherTeacher, withEnvironment]);
    expect(diff.removed).toHaveLength(1);
    expect(diff.added).toHaveLength(2);
  });
});
