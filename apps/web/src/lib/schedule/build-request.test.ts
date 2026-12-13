import { describe, expect, it } from "vitest";

import type { ScheduleContext } from "@/lib/data/schedule";
import {
  buildSolveRequest,
  toFixedAssignments,
} from "@/lib/schedule/build-request";
import type {
  AvailabilitySubmissionRow,
  ScheduleEntryRow,
} from "@/lib/types/database";

function submission(status: AvailabilitySubmissionRow["status"]) {
  return { status } as AvailabilitySubmissionRow;
}

function context(
  overrides: Partial<{
    availabilityStatus: AvailabilitySubmissionRow["status"];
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
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    teachers: [
      {
        id: "t1",
        full_name: "Ana",
        weekly_teaching_periods: 20,
        weekly_planning_periods: 5,
        status: "active",
        disciplines: [],
      },
    ],
    classes: [
      {
        id: "c1",
        name: "1º Ano",
        status: "active",
        days_per_week: 5,
        periods_per_day: 9,
        student_count: 30,
        disciplines: [
          {
            discipline: { id: "d1", name: "Matemática" },
            weekly_periods: 10,
            teacher: { id: "t1", full_name: "Ana" },
          },
        ],
      },
      {
        id: "c2",
        name: "Turma inativa",
        status: "inactive",
        days_per_week: 5,
        periods_per_day: 9,
        student_count: 10,
        disciplines: [],
      },
    ],
    disciplines: [
      {
        id: "d1",
        name: "Matemática",
        requires_environment: false,
        allows_consecutive: true,
      },
    ],
    environments: [],
    planningCategories: [],
    availability: {
      t1: {
        submission: submission(overrides.availabilityStatus ?? "approved"),
        slots: [
          { submission_id: "s1", weekday: 1, period: 1, kind: "unavailable" },
          { submission_id: "s1", weekday: 2, period: 2, kind: "preferred" },
        ],
      },
    },
  } as unknown as ScheduleContext;
}

describe("pedido enviado ao motor", () => {
  it("leva a semana, a carga e a grade das turmas ativas", () => {
    const request = buildSolveRequest({
      context: context(),
      mode: "complete",
    });

    expect(request.days).toEqual([1, 2, 3, 4, 5]);
    expect(request.periods_per_day).toBe(9);
    expect(request.teachers[0]).toMatchObject({
      id: "t1",
      teaching_periods: 20,
      planning_periods: 5,
    });
    expect(request.classes).toHaveLength(1);
    expect(request.classes[0]).toMatchObject({
      id: "c1",
      days: [1, 2, 3, 4, 5],
      periods_per_day: 9,
      disciplines: [
        { discipline_id: "d1", teacher_id: "t1", weekly_periods: 10 },
      ],
    });
    expect(request.fixed).toEqual([]);
  });

  it("mantém indisponibilidade mesmo sem aprovação e só usa preferência aprovada", () => {
    const approved = buildSolveRequest({
      context: context(),
      mode: "complete",
    });
    expect(approved.teachers[0].availability).toEqual([
      { weekday: 1, period: 1, kind: "unavailable" },
      { weekday: 2, period: 2, kind: "preferred" },
    ]);

    const drafted = buildSolveRequest({
      context: context({ availabilityStatus: "draft" }),
      mode: "complete",
    });
    expect(drafted.teachers[0].availability).toEqual([
      { weekday: 1, period: 1, kind: "unavailable" },
    ]);
  });

  it("converte entradas preservadas em horários fixos na modalidade parcial", () => {
    const entries = [
      {
        id: "e1",
        kind: "lesson",
        class_id: "c1",
        discipline_id: "d1",
        teacher_id: "t1",
        environment_id: null,
        planning_category_id: null,
        weekday: 3,
        period: 4,
      },
      {
        id: "e2",
        kind: "planning",
        class_id: null,
        discipline_id: null,
        teacher_id: "t1",
        environment_id: null,
        planning_category_id: "p1",
        weekday: 3,
        period: 5,
      },
    ] as ScheduleEntryRow[];

    expect(toFixedAssignments(entries)).toEqual([
      {
        kind: "lesson",
        class_id: "c1",
        discipline_id: "d1",
        teacher_id: "t1",
        environment_id: null,
        planning_category_id: null,
        weekday: 3,
        period: 4,
      },
      {
        kind: "planning",
        class_id: null,
        discipline_id: null,
        teacher_id: "t1",
        environment_id: null,
        planning_category_id: "p1",
        weekday: 3,
        period: 5,
      },
    ]);
  });
});
