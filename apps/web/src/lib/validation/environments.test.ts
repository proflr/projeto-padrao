import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/validation/errors";
import { environmentSchema } from "@/lib/validation/environments";

const valid = {
  name: "Laboratório de Ciências",
  description: "",
  capacity: "35",
  restrictions: "",
  discipline_ids: [],
  teacher_ids: [],
  class_ids: [],
  blocks: [],
};

describe("ambiente escolar", () => {
  it("converte capacidade e limpa campos opcionais", () => {
    const result = environmentSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      name: "Laboratório de Ciências",
      description: null,
      capacity: 35,
      restrictions: null,
    });
  });

  it("aceita capacidade em branco", () => {
    const result = environmentSchema.safeParse({ ...valid, capacity: "" });

    expect(result.success).toBe(true);
    expect(result.data?.capacity).toBeNull();
  });

  it("recusa capacidade negativa ou fracionada", () => {
    for (const capacity of [-1, 2.5, 1000]) {
      expect(
        environmentSchema.safeParse({ ...valid, capacity }).success,
      ).toBe(false);
    }
  });

  it("recusa o mesmo bloqueio duas vezes", () => {
    const result = environmentSchema.safeParse({
      ...valid,
      blocks: [
        { weekday: 1, period: 1 },
        { weekday: 1, period: 1 },
      ],
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(toFieldErrors(result.error).blocks?.length).toBeGreaterThan(0);
    }
  });

  it("recusa dia de bloqueio fora da semana", () => {
    expect(
      environmentSchema.safeParse({
        ...valid,
        blocks: [{ weekday: 9, period: 1 }],
      }).success,
    ).toBe(false);
  });
});
