import { z } from "zod";

import { DISCIPLINE_COLOR_KEYS } from "@/lib/discipline-colors";

const optionalPeriods = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.union([
    z.null(),
    z.coerce
      .number({ message: "Informe um número de períodos." })
      .int("Os períodos devem ser um número inteiro.")
      .min(1, "Informe ao menos 1 período.")
      .max(60, "O máximo é de 60 períodos semanais."),
  ]),
);

export const disciplineSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome da disciplina.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  short_name: z
    .string()
    .trim()
    .min(1, "Informe a sigla usada na grade.")
    .max(12, "A sigla deve ter no máximo 12 caracteres.")
    .transform((value) => value.toUpperCase()),
  color_key: z.enum(DISCIPLINE_COLOR_KEYS, {
    message: "Selecione uma cor válida.",
  }),
  default_weekly_periods: optionalPeriods,
  allows_consecutive: z.boolean(),
  requires_environment: z.boolean(),
  pedagogical_notes: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.union([
      z.null(),
      z
        .string()
        .trim()
        .max(600, "As observações devem ter no máximo 600 caracteres."),
    ]),
  ),
});

export const updateDisciplineSchema = disciplineSchema.extend({
  id: z.uuid("Disciplina inválida."),
});

export const disciplineStatusSchema = z.object({
  id: z.uuid("Disciplina inválida."),
  status: z.enum(["active", "inactive"], {
    message: "Selecione uma situação válida.",
  }),
});

export type DisciplineInput = z.infer<typeof disciplineSchema>;
export type UpdateDisciplineInput = z.infer<typeof updateDisciplineSchema>;
export type DisciplineStatusInput = z.infer<typeof disciplineStatusSchema>;
