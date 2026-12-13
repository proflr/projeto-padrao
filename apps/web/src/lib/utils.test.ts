import { describe, expect, it } from "vitest";

import { addDaysIso, nextActiveDate, todayIn } from "@/lib/utils";

describe("datas da reserva", () => {
  it("soma dias sem depender do fuso e vira o mês", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2026-12-14", -1)).toBe("2026-12-13");
  });

  it("sugere a próxima data letiva quando hoje é sábado", () => {
    // 12/12/2026 é sábado; a próxima segunda é 14/12.
    expect(nextActiveDate("2026-12-12", [1, 2, 3, 4, 5])).toBe("2026-12-14");
  });

  it("respeita a semana configurada da escola", () => {
    expect(nextActiveDate("2026-12-12", [2, 4])).toBe("2026-12-15");
  });

  it("mantém a data quando não há dias letivos configurados", () => {
    expect(nextActiveDate("2026-12-12", [])).toBe("2026-12-12");
  });

  it("devolve a data de hoje no fuso da escola", () => {
    expect(todayIn("America/Sao_Paulo")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
