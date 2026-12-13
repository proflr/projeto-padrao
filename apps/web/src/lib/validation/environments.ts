import { z } from "zod";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    blankToNull,
    z.union([z.null(), z.string().trim().max(max, message)]),
  );

const uuidList = (max: number, message: string) =>
  z
    .array(z.uuid("Selecione um registro válido."))
    .max(max, message)
    .refine((values) => new Set(values).size === values.length, {
      message: "Um registro foi selecionado mais de uma vez.",
    });

const blockSchema = z.object({
  weekday: z.coerce
    .number({ message: "Dia inválido." })
    .int("Dia inválido.")
    .min(1, "Dia inválido.")
    .max(7, "Dia inválido."),
  period: z.coerce
    .number({ message: "Período inválido." })
    .int("Período inválido.")
    .min(1, "Período inválido.")
    .max(20, "Período inválido."),
});

export const environmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome do ambiente.")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  description: optionalText(
    600,
    "A descrição deve ter no máximo 600 caracteres.",
  ),
  capacity: z.preprocess(
    blankToNull,
    z.union([
      z.null(),
      z.coerce
        .number({ message: "Informe a capacidade." })
        .int("A capacidade deve ser um número inteiro.")
        .min(0, "A capacidade não pode ser negativa.")
        .max(999, "O máximo é de 999 pessoas."),
    ]),
  ),
  restrictions: optionalText(
    600,
    "As restrições devem ter no máximo 600 caracteres.",
  ),
  discipline_ids: uuidList(50, "Selecione no máximo 50 disciplinas."),
  teacher_ids: uuidList(100, "Selecione no máximo 100 professores."),
  class_ids: uuidList(100, "Selecione no máximo 100 turmas."),
  blocks: z
    .array(blockSchema)
    .max(140, "A semana possui no máximo 140 períodos.")
    .refine(
      (blocks) =>
        new Set(blocks.map((block) => `${block.weekday}-${block.period}`)).size ===
        blocks.length,
      { message: "Um período de bloqueio foi informado mais de uma vez." },
    ),
});

export const updateEnvironmentSchema = environmentSchema.extend({
  id: z.uuid("Ambiente inválido."),
});

export const environmentStatusSchema = z.object({
  id: z.uuid("Ambiente inválido."),
  status: z.enum(["active", "inactive"], {
    message: "Selecione uma situação válida.",
  }),
});

export type EnvironmentInput = z.infer<typeof environmentSchema>;
export type UpdateEnvironmentInput = z.infer<typeof updateEnvironmentSchema>;
