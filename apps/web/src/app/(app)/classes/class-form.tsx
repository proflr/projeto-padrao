"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  LoaderCircle,
  Save,
  Users,
} from "lucide-react";

import {
  createClassAction,
  updateClassAction,
} from "@/app/(app)/classes/actions";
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
import type { ClassWithDisciplines } from "@/lib/data/classes";
import {
  CLASS_SHIFTS,
  CLASS_SHIFT_LABELS,
} from "@/lib/class-shifts";
import type { TeacherOption } from "@/lib/class-teacher-options";
import { disciplineColor } from "@/lib/discipline-colors";
import type { ClassShift, DisciplineRow } from "@/lib/types/database";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export type { TeacherOption } from "@/lib/class-teacher-options";

type Row = {
  disciplineId: string;
  periods: number;
  teacherId: string;
};

const SHIFT_HINTS: Record<ClassShift, string> = {
  morning: "Aulas no período da manhã.",
  afternoon: "Aulas no período da tarde.",
  evening: "Aulas no período da noite.",
  full_time: "Jornada integral, com períodos manhã e tarde.",
};

export function ClassForm({
  schoolClass,
  disciplines,
  teachersByDiscipline,
  defaultDays,
  defaultPeriods,
  schoolWeekdays,
}: {
  schoolClass?: ClassWithDisciplines;
  disciplines: DisciplineRow[];
  teachersByDiscipline: Record<string, TeacherOption[]>;
  defaultDays: number;
  defaultPeriods: number;
  schoolWeekdays: number[];
}) {
  const isEdit = Boolean(schoolClass);
  const [state, formAction, pending] = useActionState(
    isEdit ? updateClassAction : createClassAction,
    null as ActionResult | null,
  );

  const [days, setDays] = useState(
    schoolClass?.days_per_week ?? defaultDays,
  );
  const [periods, setPeriods] = useState(
    schoolClass?.periods_per_day ?? defaultPeriods,
  );
  const [shift, setShift] = useState<ClassShift>(
    schoolClass?.shift ?? "morning",
  );
  const [rows, setRows] = useState<Row[]>(() =>
    disciplines.map((discipline) => {
      const current = schoolClass?.disciplines.find(
        (item) => item.discipline.id === discipline.id,
      );

      return {
        disciplineId: discipline.id,
        periods: current?.weekly_periods ?? 0,
        teacherId: current?.teacher?.id ?? "",
      };
    }),
  );

  const capacity = days * periods;
  const total = rows.reduce((sum, row) => sum + row.periods, 0);
  const remaining = capacity - total;
  const balanced = total === capacity;

  const updateRow = (disciplineId: string, patch: Partial<Row>) => {
    setRows((current) =>
      current.map((row) =>
        row.disciplineId === disciplineId ? { ...row, ...patch } : row,
      ),
    );
  };

  const serialized = JSON.stringify(
    rows
      .filter((row) => row.periods > 0)
      .map((row) => ({
        discipline_id: row.disciplineId,
        weekly_periods: row.periods,
        teacher_id: row.teacherId || null,
      })),
  );

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  const weekdayHint =
    schoolWeekdays.length > 0
      ? schoolWeekdays
          .map((day) => WEEKDAY_SHORT_LABELS[day] ?? String(day))
          .join(", ")
      : "não configurados";

  return (
    <form action={formAction} className="space-y-5">
      {isEdit ? <input type="hidden" name="id" value={schoolClass?.id} /> : null}
      <input type="hidden" name="disciplines" value={serialized} />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">Alterações salvas e registradas na auditoria.</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>
            Nome, ano/série e turno. O nome da turma é único na escola.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Nome da turma"
            htmlFor="name"
            error={fieldError("name")}
          >
            <Input
              id="name"
              name="name"
              defaultValue={schoolClass?.name}
              placeholder="1º Ano A"
              required
              aria-invalid={Boolean(fieldError("name"))}
            />
          </Field>

          <Field
            label="Ano ou série"
            htmlFor="grade_level"
            error={fieldError("grade_level")}
          >
            <Input
              id="grade_level"
              name="grade_level"
              defaultValue={schoolClass?.grade_level}
              placeholder="1º ano do ensino médio"
              required
              aria-invalid={Boolean(fieldError("grade_level"))}
            />
          </Field>

          <Field
            label="Turno"
            htmlFor="shift"
            hint={SHIFT_HINTS[shift]}
            error={fieldError("shift")}
          >
            <Select
              id="shift"
              name="shift"
              value={shift}
              onChange={(event) => setShift(event.target.value as ClassShift)}
              aria-invalid={Boolean(fieldError("shift"))}
            >
              {CLASS_SHIFTS.map((shift) => (
                <option key={shift} value={shift}>
                  {CLASS_SHIFT_LABELS[shift]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Quantidade de alunos"
            htmlFor="student_count"
            hint="Opcional."
            error={fieldError("student_count")}
          >
            <Input
              id="student_count"
              name="student_count"
              type="number"
              min={0}
              max={999}
              defaultValue={schoolClass?.student_count ?? ""}
              placeholder="35"
              aria-invalid={Boolean(fieldError("student_count"))}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configuração semanal</CardTitle>
          <CardDescription>
            A capacidade da turma é dias letivos × períodos diários. A grade
            abaixo precisa fechar exatamente esse total.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Dias letivos por semana"
              htmlFor="days_per_week"
              error={fieldError("days_per_week")}
            >
              <Input
                id="days_per_week"
                name="days_per_week"
                type="number"
                min={1}
                max={7}
                step={1}
                value={days}
                onChange={(event) =>
                  setDays(Math.max(1, Number(event.target.value || 1)))
                }
                aria-invalid={Boolean(fieldError("days_per_week"))}
              />
            </Field>

            <Field
              label="Períodos por dia"
              htmlFor="periods_per_day"
              error={fieldError("periods_per_day")}
            >
              <Input
                id="periods_per_day"
                name="periods_per_day"
                type="number"
                min={1}
                max={12}
                step={1}
                value={periods}
                onChange={(event) =>
                  setPeriods(Math.max(1, Number(event.target.value || 1)))
                }
                aria-invalid={Boolean(fieldError("periods_per_day"))}
              />
            </Field>

            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 sm:mt-6">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
              <div>
                <p className="font-medium text-slate-800">
                  Capacidade: {capacity} períodos
                </p>
                <p className="text-[11px] text-slate-500">
                  Dias da escola: {weekdayHint}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Grade semanal</CardTitle>
          <CardDescription>
            Distribua os períodos de cada disciplina e indique o professor
            responsável. Professores só aparecem nas disciplinas habilitadas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {fieldError("disciplines") ? (
            <Alert tone="danger">{fieldError("disciplines")}</Alert>
          ) : null}

          {disciplines.length > 0 ? (
            <>
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs",
                  balanced
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : total > capacity
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-amber-50 text-amber-800",
                )}
              >
                <span className="font-medium">
                  Distribuído: {total} de {capacity} períodos
                </span>
                <span>
                  {balanced
                    ? "Grade completa"
                    : remaining > 0
                      ? `Faltam ${remaining} período(s)`
                      : `Excedem ${Math.abs(remaining)} período(s)`}
                </span>
              </div>

              <div className="hidden gap-3 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 sm:grid sm:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)]">
                <span>Disciplina</span>
                <span className="text-center">Períodos</span>
                <span>Professor responsável</span>
              </div>

              <div className="space-y-2">
                {disciplines.map((discipline) => {
                  const row = rows.find(
                    (item) => item.disciplineId === discipline.id,
                  );
                  if (!row) return null;

                  const color = disciplineColor(discipline.color_key);
                  const options = teachersByDiscipline[discipline.id] ?? [];

                  return (
                    <div
                      key={discipline.id}
                      className="grid items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className={cn(
                            "h-2.5 w-2.5 shrink-0 rounded-full",
                            color.dot,
                            row.periods === 0 && "opacity-40",
                          )}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {discipline.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {discipline.short_name}
                            {discipline.default_weekly_periods
                              ? ` · referência ${discipline.default_weekly_periods}`
                              : ""}
                            {discipline.status === "inactive" ? " · inativa" : ""}
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="sr-only" htmlFor={`periods-${discipline.id}`}>
                          Períodos de {discipline.name}
                        </label>
                        <Input
                          id={`periods-${discipline.id}`}
                          type="number"
                          min={0}
                          max={capacity}
                          step={1}
                          value={row.periods}
                          onChange={(event) =>
                            updateRow(discipline.id, {
                              periods: Math.min(
                                capacity,
                                Math.max(0, Number(event.target.value || 0)),
                              ),
                            })
                          }
                          className="text-center"
                        />
                      </div>

                      <div>
                        <label className="sr-only" htmlFor={`teacher-${discipline.id}`}>
                          Professor de {discipline.name}
                        </label>
                        <Select
                          id={`teacher-${discipline.id}`}
                          value={row.teacherId}
                          onChange={(event) =>
                            updateRow(discipline.id, {
                              teacherId: event.target.value,
                            })
                          }
                          disabled={options.length === 0}
                        >
                          <option value="">
                            {options.length === 0
                              ? "Sem professor habilitado"
                              : "Sem professor definido"}
                          </option>
                          {options.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                              {option.inactive ? " (inativo)" : ""}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                Professores sem habilitação na disciplina não aparecem na lista.
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center">
              <BookOpen className="h-6 w-6 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma disciplina cadastrada
              </p>
              <p className="text-xs text-slate-500">
                Cadastre as disciplinas antes de montar a grade da turma.
              </p>
              <Link
                href="/disciplines/new"
                className="text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                Cadastrar disciplina
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Observações</CardTitle>
          <CardDescription>
            Restrições ou combinados específicos desta turma.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <textarea
            id="notes"
            name="notes"
            defaultValue={schoolClass?.notes ?? ""}
            rows={3}
            maxLength={600}
            placeholder="Ex.: turma do turno integral, sem aulas no último período da sexta."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 aria-invalid:border-rose-400"
            aria-invalid={Boolean(fieldError("notes"))}
          />
          {fieldError("notes") ? (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldError("notes")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {pending
            ? "Salvando..."
            : isEdit
              ? "Salvar alterações"
              : "Cadastrar turma"}
        </Button>
        <Link
          href="/classes"
          className="text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Voltar para a lista
        </Link>
        {!balanced && disciplines.length > 0 ? (
          <span className="ml-auto hidden text-xs text-slate-400 sm:block">
            A grade precisa fechar {capacity} períodos para salvar.
          </span>
        ) : null}
      </div>
    </form>
  );
}
