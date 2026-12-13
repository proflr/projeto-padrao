import { describe, expect, it } from "vitest";

import type { ScheduleContext } from "@/lib/data/schedule";
import {
  detectContextConflicts,
  detectVersionConflicts,
} from "@/lib/schedule/conflicts";
import type {
  ScheduleEntryRow,
  ScheduleVersionRow,
} from "@/lib/types/database";

function context(
  overrides: Partial<{
    teachingPeriods: number;
    allocated: number;
    capacity: number;
  }> = {},
): ScheduleContext {
  return {
    settings: {
      id: 1,
      school_name: "Escola",
      timezone: "America/Sao_Paulo",
      lesson_minutes: 50,
      days_per_week: 5,
      periods_per_day: 9,
      active_weekdays: [1, 2, 3, 4, 5],
      created_at: "",
      updated_at: "",
    },
    teachers: [
      {
        id: "t1",
        full_name: "Ana",
        status: "active",
        weekly_teaching_periods: overrides.teachingPeriods ?? 10,
        weekly_planning_periods: 5,
        disciplines: [],
      },
    ],
    classes: [
      {
        id: "c1",
        name: "1º Ano",
        status: "active",
        allocated_periods: overrides.allocated ?? 45,
        weekly_capacity: overrides.capacity ?? 45,
        days_per_week: 5,
        periods_per_day: 9,
        student_count: 20,
        disciplines: [
          {
            discipline: {
              id: "d1",
              name: "Matemática",
              short_name: "MAT",
              requires_environment: false,
            },
            weekly_periods: 10,
            teacher: { id: "t1", full_name: "Ana" },
          },
        ],
      },
    ],
    disciplines: [
      {
        id: "d1",
        name: "Matemática",
        short_name: "MAT",
        requires_environment: false,
      },
    ],
    environments: [],
    planningCategories: [],
    availability: {
      t1: {
        submission: {
          id: "s1",
          teacher_id: "t1",
          status: "approved",
        } as ScheduleContext["availability"][string]["submission"],
        slots: [
          { submission_id: "s1", weekday: 1, period: 1, kind: "unavailable" },
        ],
      },
    },
  } as unknown as ScheduleContext;
}

function lesson(overrides: Partial<ScheduleEntryRow> = {}): ScheduleEntryRow {
  return {
    id: "e1",
    version_id: "v1",
    kind: "lesson",
    class_id: "c1",
    discipline_id: "d1",
    teacher_id: "t1",
    environment_id: null,
    planning_category_id: null,
    weekday: 2,
    period: 1,
    locked: false,
    created_at: "",
    ...overrides,
  };
}

function version(
  overrides: Partial<ScheduleVersionRow> = {},
): ScheduleVersionRow {
  return {
    id: "v1",
    name: "Versão",
    status: "approved",
    mode: "complete",
    engine_status: "optimal",
    stats: {},
    diagnostics: [],
    preferences: {},
    created_by: null,
    approved_by: null,
    approved_at: null,
    base_version_id: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

describe("detector de conflitos", () => {
  it("não acusa carga quando o cadastro está equilibrado", () => {
    const conflicts = detectContextConflicts(context());
    const loadConflicts = conflicts.filter((item) =>
      item.id.startsWith("context:teacher-"),
    );

    expect(loadConflicts).toEqual([]);
  });

  it("acusa carga excedida quando a grade passa dos períodos cadastrados", () => {
    const conflicts = detectContextConflicts(context({ teachingPeriods: 5 }));
    const overload = conflicts.find(
      (item) => item.type === "Carga horária excedida",
    );

    expect(overload?.severity).toBe("critical");
    expect(overload?.teacher).toBe("Ana");
  });

  it("acusa turma incompleta quando a grade não fecha a capacidade", () => {
    const conflicts = detectContextConflicts(
      context({ allocated: 30, capacity: 45 }),
    );

    expect(
      conflicts.find((item) => item.type === "Grade da turma incompleta")
        ?.severity,
    ).toBe("warning");
  });

  it("acusa aulas obrigatórias faltantes e indisponibilidade desrespeitada", () => {
    const conflicts = detectVersionConflicts({
      version: version(),
      entries: [lesson({ weekday: 1, period: 1 })],
      context: context(),
    });

    expect(
      conflicts.find(
        (item) => item.type === "Aulas obrigatórias não distribuídas",
      )?.severity,
    ).toBe("critical");
    expect(
      conflicts.find(
        (item) => item.type === "Indisponibilidade desrespeitada",
      )?.severity,
    ).toBe("critical");
  });

  it("acusa planejamento fora das regras da categoria", () => {
    const base = context();
    base.planningCategories = [
      {
        id: "p1",
        key: "presencial",
        name: "Planejamento presencial",
        color_key: "brand",
        requires_presence: true,
        default_weekly_periods: null,
        allowed_weekdays: [1],
        allowed_periods: [1],
        sort_order: 1,
        status: "active",
        description: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const conflicts = detectVersionConflicts({
      version: version({ status: "draft" }),
      entries: [
        lesson({ id: "e1", weekday: 2, period: 1 }),
        {
          ...lesson({ id: "e2", weekday: 2, period: 2 }),
          kind: "planning",
          class_id: null,
          discipline_id: null,
          planning_category_id: "p1",
        },
      ],
      context: base,
    });

    expect(
      conflicts.find((item) => item.type === "Planejamento fora das regras")
        ?.severity,
    ).toBe("warning");
  });
});
