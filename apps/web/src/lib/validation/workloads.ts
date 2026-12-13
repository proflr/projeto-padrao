import { z } from "zod";

const requiredPeriods = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined ? undefined : value,
  z.coerce
    .number({ message: "Informe a quantidade de períodos." })
    .int("Os períodos devem ser um número inteiro.")
    .min(0, "Os períodos não podem ser negativos.")
    .max(60, "O máximo é de 60 períodos semanais."),
);

export const workloadSchema = z.object({
  id: z.uuid("Professor inválido."),
  weekly_teaching_periods: requiredPeriods,
  weekly_planning_periods: requiredPeriods,
});

export type WorkloadInput = z.infer<typeof workloadSchema>;
