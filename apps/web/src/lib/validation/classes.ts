import { z } from "zod";

import { CLASS_SHIFTS } from "@/lib/class-shifts";

const blankToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    blankToNull,
    z.union([z.null(), z.string().trim().max(max, message)]),
  );

const classDisciplineSchema = z.object({
  discipline_id: z.uuid("Disciplina inválida."),
  weekly_periods: z.coerce
    .number({ message: "Informe os períodos da disciplina." })
    .int("Os períodos devem ser um número inteiro.")
    .min(1, "Cada disciplina precisa de ao menos 1 período.")
    .max(60, "O máximo é de 60 períodos por disciplina."),
  teacher_id: z.preprocess(
    blankToNull,
    z.union([z.null(), z.uuid("Professor inválido.")]),
  ),
});

export const classSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Informe o nome da turma.")
      .max(60, "O nome deve ter no máximo 60 caracteres."),
    grade_level: z
      .string()
      .trim()
      .min(1, "Informe o ano ou a série.")
      .max(40, "O ano/série deve ter no máximo 40 caracteres."),
    shift: z.enum(CLASS_SHIFTS, {
      message: "Selecione um turno válido.",
    }),
    student_count: z.preprocess(
      blankToNull,
      z.union([
        z.null(),
        z.coerce
          .number({ message: "Informe a quantidade de alunos." })
          .int("A quantidade de alunos deve ser um número inteiro.")
          .min(0, "A quantidade de alunos não pode ser negativa.")
          .max(999, "O máximo é de 999 alunos."),
      ]),
    ),
    days_per_week: z.coerce
      .number({ message: "Informe os dias letivos da turma." })
      .int("Os dias devem ser um número inteiro.")
      .min(1, "Informe ao menos um dia letivo.")
      .max(7, "O máximo é de 7 dias letivos."),
    periods_per_day: z.coerce
      .number({ message: "Informe os períodos diários." })
      .int("Os períodos devem ser um número inteiro.")
      .min(1, "Informe ao menos um período por dia.")
      .max(12, "O máximo é de 12 períodos por dia."),
    notes: optionalText(600, "As observações devem ter no máximo 600 caracteres."),
    disciplines: z
      .array(classDisciplineSchema)
      .max(30, "Selecione no máximo 30 disciplinas."),
  })
  .superRefine((value, ctx) => {
    const capacity = value.days_per_week * value.periods_per_day;
    const total = value.disciplines.reduce(
      (sum, item) => sum + item.weekly_periods,
      0,
    );

    const seen = new Set<string>();
    for (const item of value.disciplines) {
      if (seen.has(item.discipline_id)) {
        ctx.addIssue({
          code: "custom",
          path: ["disciplines"],
          message: "Uma disciplina foi informada mais de uma vez na grade.",
        });
        break;
      }
      seen.add(item.discipline_id);
    }

    if (total !== capacity) {
      ctx.addIssue({
        code: "custom",
        path: ["disciplines"],
        message: `A grade possui ${total} período(s), mas a capacidade da turma é de ${capacity}. Ajuste a distribuição para fechar exatamente ${capacity}.`,
      });
    }
  });

export const updateClassSchema = classSchema.extend({
  id: z.uuid("Turma inválida."),
});

export const classStatusSchema = z.object({
  id: z.uuid("Turma inválida."),
  status: z.enum(["active", "inactive"], {
    message: "Selecione uma situação válida.",
  }),
});

export type ClassInput = z.infer<typeof classSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type ClassStatusInput = z.infer<typeof classStatusSchema>;
