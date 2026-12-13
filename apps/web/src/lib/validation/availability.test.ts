import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/validation/errors";
import { availabilitySchema } from "@/lib/validation/availability";

const valid = {
  teacher_id: "",
  notes: "",
  submit: true,
  slots: [{ weekday: 1, period: 2, kind: "unavailable" }],
};

describe("disponibilidade docente", () => {
  it("normaliza o formulário e envia para análise", () => {
    const result = availabilitySchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      teacher_id: null,
      notes: null,
      submit: true,
    });
  });

  it("mantém rascunho quando o envio não é pedido", () => {
    const result = availabilitySchema.safeParse({
      ...valid,
      submit: undefined,
    });

    expect(result.success).toBe(true);
    expect(result.data?.submit).toBe(false);
  });

  it("recusa o mesmo período informado duas vezes", () => {
    const result = availabilitySchema.safeParse({
      ...valid,
      slots: [
        { weekday: 1, period: 2, kind: "unavailable" },
        { weekday: 1, period: 2, kind: "preferred" },
      ],
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(toFieldErrors(result.error).slots?.length).toBeGreaterThan(0);
    }
  });

  it("recusa dia ou período fora da faixa", () => {
    for (const slot of [
      { weekday: 0, period: 1, kind: "unavailable" },
      { weekday: 8, period: 1, kind: "unavailable" },
      { weekday: 1, period: 0, kind: "preferred" },
      { weekday: 1, period: 21, kind: "preferred" },
    ]) {
      expect(
        availabilitySchema.safeParse({ ...valid, slots: [slot] }).success,
      ).toBe(false);
    }
  });

  it("recusa tipo de período desconhecido", () => {
    expect(
      availabilitySchema.safeParse({
        ...valid,
        slots: [{ weekday: 1, period: 1, kind: "férias" }],
      }).success,
    ).toBe(false);
  });
});
