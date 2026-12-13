"use client";

import { useActionState, useState } from "react";
import { CalendarPlus, LoaderCircle } from "lucide-react";

import { createReservationAction } from "@/app/(app)/reservations/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

export function ReservationForm({
  environments,
  teachers,
  classes,
  defaultEnvironmentId,
  defaultDate,
  periodsPerDay,
  isStaff,
  ownTeacherName,
}: {
  environments: { id: string; name: string }[];
  teachers: { id: string; full_name: string }[];
  classes: { id: string; name: string }[];
  defaultEnvironmentId?: string;
  defaultDate: string;
  periodsPerDay: number;
  isStaff: boolean;
  ownTeacherName?: string;
}) {
  const [state, formAction, pending] = useActionState(
    createReservationAction,
    null as ActionResult | null,
  );
  const [periods, setPeriods] = useState<Set<number>>(() => new Set([1]));

  const allPeriods = Array.from(
    { length: periodsPerDay },
    (_, index) => index + 1,
  );

  const togglePeriod = (period: number) => {
    setPeriods((current) => {
      const next = new Set(current);
      if (next.has(period)) {
        next.delete(period);
      } else {
        next.add(period);
      }
      return next;
    });
  };

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nova reserva</CardTitle>
        <CardDescription>
          Escolha um dia letivo (segunda a sexta) e uma aula. O ambiente fica
          reservado para você naquele horário.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
        {state?.ok ? (
          <Alert tone="success">
            Reserva registrada. Ela aparece na grade da semana.
          </Alert>
        ) : null}

        <form action={formAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Ambiente"
              htmlFor="environment_id"
              error={fieldError("environment_id")}
            >
              <Select
                id="environment_id"
                name="environment_id"
                defaultValue={defaultEnvironmentId ?? environments[0]?.id ?? ""}
                required
              >
                {environments.map((environment) => (
                  <option key={environment.id} value={environment.id}>
                    {environment.name}
                  </option>
                ))}
              </Select>
            </Field>

            {isStaff ? (
              <Field
                label="Professor"
                htmlFor="teacher_id"
                error={fieldError("teacher_id")}
              >
                <Select id="teacher_id" name="teacher_id" required>
                  <option value="">Selecione…</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Field
                label="Professor"
                htmlFor="own_teacher"
                hint="A reserva é sempre em seu nome."
              >
                <Input
                  id="own_teacher"
                  value={ownTeacherName ?? ""}
                  readOnly
                  disabled
                />
              </Field>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Data"
              htmlFor="reservation_date"
              hint="Somente dias letivos."
              error={fieldError("reservation_date")}
            >
              <Input
                id="reservation_date"
                name="reservation_date"
                type="date"
                min={defaultDate}
                defaultValue={defaultDate}
                required
              />
            </Field>

            <Field
              label="Turma (opcional)"
              htmlFor="class_id"
              error={fieldError("class_id")}
            >
              <Select id="class_id" name="class_id" defaultValue="">
                <option value="">Sem turma</option>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <fieldset className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm font-medium text-slate-700">
                Aulas
              </legend>
              <div className="flex gap-2 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setPeriods(new Set(allPeriods))}
                  className="text-brand-700 hover:text-brand-800"
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setPeriods(new Set())}
                  className="text-slate-400 hover:text-slate-600"
                >
                  Limpar
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Marque uma ou mais aulas. A reserva vale só para as aulas
              selecionadas.
            </p>
            <input
              type="hidden"
              name="periods"
              value={JSON.stringify([...periods].sort((a, b) => a - b))}
            />
            <div className="flex flex-wrap gap-1.5">
              {allPeriods.map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => togglePeriod(period)}
                  aria-pressed={periods.has(period)}
                  className={cn(
                    "h-8 min-w-10 rounded-lg border px-2.5 text-xs font-medium transition",
                    periods.has(period)
                      ? "border-brand-200 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                  )}
                >
                  {period}ª
                </button>
              ))}
            </div>
            {fieldError("periods") ? (
              <p className="text-xs font-medium text-rose-600">
                {fieldError("periods")}
              </p>
            ) : null}
          </fieldset>

          <Field
            label="Observações"
            htmlFor="notes"
            hint="Opcional. Ex.: reprodução de vídeo para o 1º Ano."
            error={fieldError("notes")}
          >
            <textarea
              id="notes"
              name="notes"
              rows={2}
              maxLength={400}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <CalendarPlus className="h-4 w-4" aria-hidden />
              )}
              Reservar ambiente
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
