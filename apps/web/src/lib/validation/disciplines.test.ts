import { describe, expect, it } from "vitest";

import {
  disciplineSchema,
  disciplineStatusSchema,
  updateDisciplineSchema,
} from "@/lib/validation/disciplines";
import { toFieldErrors } from "@/lib/validation/errors";

const validDiscipline = {
  name: "Matemática",
  short_name: "mat",
  color_key: "brand",
  default_weekly_periods: 5,
  allows_consecutive: true,
  requires_environment: false,
  pedagogical_notes: "",
};

describe("cadastro de disciplinas", () => {
  it("normaliza a sigla para maiúsculas", () => {
    const result = disciplineSchema.safeParse(validDiscipline);

    expect(result.success).toBe(true);
    expect(result.data?.short_name).toBe("MAT");
  });

  it("aceita disciplina sem períodos de referência", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      default_weekly_periods: "",
    });

    expect(result.success).toBe(true);
    expect(result.data?.default_weekly_periods).toBeNull();
  });

  it("converte períodos digitados como texto", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      default_weekly_periods: "6",
    });

    expect(result.success).toBe(true);
    expect(result.data?.default_weekly_periods).toBe(6);
  });

  it("rejeita períodos de referência fora da faixa", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      default_weekly_periods: 61,
    });

    expect(result.success).toBe(false);
  });

  it("rejeita sigla acima de 12 caracteres", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      short_name: "MATEMATICAFUND",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      const fieldErrors = toFieldErrors(result.error);
      expect(fieldErrors.short_name?.[0]).toContain("12 caracteres");
    }
  });

  it("rejeita nome muito curto", () => {
    const result = disciplineSchema.safeParse({ ...validDiscipline, name: "A" });
    expect(result.success).toBe(false);
  });

  it("rejeita cor fora da paleta", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      color_key: "preto",
    });
    expect(result.success).toBe(false);
  });

  it("transforma observações vazias em nulo", () => {
    const result = disciplineSchema.safeParse({
      ...validDiscipline,
      pedagogical_notes: "",
    });

    expect(result.success).toBe(true);
    expect(result.data?.pedagogical_notes).toBeNull();
  });

  it("exige identificador válido na edição", () => {
    const result = updateDisciplineSchema.safeParse({
      ...validDiscipline,
      id: "nao-e-uuid",
    });

    expect(result.success).toBe(false);
  });

  it("valida a mudança de situação", () => {
    expect(
      disciplineStatusSchema.safeParse({
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        status: "inactive",
      }).success,
    ).toBe(true);

    expect(
      disciplineStatusSchema.safeParse({
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        status: "arquivada",
      }).success,
    ).toBe(false);
  });
});
