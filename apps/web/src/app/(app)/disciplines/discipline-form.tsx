"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { LoaderCircle, Save } from "lucide-react";

import {
  createDisciplineAction,
  updateDisciplineAction,
} from "@/app/(app)/disciplines/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import {
  DISCIPLINE_COLORS,
  DISCIPLINE_COLOR_KEYS,
  isDisciplineColorKey,
  type DisciplineColorKey,
} from "@/lib/discipline-colors";
import type { DisciplineRow } from "@/lib/types/database";
import { cn } from "@/lib/utils";

function Toggle({
  name,
  label,
  hint,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5 transition hover:bg-slate-50">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
          checked ? "bg-brand-600" : "bg-slate-200",
        )}
      >
        <span
          className={cn(
            "h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-4" : "translate-x-0",
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </label>
  );
}

export function DisciplineForm({ discipline }: { discipline?: DisciplineRow }) {
  const isEdit = Boolean(discipline);
  const [state, formAction, pending] = useActionState(
    isEdit ? updateDisciplineAction : createDisciplineAction,
    null as ActionResult | null,
  );

  const initialColor: DisciplineColorKey = discipline
    ? isDisciplineColorKey(discipline.color_key)
      ? discipline.color_key
      : "brand"
    : "brand";

  const [color, setColor] = useState<DisciplineColorKey>(initialColor);
  const [allowsConsecutive, setAllowsConsecutive] = useState(
    discipline?.allows_consecutive ?? true,
  );
  const [requiresEnvironment, setRequiresEnvironment] = useState(
    discipline?.requires_environment ?? false,
  );

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  return (
    <form action={formAction} className="space-y-5">
      {isEdit ? <input type="hidden" name="id" value={discipline?.id} /> : null}
      <input type="hidden" name="color_key" value={color} readOnly />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">
          Alterações salvas e registradas na auditoria.
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>
            Nome e sigla aparecem na grade, nos relatórios e nas exportações.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Nome da disciplina"
            htmlFor="name"
            className="sm:col-span-2"
            error={fieldError("name")}
          >
            <Input
              id="name"
              name="name"
              defaultValue={discipline?.name}
              placeholder="Matemática"
              required
              aria-invalid={Boolean(fieldError("name"))}
            />
          </Field>

          <Field
            label="Sigla"
            htmlFor="short_name"
            hint="Até 12 caracteres."
            error={fieldError("short_name")}
          >
            <Input
              id="short_name"
              name="short_name"
              defaultValue={discipline?.short_name}
              placeholder="MAT"
              maxLength={12}
              required
              className="uppercase"
              aria-invalid={Boolean(fieldError("short_name"))}
            />
          </Field>

          <Field
            label="Períodos semanais de referência"
            htmlFor="default_weekly_periods"
            hint="Por turma. O valor efetivo é definido na grade de cada turma."
            error={fieldError("default_weekly_periods")}
          >
            <Input
              id="default_weekly_periods"
              name="default_weekly_periods"
              type="number"
              min={1}
              max={60}
              defaultValue={discipline?.default_weekly_periods ?? ""}
              placeholder="—"
              aria-invalid={Boolean(fieldError("default_weekly_periods"))}
            />
          </Field>

          <Field
            label="Cor de identificação"
            htmlFor="color"
            className="sm:col-span-2"
            hint={DISCIPLINE_COLORS[color].label}
          >
            <div className="flex flex-wrap gap-2" id="color">
              {DISCIPLINE_COLOR_KEYS.map((key) => {
                const selected = color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-pressed={selected}
                    aria-label={DISCIPLINE_COLORS[key].label}
                    title={DISCIPLINE_COLORS[key].label}
                    className={cn(
                      "h-8 w-8 rounded-full ring-offset-2 transition",
                      DISCIPLINE_COLORS[key].swatch,
                      selected
                        ? "ring-2 ring-slate-900"
                        : "ring-1 ring-slate-200 hover:ring-slate-300",
                    )}
                  />
                );
              })}
            </div>
          </Field>

          <Field
            label="Observações pedagógicas"
            htmlFor="pedagogical_notes"
            className="sm:col-span-3"
            hint="Restrições, combinados ou orientações da coordenação."
            error={fieldError("pedagogical_notes")}
          >
            <textarea
              id="pedagogical_notes"
              name="pedagogical_notes"
              defaultValue={discipline?.pedagogical_notes ?? ""}
              rows={3}
              maxLength={600}
              placeholder="Ex.: preferência por aulas geminadas; evitar último período."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 aria-invalid:border-rose-400"
              aria-invalid={Boolean(fieldError("pedagogical_notes"))}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Regras de alocação</CardTitle>
          <CardDescription>
            Usadas pelo motor de montagem na Etapa 5.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Toggle
            name="allows_consecutive"
            label="Permite aulas consecutivas"
            hint="Dois períodos seguidos no mesmo dia."
            checked={allowsConsecutive}
            onChange={setAllowsConsecutive}
          />
          <Toggle
            name="requires_environment"
            label="Exige ambiente específico"
            hint="Laboratórios, biblioteca e outros espaços."
            checked={requiresEnvironment}
            onChange={setRequiresEnvironment}
          />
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
              : "Cadastrar disciplina"}
        </Button>
        <Link
          href="/disciplines"
          className="text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Voltar para a lista
        </Link>
      </div>
    </form>
  );
}
