"use client";

import { useActionState, useState } from "react";
import { LoaderCircle, Save } from "lucide-react";

import { updateSchoolSettingsAction } from "@/app/(app)/settings/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import type { SchoolSettingsRow } from "@/lib/types/database";
import { cn, WEEKDAY_LABELS } from "@/lib/utils";

const TIMEZONES = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Belem",
  "America/Fortaleza",
  "America/Recife",
  "America/Cuiaba",
  "America/Rio_Branco",
] as const;

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

export function SettingsForm({ settings }: { settings: SchoolSettingsRow }) {
  const [state, formAction, pending] = useActionState(
    updateSchoolSettingsAction,
    null as ActionResult | null,
  );

  const [weekdays, setWeekdays] = useState<number[]>(settings.active_weekdays);
  const [periodsPerDay, setPeriodsPerDay] = useState(settings.periods_per_day);
  const [lessonMinutes, setLessonMinutes] = useState(settings.lesson_minutes);

  const weeklyPeriods = weekdays.length * (Number.isFinite(periodsPerDay) ? periodsPerDay : 0);
  const weeklyMinutes = weeklyPeriods * (Number.isFinite(lessonMinutes) ? lessonMinutes : 0);

  function toggleWeekday(day: number) {
    setWeekdays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  }

  return (
    <form action={formAction}>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Identificação</CardTitle>
              <CardDescription>
                Nome exibido no topo da plataforma e nos relatórios.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Nome da escola"
                htmlFor="school_name"
                className="sm:col-span-2"
                error={state && !state.ok ? state.fieldErrors?.school_name?.[0] : undefined}
              >
                <Input
                  id="school_name"
                  name="school_name"
                  defaultValue={settings.school_name}
                  placeholder="Escola Estadual ..."
                  required
                  aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.school_name)}
                />
              </Field>

              <Field
                label="Fuso horário"
                htmlFor="timezone"
                hint="Usado em datas e no histórico."
                error={state && !state.ok ? state.fieldErrors?.timezone?.[0] : undefined}
              >
                <Select
                  id="timezone"
                  name="timezone"
                  defaultValue={settings.timezone}
                >
                  {TIMEZONES.map((timezone) => (
                    <option key={timezone} value={timezone}>
                      {timezone}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Duração de cada período (minutos)"
                htmlFor="lesson_minutes"
                hint="Regra do projeto: hora-aula de 50 minutos."
                error={state && !state.ok ? state.fieldErrors?.lesson_minutes?.[0] : undefined}
              >
                <Input
                  id="lesson_minutes"
                  name="lesson_minutes"
                  type="number"
                  min={20}
                  max={120}
                  step={5}
                  value={lessonMinutes}
                  onChange={(event) => setLessonMinutes(Number(event.target.value))}
                  required
                  aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.lesson_minutes)}
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Semana letiva</CardTitle>
              <CardDescription>
                Selecione os dias e a quantidade de períodos diários. A
                capacidade semanal é calculada automaticamente.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Dias letivos</p>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const selected = weekdays.includes(day);
                    return (
                      <label
                        key={day}
                        className={cn(
                          "cursor-pointer select-none rounded-lg border px-3 py-1.5 text-sm transition",
                          selected
                            ? "border-brand-500 bg-brand-50 font-medium text-brand-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        <input
                          type="checkbox"
                          name="active_weekdays"
                          value={day}
                          checked={selected}
                          onChange={() => toggleWeekday(day)}
                          className="sr-only"
                        />
                        {WEEKDAY_LABELS[day]}
                      </label>
                    );
                  })}
                </div>
                {state && !state.ok && state.fieldErrors?.active_weekdays ? (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    {state.fieldErrors.active_weekdays[0]}
                  </p>
                ) : null}
              </div>

              <Field
                label="Períodos por dia"
                htmlFor="periods_per_day"
                error={state && !state.ok ? state.fieldErrors?.periods_per_day?.[0] : undefined}
              >
                <Input
                  id="periods_per_day"
                  name="periods_per_day"
                  type="number"
                  min={1}
                  max={20}
                  value={periodsPerDay}
                  onChange={(event) => setPeriodsPerDay(Number(event.target.value))}
                  required
                  className="max-w-[160px]"
                  aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.periods_per_day)}
                />
              </Field>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Resumo da semana</CardTitle>
              <CardDescription>
                Contagem em períodos de aula (hora-aula).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Dias letivos</span>
                <span className="font-semibold text-slate-900">{weekdays.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Períodos por dia</span>
                <span className="font-semibold text-slate-900">
                  {Number.isFinite(periodsPerDay) ? periodsPerDay : 0}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-slate-500">Períodos semanais</span>
                <span className="text-lg font-semibold text-brand-700">
                  {weeklyPeriods}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tempo semanal</span>
                <span className="font-medium text-slate-700">
                  {Math.floor(weeklyMinutes / 60)}h{weeklyMinutes % 60 ? ` ${weeklyMinutes % 60}min` : ""}
                </span>
              </div>

              {state ? (
                state.ok ? (
                  <Alert tone="success" className="mt-3">
                    Configurações salvas e registradas na auditoria.
                  </Alert>
                ) : (
                  <Alert tone="danger" className="mt-3">
                    {state.error}
                  </Alert>
                )
              ) : null}
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-4 w-4" aria-hidden />
                )}
                {pending ? "Salvando..." : "Salvar configurações"}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </form>
  );
}
