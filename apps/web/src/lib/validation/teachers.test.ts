import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/validation/errors";
import {
  teacherSchema,
  teacherStatusSchema,
  updateTeacherSchema,
} from "@/lib/validation/teachers";

const validTeacher = {
  full_name: "Maria Aparecida de Souza",
  functional_id: "00012345",
  email: "maria@escola.com",
  phone: "(88) 99999-0000",
  contract_hours: "40",
  weekly_teaching_periods: "20",
  weekly_planning_periods: "10",
  profile_id: "",
  notes: "",
  discipline_ids: ["3f2504e0-4f89-41d3-9a0c-0305e82c3301"],
};

describe("cadastro de professores", () => {
  it("converte formulário em dados tipados", () => {
    const result = teacherSchema.safeParse(validTeacher);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      full_name: "Maria Aparecida de Souza",
      contract_hours: 40,
      weekly_teaching_periods: 20,
      weekly_planning_periods: 10,
      profile_id: null,
      notes: null,
      discipline_ids: ["3f2504e0-4f89-41d3-9a0c-0305e82c3301"],
    });
  });

  it("aceita cadastro sem e-mail, telefone, matrícula e disciplinas", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      functional_id: "",
      email: "",
      phone: "",
      contract_hours: "",
      profile_id: "",
      notes: "",
      discipline_ids: [],
    });

    expect(result.success).toBe(true);
    expect(result.data?.email).toBeNull();
    expect(result.data?.functional_id).toBeNull();
    expect(result.data?.contract_hours).toBeNull();
  });

  it("normaliza o e-mail para minúsculas", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      email: "  MARIA@Escola.COM ",
    });

    expect(result.success).toBe(true);
    expect(result.data?.email).toBe("maria@escola.com");
  });

  it("rejeita e-mail inválido", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      email: "maria.escola.com",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      const fieldErrors = toFieldErrors(result.error);
      expect(fieldErrors.email?.[0]).toContain("e-mail válido");
    }
  });

  it("rejeita períodos negativos, fracionados ou acima do limite", () => {
    expect(
      teacherSchema.safeParse({
        ...validTeacher,
        weekly_teaching_periods: "-1",
      }).success,
    ).toBe(false);

    expect(
      teacherSchema.safeParse({
        ...validTeacher,
        weekly_teaching_periods: "2.5",
      }).success,
    ).toBe(false);

    expect(
      teacherSchema.safeParse({
        ...validTeacher,
        weekly_planning_periods: "61",
      }).success,
    ).toBe(false);
  });

  it("exige quantidade de períodos", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      weekly_teaching_periods: "",
    });

    expect(result.success).toBe(false);
    expect(toFieldErrors(result.error as never).weekly_teaching_periods).toBeDefined();
  });

  it("rejeita disciplina que não é identificador", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      discipline_ids: ["matematica"],
    });

    expect(result.success).toBe(false);
  });

  it("rejeita conta de acesso inválida", () => {
    const result = teacherSchema.safeParse({
      ...validTeacher,
      profile_id: "nao-e-uuid",
    });

    expect(result.success).toBe(false);
  });

  it("exige identificador na edição", () => {
    expect(
      updateTeacherSchema.safeParse({
        ...validTeacher,
        id: "nao-e-uuid",
      }).success,
    ).toBe(false);

    expect(
      updateTeacherSchema.safeParse({
        ...validTeacher,
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      }).success,
    ).toBe(true);
  });

  it("valida a mudança de situação", () => {
    expect(
      teacherStatusSchema.safeParse({
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        status: "inactive",
      }).success,
    ).toBe(true);

    expect(
      teacherStatusSchema.safeParse({
        id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        status: "afastado",
      }).success,
    ).toBe(false);
  });
});
