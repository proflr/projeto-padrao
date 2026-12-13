import { z } from "zod";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    blankToNull,
    z.union([z.null(), z.string().trim().max(max, message)]),
  );

const slotSchema = z.object({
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
  kind: z.enum(["preferred", "unavailable"], {
    message: "Tipo de período inválido.",
  }),
});

export const availabilitySchema = z
  .object({
    teacher_id: z.preprocess(
      blankToNull,
      z.union([z.null(), z.uuid("Professor inválido.")]),
    ),
    notes: optionalText(600, "As observações devem ter no máximo 600 caracteres."),
    submit: z.boolean().default(false),
    slots: z
      .array(slotSchema)
      .max(140, "A semana possui no máximo 140 períodos."),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();

    for (const slot of value.slots) {
      const key = `${slot.weekday}-${slot.period}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["slots"],
          message: "Um período foi informado mais de uma vez.",
        });
        break;
      }
      seen.add(key);
    }
  });

export const reviewAvailabilitySchema = z.object({
  submission_id: z.uuid("Disponibilidade inválida."),
  decision: z.enum(["approved", "rejected", "changes_requested"], {
    message: "Selecione uma decisão válida.",
  }),
  review_notes: optionalText(
    600,
    "A devolutiva deve ter no máximo 600 caracteres.",
  ),
});

export type AvailabilityInput = z.infer<typeof availabilitySchema>;
export type ReviewAvailabilityInput = z.infer<typeof reviewAvailabilitySchema>;
