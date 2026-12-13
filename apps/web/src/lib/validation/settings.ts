import { z } from "zod";

export const schoolSettingsSchema = z
  .object({
    school_name: z
      .string()
      .trim()
      .min(2, "Informe o nome da escola.")
      .max(120, "O nome deve ter no máximo 120 caracteres."),
    timezone: z
      .string()
      .trim()
      .min(3, "Informe o fuso horário.")
      .max(80, "Fuso horário inválido."),
    lesson_minutes: z.coerce
      .number({ message: "Informe a duração em minutos." })
      .int("A duração deve ser um número inteiro.")
      .min(20, "A duração mínima é de 20 minutos.")
      .max(120, "A duração máxima é de 120 minutos."),
    days_per_week: z.coerce
      .number({ message: "Informe os dias letivos por semana." })
      .int("Os dias devem ser um número inteiro.")
      .min(1, "Informe ao menos um dia letivo.")
      .max(7, "O máximo é de 7 dias letivos."),
    periods_per_day: z.coerce
      .number({ message: "Informe os períodos por dia." })
      .int("Os períodos devem ser um número inteiro.")
      .min(1, "Informe ao menos um período por dia.")
      .max(20, "O máximo é de 20 períodos por dia."),
    active_weekdays: z
      .array(z.coerce.number().int().min(1).max(7))
      .min(1, "Selecione ao menos um dia letivo.")
      .max(7, "Selecione no máximo 7 dias."),
  })
  .superRefine((value, ctx) => {
    const uniqueDays = new Set(value.active_weekdays);

    if (uniqueDays.size !== value.active_weekdays.length) {
      ctx.addIssue({
        code: "custom",
        path: ["active_weekdays"],
        message: "Não repita dias letivos.",
      });
    }

    if (uniqueDays.size !== value.days_per_week) {
      ctx.addIssue({
        code: "custom",
        path: ["active_weekdays"],
        message:
          "A quantidade de dias letivos deve ser igual ao número de dias selecionados.",
      });
    }
  });

export type SchoolSettingsInput = z.infer<typeof schoolSettingsSchema>;
