import { z } from "zod";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

export const reservationSchema = z.object({
  environment_id: z.uuid("Selecione o ambiente."),
  teacher_id: z.preprocess(
    blankToNull,
    z.union([z.null(), z.uuid("Professor inválido.")]),
  ),
  class_id: z.preprocess(
    blankToNull,
    z.union([z.null(), z.uuid("Turma inválida.")]),
  ),
  reservation_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida.")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Informe uma data válida."),
  periods: z
    .array(
      z.coerce
        .number({ message: "Informe a aula." })
        .int("Aula inválida.")
        .min(1, "Aula inválida.")
        .max(20, "Aula inválida."),
    )
    .min(1, "Selecione ao menos uma aula.")
    .max(20, "Selecione no máximo 20 aulas.")
    .refine((values) => new Set(values).size === values.length, {
      message: "Uma aula foi selecionada mais de uma vez.",
    }),
  notes: z.preprocess(
    blankToNull,
    z.union([
      z.null(),
      z
        .string()
        .trim()
        .max(400, "As observações devem ter no máximo 400 caracteres."),
    ]),
  ),
});

export const cancelReservationSchema = z.object({
  id: z.uuid("Reserva inválida."),
});

export type ReservationInput = z.infer<typeof reservationSchema>;
