"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { DoorOpen, LoaderCircle, Save } from "lucide-react";

import {
  createEnvironmentAction,
  updateEnvironmentAction,
} from "@/app/(app)/environments/actions";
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
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import type { EnvironmentWithLinks } from "@/lib/data/environments";
import type {
  ClassRow,
  DisciplineRow,
  TeacherRow,
} from "@/lib/types/database";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

function ToggleList({
  legend,
  hint,
  empty,
  items,
  selected,
  onChange,
}: {
  legend: string;
  hint: string;
  empty: string;
  items: { id: string; label: string; inactive?: boolean }[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onChange(next);
  };

  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{legend}</legend>
      <p className="text-xs text-slate-500">{hint}</p>
      {items.length > 0 ? (
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
          {items.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm text-slate-700 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={() => toggle(item.id)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className={cn(item.inactive && "text-slate-400")}>
                {item.label}
                {item.inactive ? " (inativo)" : ""}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-xs text-slate-400">
          {empty}
        </p>
      )}
    </fieldset>
  );
}

export function EnvironmentForm({
  environment,
  disciplines,
  teachers,
  classes,
  weekdays,
  periodsPerDay,
}: {
  environment?: EnvironmentWithLinks;
  disciplines: DisciplineRow[];
  teachers: TeacherRow[];
  classes: ClassRow[];
  weekdays: number[];
  periodsPerDay: number;
}) {
  const isEdit = Boolean(environment);
  const [state, formAction, pending] = useActionState(
    isEdit ? updateEnvironmentAction : createEnvironmentAction,
    null as ActionResult | null,
  );

  const [disciplineIds, setDisciplineIds] = useState(
    () => new Set(environment?.discipline_ids ?? []),
  );
  const [teacherIds, setTeacherIds] = useState(
    () => new Set(environment?.teacher_ids ?? []),
  );
  const [classIds, setClassIds] = useState(
    () => new Set(environment?.class_ids ?? []),
  );
  const [blocks, setBlocks] = useState(
    () =>
      new Set(
        (environment?.blocks ?? []).map(
          (block) => `${block.weekday}-${block.period}`,
        ),
      ),
  );

  const toggleBlock = (weekday: number, period: number) => {
    const key = `${weekday}-${period}`;
    setBlocks((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const serializedBlocks = [...blocks]
    .map((key) => {
      const [weekday, period] = key.split("-").map(Number);
      return { weekday, period };
    })
    .sort((a, b) => a.weekday - b.weekday || a.period - b.period);

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  const weeklySlots = weekdays.length * periodsPerDay;
  const blocked = blocks.size;

  return (
    <form action={formAction} className="space-y-5">
      {environment ? (
        <input type="hidden" name="id" value={environment.id} />
      ) : null}
      <input
        type="hidden"
        name="discipline_ids"
        value={JSON.stringify([...disciplineIds])}
      />
      <input
        type="hidden"
        name="teacher_ids"
        value={JSON.stringify([...teacherIds])}
      />
      <input
        type="hidden"
        name="class_ids"
        value={JSON.stringify([...classIds])}
      />
      <input
        type="hidden"
        name="blocks"
        value={JSON.stringify(serializedBlocks)}
      />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">Ambiente salvo e registrado na auditoria.</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>
            Nome único, capacidade física e restrições de uso do espaço.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Field
              label="Nome do ambiente"
              htmlFor="name"
              error={fieldError("name")}
            >
              <Input
                id="name"
                name="name"
                defaultValue={environment?.name ?? ""}
                placeholder="Laboratório de Informática"
                maxLength={80}
                required
              />
            </Field>
            <Field
              label="Capacidade"
              htmlFor="capacity"
              hint="Pessoas, opcional."
              error={fieldError("capacity")}
            >
              <Input
                id="capacity"
                name="capacity"
                type="number"
                min={0}
                max={999}
                defaultValue={environment?.capacity ?? ""}
                placeholder="40"
              />
            </Field>
          </div>

          <Field
            label="Descrição"
            htmlFor="description"
            hint="Opcional. Para que o espaço é usado."
            error={fieldError("description")}
          >
            <textarea
              id="description"
              name="description"
              rows={2}
              maxLength={600}
              defaultValue={environment?.description ?? ""}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              placeholder="Laboratório com 40 computadores."
            />
          </Field>

          <Field
            label="Restrições de utilização"
            htmlFor="restrictions"
            hint="Opcional. Regras que a coordenação precisa respeitar."
            error={fieldError("restrictions")}
          >
            <textarea
              id="restrictions"
              name="restrictions"
              rows={2}
              maxLength={600}
              defaultValue={environment?.restrictions ?? ""}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              placeholder="Não usar após as 18h; requer técnico presente."
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Elegibilidade e autorizações</CardTitle>
          <CardDescription>
            O motor só aloca uma atividade no ambiente se a disciplina for
            elegível e o professor e a turma estiverem autorizados. Listas
            vazias significam nenhuma autorização.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-3">
          <ToggleList
            legend="Disciplinas elegíveis"
            hint="Disciplinas que podem usar o espaço."
            empty="Cadastre disciplinas primeiro."
            items={disciplines.map((discipline) => ({
              id: discipline.id,
              label: `${discipline.name} (${discipline.short_name})`,
              inactive: discipline.status !== "active",
            }))}
            selected={disciplineIds}
            onChange={setDisciplineIds}
          />
          <ToggleList
            legend="Professores autorizados"
            hint="Docentes que podem levar turmas aqui."
            empty="Cadastre professores primeiro."
            items={teachers.map((teacher) => ({
              id: teacher.id,
              label: teacher.full_name,
              inactive: teacher.status !== "active",
            }))}
            selected={teacherIds}
            onChange={setTeacherIds}
          />
          <ToggleList
            legend="Turmas autorizadas"
            hint="Turmas que podem usar o espaço."
            empty="Cadastre turmas primeiro."
            items={classes.map((schoolClass) => ({
              id: schoolClass.id,
              label: schoolClass.name,
              inactive: schoolClass.status !== "active",
            }))}
            selected={classIds}
            onChange={setClassIds}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Bloqueios na semana</CardTitle>
            <CardDescription>
              Clique em um período para marcá-lo como indisponível. A
              disponibilidade do ambiente é a semana letiva menos os bloqueios.
            </CardDescription>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {weeklySlots - blocked} de {weeklySlots} livres
          </span>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-1 text-center text-xs">
              <thead>
                <tr>
                  <th className="w-16 px-2 py-1 text-left font-medium text-slate-400">
                    Período
                  </th>
                  {weekdays.map((weekday) => (
                    <th
                      key={weekday}
                      className="px-2 py-1 font-medium text-slate-500"
                    >
                      {WEEKDAY_SHORT_LABELS[weekday]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from(
                  { length: periodsPerDay },
                  (_, index) => index + 1,
                ).map((period) => (
                  <tr key={period}>
                    <th className="px-2 text-left font-medium text-slate-400">
                      {period}º
                    </th>
                    {weekdays.map((weekday) => {
                      const blockedNow = blocks.has(`${weekday}-${period}`);

                      return (
                        <td key={weekday}>
                          <button
                            type="button"
                            onClick={() => toggleBlock(weekday, period)}
                            aria-pressed={blockedNow}
                            aria-label={`${WEEKDAY_SHORT_LABELS[weekday]} ${period}º período`}
                            className={cn(
                              "h-8 w-full rounded-md border text-[10px] font-medium transition",
                              blockedNow
                                ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50",
                            )}
                          >
                            {blockedNow ? "Bloqueado" : "Livre"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fieldError("blocks") ? (
            <p className="text-xs font-medium text-rose-600">
              {fieldError("blocks")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-2">
        <Link
          href="/environments"
          className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Cancelar
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {isEdit ? "Salvar ambiente" : "Cadastrar ambiente"}
        </Button>
      </div>

      <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
        <DoorOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Um ambiente nunca pode receber duas atividades no mesmo período. A
        verificação será aplicada pelo motor e pela grade de horários.
      </p>
    </form>
  );
}
