import { z } from "zod";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    blankToNull,
    z.union([z.null(), z.string().trim().max(max, message)]),
  );

const optionalEmail = z.preprocess(
  blankToNull,
  z.union([
    z.null(),
    z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Informe um e-mail válido.")),
  ]),
);

const requiredPeriods = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? undefined : value,
  z.coerce
    .number({ message: "Informe a quantidade de períodos." })
    .int("Os períodos devem ser um número inteiro.")
    .min(0, "Os períodos não podem ser negativos.")
    .max(60, "O máximo é de 60 períodos semanais."),
);

const optionalContractHours = z.preprocess(
  blankToNull,
  z.union([
    z.null(),
    z.coerce
      .number({ message: "Informe as horas contratuais." })
      .min(0, "As horas contratuais não podem ser negativas.")
      .max(60, "O máximo é de 60 horas contratuais."),
  ]),
);

export const teacherSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, "Informe o nome completo do professor.")
    .max(120, "O nome deve ter no máximo 120 caracteres."),
  functional_id: optionalText(30, "A matrícula deve ter no máximo 30 caracteres."),
  email: optionalEmail,
  phone: optionalText(20, "O telefone deve ter no máximo 20 caracteres."),
  contract_hours: optionalContractHours,
  weekly_teaching_periods: requiredPeriods,
  weekly_planning_periods: requiredPeriods,
  profile_id: z.preprocess(
    (value) =>
      value === "" || value === null || value === undefined ? null : value,
    z.union([z.null(), z.uuid("Selecione uma conta válida.")]),
  ),
  notes: optionalText(600, "As observações devem ter no máximo 600 caracteres."),
  discipline_ids: z
    .array(z.uuid("Disciplina inválida."))
    .max(30, "Selecione no máximo 30 disciplinas."),
});

export const updateTeacherSchema = teacherSchema.extend({
  id: z.uuid("Professor inválido."),
});

export const teacherStatusSchema = z.object({
  id: z.uuid("Professor inválido."),
  status: z.enum(["active", "inactive"], {
    message: "Selecione uma situação válida.",
  }),
});

export type TeacherInput = z.infer<typeof teacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;
export type TeacherStatusInput = z.infer<typeof teacherStatusSchema>;
