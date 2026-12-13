import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/validation/errors";
import { workloadSchema } from "@/lib/validation/workloads";

const TEACHER_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const validWorkload = {
  id: TEACHER_ID,
  weekly_teaching_periods: "45",
  weekly_planning_periods: 5,
};

describe("carga horária do professor", () => {
  it("converte o formulário em períodos inteiros", () => {
    const result = workloadSchema.safeParse(validWorkload);

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      id: TEACHER_ID,
      weekly_teaching_periods: 45,
      weekly_planning_periods: 5,
    });
  });

  it("exige identificador válido do professor", () => {
    expect(
      workloadSchema.safeParse({ ...validWorkload, id: "professor" }).success,
    ).toBe(false);
  });

  it("recusa períodos vazios, negativos ou fracionados", () => {
    for (const value of ["", -1, 2.5, null]) {
      const result = workloadSchema.safeParse({
        ...validWorkload,
        weekly_teaching_periods: value,
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(
          toFieldErrors(result.error).weekly_teaching_periods?.length,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("limita a carga a 60 períodos semanais", () => {
    expect(
      workloadSchema.safeParse({
        ...validWorkload,
        weekly_planning_periods: 60,
      }).success,
    ).toBe(true);

    expect(
      workloadSchema.safeParse({
        ...validWorkload,
        weekly_planning_periods: 61,
      }).success,
    ).toBe(false);
  });

  it("aceita carga de regência zerada desde que não haja atribuições", () => {
    const result = workloadSchema.safeParse({
      ...validWorkload,
      weekly_teaching_periods: "0",
    });

    expect(result.success).toBe(true);
    expect(result.data?.weekly_teaching_periods).toBe(0);
  });
});
