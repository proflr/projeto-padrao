import { describe, expect, it } from "vitest";

import {
  classSchema,
  classStatusSchema,
  updateClassSchema,
} from "@/lib/validation/classes";
import { toFieldErrors } from "@/lib/validation/errors";

const DISCIPLINE_A = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const DISCIPLINE_B = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";

const validClass = {
  name: "1º Ano A",
  grade_level: "1º ano do ensino médio",
  shift: "morning",
  student_count: "35",
  days_per_week: "5",
  periods_per_day: "9",
  notes: "",
  disciplines: [
    { discipline_id: DISCIPLINE_A, weekly_periods: "25", teacher_id: "" },
    { discipline_id: DISCIPLINE_B, weekly_periods: 20, teacher_id: "" },
  ],
};

function disciplinesError(input: unknown) {
  const result = classSchema.safeParse(input);
  expect(result.success).toBe(false);

  if (result.success) return "";
  return toFieldErrors(result.error).disciplines?.[0] ?? "";
}

describe("cadastro de turmas", () => {
  it("converte o formulário em dados tipados", () => {
    const result = classSchema.safeParse(validClass);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      name: "1º Ano A",
      student_count: 35,
      days_per_week: 5,
      periods_per_day: 9,
      notes: null,
      disciplines: [
        {
          discipline_id: DISCIPLINE_A,
          weekly_periods: 25,
          teacher_id: null,
        },
        {
          discipline_id: DISCIPLINE_B,
          weekly_periods: 20,
          teacher_id: null,
        },
      ],
    });
  });

  it("exige que a grade feche exatamente a capacidade", () => {
    const exact = classSchema.safeParse({
      ...validClass,
      disciplines: [
        { discipline_id: DISCIPLINE_A, weekly_periods: 45, teacher_id: "" },
      ],
    });
    expect(exact.success).toBe(true);

    expect(
      disciplinesError({
        ...validClass,
        disciplines: [
          { discipline_id: DISCIPLINE_A, weekly_periods: 44, teacher_id: "" },
        ],
      }),
    ).toContain("capacidade");

    expect(
      disciplinesError({
        ...validClass,
        days_per_week: "5",
        periods_per_day: "8",
      }),
    ).toContain("40");
  });

  it("rejeita disciplina repetida na grade", () => {
    expect(
      disciplinesError({
        ...validClass,
        disciplines: [
          { discipline_id: DISCIPLINE_A, weekly_periods: 1, teacher_id: "" },
          { discipline_id: DISCIPLINE_A, weekly_periods: 44, teacher_id: "" },
        ],
      }),
    ).toBeTruthy();
  });

  it("aceita aluno não informado", () => {
    const result = classSchema.safeParse({
      ...validClass,
      student_count: "",
    });

    expect(result.success).toBe(true);
    expect(result.data?.student_count).toBeNull();
  });

  it("rejeita turno inválido", () => {
    expect(
      classSchema.safeParse({ ...validClass, shift: "madrugada" }).success,
    ).toBe(false);
  });

  it("rejeita capacidade fora dos limites", () => {
    expect(
      classSchema.safeParse({ ...validClass, days_per_week: "8" }).success,
    ).toBe(false);

    expect(
      classSchema.safeParse({ ...validClass, periods_per_day: "13" }).success,
    ).toBe(false);

    expect(
      classSchema.safeParse({ ...validClass, days_per_week: "0" }).success,
    ).toBe(false);
  });

  it("rejeita alunos negativos", () => {
    expect(
      classSchema.safeParse({ ...validClass, student_count: "-1" }).success,
    ).toBe(false);
  });

  it("rejeita disciplina ou professor inválido", () => {
    expect(
      classSchema.safeParse({
        ...validClass,
        disciplines: [
          { discipline_id: "matematica", weekly_periods: 45, teacher_id: "" },
        ],
      }).success,
    ).toBe(false);

    expect(
      classSchema.safeParse({
        ...validClass,
        disciplines: [
          {
            discipline_id: DISCIPLINE_A,
            weekly_periods: 45,
            teacher_id: "professor",
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("exige identificador na edição", () => {
    expect(
      updateClassSchema.safeParse({ ...validClass, id: "nao-e-uuid" }).success,
    ).toBe(false);
  });

  it("valida a mudança de situação", () => {
    expect(
      classStatusSchema.safeParse({
        id: DISCIPLINE_A,
        status: "inactive",
      }).success,
    ).toBe(true);

    expect(
      classStatusSchema.safeParse({
        id: DISCIPLINE_A,
        status: "arquivada",
      }).success,
    ).toBe(false);
  });
});
