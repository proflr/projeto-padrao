import { z } from "zod";

import { DISCIPLINE_COLOR_KEYS } from "@/lib/discipline-colors";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    blankToNull,
    z.union([z.null(), z.string().trim().max(max, message)]),
  );

const weekdayArray = z
  .array(
    z.coerce
      .number({ message: "Dia inválido." })
      .int("Dia inválido.")
      .min(1, "Dia inválido.")
      .max(7, "Dia inválido."),
  )
  .min(1, "Selecione ao menos um dia permitido.")
  .refine((days) => new Set(days).size === days.length, {
    message: "Um dia foi selecionado mais de uma vez.",
  });

const periodArray = z
  .array(
    z.coerce
      .number({ message: "Período inválido." })
      .int("Período inválido.")
      .min(1, "Período inválido.")
      .max(20, "Período inválido."),
  )
  .min(1, "Selecione ao menos um período permitido.")
  .refine((periods) => new Set(periods).size === periods.length, {
    message: "Um período foi selecionado mais de uma vez.",
  });

export const planningCategorySchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z][a-z0-9_]{1,39}$/,
      "Use de 2 a 40 caracteres: letras minúsculas, números e _.",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome da categoria.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  description: optionalText(
    600,
    "A descrição deve ter no máximo 600 caracteres.",
  ),
  color_key: z.enum(DISCIPLINE_COLOR_KEYS, {
    message: "Selecione uma cor válida.",
  }),
  requires_presence: z.boolean(),
  default_weekly_periods: z.preprocess(
    blankToNull,
    z.union([
      z.null(),
      z.coerce
        .number({ message: "Informe os períodos de referência." })
        .int("Os períodos devem ser um número inteiro.")
        .min(0, "Os períodos não podem ser negativos.")
        .max(60, "O máximo é de 60 períodos semanais."),
    ]),
  ),
  allowed_weekdays: weekdayArray,
  allowed_periods: periodArray,
  sort_order: z.coerce
    .number({ message: "Informe a ordem." })
    .int("A ordem deve ser um número inteiro.")
    .min(0, "A ordem não pode ser negativa.")
    .max(999, "O máximo é de 999."),
});

export const updatePlanningCategorySchema = planningCategorySchema.extend({
  id: z.uuid("Categoria inválida."),
});

export const planningStatusSchema = z.object({
  id: z.uuid("Categoria inválida."),
  status: z.enum(["active", "inactive"], {
    message: "Selecione uma situação válida.",
  }),
});

export type PlanningCategoryInput = z.infer<typeof planningCategorySchema>;
export type UpdatePlanningCategoryInput = z.infer<
  typeof updatePlanningCategorySchema
>;
