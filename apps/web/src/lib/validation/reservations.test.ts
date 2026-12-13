import { describe, expect, it } from "vitest";

import { isoWeekday } from "@/lib/utils";
import { reservationSchema } from "@/lib/validation/reservations";

const ENVIRONMENT_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const valid = {
  environment_id: ENVIRONMENT_ID,
  teacher_id: "",
  class_id: "",
  reservation_date: "2026-12-14",
  periods: ["1", "2"],
  notes: "",
};

describe("reserva de ambiente", () => {
  it("normaliza opcionais e converte as aulas", () => {
    const result = reservationSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      teacher_id: null,
      class_id: null,
      periods: [1, 2],
      notes: null,
    });
  });

  it("recusa data mal formatada", () => {
    for (const date of ["14/12/2026", "", "2026-13-40"]) {
      expect(
        reservationSchema.safeParse({ ...valid, reservation_date: date })
          .success,
      ).toBe(false);
    }
  });

  it("recusa aulas fora da faixa, vazias ou repetidas", () => {
    for (const periods of [[], ["0"], ["21"], ["1.5"], ["1", "1"]]) {
      expect(
        reservationSchema.safeParse({ ...valid, periods }).success,
      ).toBe(false);
    }
  });

  it("calcula o dia ISO da data", () => {
    expect(isoWeekday("2026-12-14")).toBe(1);
    expect(isoWeekday("2026-12-18")).toBe(5);
    expect(isoWeekday("2026-12-19")).toBe(6);
    expect(isoWeekday("2026-12-20")).toBe(7);
  });
});
