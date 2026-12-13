import { describe, expect, it } from "vitest";

import {
  createUserSchema,
  emailSchema,
  passwordSchema,
  updateUserAccessSchema,
} from "@/lib/validation/auth";
import { schoolSettingsSchema } from "@/lib/validation/settings";
import { toFieldErrors } from "@/lib/validation/errors";

const validSettings = {
  school_name: "Escola Modelo",
  timezone: "America/Sao_Paulo",
  lesson_minutes: 50,
  days_per_week: 5,
  periods_per_day: 9,
  active_weekdays: [1, 2, 3, 4, 5],
};

describe("configuração institucional", () => {
  it("aceita a configuração inicial de 45 períodos semanais", () => {
    const result = schoolSettingsSchema.safeParse(validSettings);
    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.days_per_week * result.data.periods_per_day).toBe(45);
    }
  });

  it("rejeita dias letivos que não batem com a quantidade informada", () => {
    const result = schoolSettingsSchema.safeParse({
      ...validSettings,
      active_weekdays: [1, 2, 3],
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      const fieldErrors = toFieldErrors(result.error);
      expect(fieldErrors.active_weekdays?.[0]).toContain("dias letivos");
    }
  });

  it("rejeita dias duplicados", () => {
    const result = schoolSettingsSchema.safeParse({
      ...validSettings,
      active_weekdays: [1, 1, 2, 3, 4],
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      const fieldErrors = toFieldErrors(result.error);
      expect(fieldErrors.active_weekdays).toContain("Não repita dias letivos.");
    }
  });

  it("rejeita duração fora da faixa permitida", () => {
    const result = schoolSettingsSchema.safeParse({
      ...validSettings,
      lesson_minutes: 10,
    });

    expect(result.success).toBe(false);
  });

  it("rejeita quantidade de períodos acima do limite", () => {
    const result = schoolSettingsSchema.safeParse({
      ...validSettings,
      periods_per_day: 25,
      days_per_week: 1,
      active_weekdays: [1],
    });

    expect(result.success).toBe(false);
  });
});

describe("validação de usuários", () => {
  it("normaliza o e-mail", () => {
    expect(emailSchema.parse("  Maria@Escola.COM ")).toBe("maria@escola.com");
  });

  it("rejeita senha sem número", () => {
    expect(passwordSchema.safeParse("senhaforte").success).toBe(false);
  });

  it("rejeita senha sem letra", () => {
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });

  it("rejeita senha curta", () => {
    expect(passwordSchema.safeParse("a1b2c3").success).toBe(false);
  });

  it("aceita senha com letras e números", () => {
    expect(passwordSchema.safeParse("escola2026").success).toBe(true);
  });

  it("valida a criação de usuário", () => {
    const result = createUserSchema.safeParse({
      full_name: "Maria da Silva",
      email: "maria@escola.com",
      role: "coordination",
      password: "escola2026",
    });

    expect(result.success).toBe(true);
  });

  it("rejeita papel desconhecido na criação", () => {
    const result = createUserSchema.safeParse({
      full_name: "Maria da Silva",
      email: "maria@escola.com",
      role: "superadmin",
      password: "escola2026",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita identificador inválido ao atualizar acesso", () => {
    const result = updateUserAccessSchema.safeParse({
      user_id: "nao-e-uuid",
      role: "teacher",
      status: "active",
    });

    expect(result.success).toBe(false);
  });

  it("aceita atualização de acesso válida", () => {
    const result = updateUserAccessSchema.safeParse({
      user_id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      role: "management",
      status: "inactive",
    });

    expect(result.success).toBe(true);
  });
});
