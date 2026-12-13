import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/validation/errors";
import { planningCategorySchema } from "@/lib/validation/planning";

const valid = {
  key: "Presencial",
  name: "Planejamento presencial",
  description: "",
  color_key: "brand",
  requires_presence: true,
  default_weekly_periods: "",
  allowed_weekdays: [1, 2, 3, 4, 5],
  allowed_periods: [1, 2, 3],
  sort_order: "1",
};

describe("categoria de planejamento", () => {
  it("normaliza a chave e converte os números", () => {
    const result = planningCategorySchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      key: "presencial",
      default_weekly_periods: null,
      sort_order: 1,
    });
  });

  it("recusa chave com formato inválido", () => {
    for (const key of ["a", "com espaço", "1abc", "ácento", "com-hífen"]) {
      expect(
        planningCategorySchema.safeParse({ ...valid, key }).success,
      ).toBe(false);
    }
  });

  it("exige ao menos um dia e um período", () => {
    const withoutDays = planningCategorySchema.safeParse({
      ...valid,
      allowed_weekdays: [],
    });
    const withoutPeriods = planningCategorySchema.safeParse({
      ...valid,
      allowed_periods: [],
    });

    expect(withoutDays.success).toBe(false);
    expect(withoutPeriods.success).toBe(false);
  });

  it("recusa cor desconhecida", () => {
    const result = planningCategorySchema.safeParse({
      ...valid,
      color_key: "arco-íris",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(toFieldErrors(result.error).color_key?.length).toBeGreaterThan(0);
    }
  });

  it("recusa referência acima de 60 períodos", () => {
    expect(
      planningCategorySchema.safeParse({
        ...valid,
        default_weekly_periods: "61",
      }).success,
    ).toBe(false);
  });
});
