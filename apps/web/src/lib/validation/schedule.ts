import { z } from "zod";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

export const generateScheduleSchema = z.object({
  name: z.preprocess(
    blankToNull,
    z.union([
      z.null(),
      z
        .string()
        .trim()
        .min(2, "O nome deve ter ao menos 2 caracteres.")
        .max(120, "O nome deve ter no máximo 120 caracteres."),
    ]),
  ),
  mode: z.enum(["complete", "partial"], {
    message: "Selecione uma modalidade válida.",
  }),
  time_limit_seconds: z.coerce
    .number({ message: "Informe o tempo limite." })
    .int("O tempo deve ser um número inteiro.")
    .min(5, "O tempo mínimo é de 5 segundos.")
    .max(300, "O tempo máximo é de 300 segundos."),
});

export const moveEntrySchema = z.object({
  entry_id: z.uuid("Aula inválida."),
  version_id: z.uuid("Versão inválida."),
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

export const removeEntrySchema = z.object({
  entry_id: z.uuid("Aula inválida."),
  version_id: z.uuid("Versão inválida."),
});

export const approveVersionSchema = z.object({
  id: z.uuid("Versão inválida."),
});

export type GenerateScheduleInput = z.infer<typeof generateScheduleSchema>;
export type MoveEntryInput = z.infer<typeof moveEntrySchema>;
