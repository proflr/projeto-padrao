"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ClipboardList, LoaderCircle, Save } from "lucide-react";

import {
  createPlanningCategoryAction,
  updatePlanningCategoryAction,
} from "@/app/(app)/planning/actions";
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
import {
  DISCIPLINE_COLORS,
  DISCIPLINE_COLOR_KEYS,
  isDisciplineColorKey,
} from "@/lib/discipline-colors";
import type { PlanningCategoryRow } from "@/lib/types/database";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

function PeriodChips({
  legend,
  hint,
  values,
  selected,
  onChange,
  label,
}: {
  legend: string;
  hint: string;
  values: number[];
  selected: number[];
  onChange: (next: number[]) => void;
  label: (value: number) => string;
}) {
  const toggle = (value: number) => {
    onChange(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value].sort((a, b) => a - b),
    );
  };

  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{legend}</legend>
      <p className="text-xs text-slate-500">{hint}</p>
      <div className="flex flex-wrap gap-1.5">
        {values.map((value) => {
          const active = selected.includes(value);

          return (
            <button
              key={value}
              type="button"
              onClick={() => toggle(value)}
              aria-pressed={active}
              className={cn(
                "h-8 min-w-10 rounded-lg border px-2.5 text-xs font-medium transition",
                active
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
              )}
            >
              {label(value)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PlanningForm({
  category,
  weekdays,
  periodsPerDay,
}: {
  category?: PlanningCategoryRow;
  weekdays: number[];
  periodsPerDay: number;
}) {
  const isEdit = Boolean(category);
  const [state, formAction, pending] = useActionState(
    isEdit ? updatePlanningCategoryAction : createPlanningCategoryAction,
    null as ActionResult | null,
  );

  const [colorKey, setColorKey] = useState<string>(
    category && isDisciplineColorKey(category.color_key)
      ? category.color_key
      : "slate",
  );
  const [requiresPresence, setRequiresPresence] = useState(
    category?.requires_presence ?? true,
  );
  const [allowedWeekdays, setAllowedWeekdays] = useState<number[]>(
    category?.allowed_weekdays ?? weekdays,
  );
  const [allowedPeriods, setAllowedPeriods] = useState<number[]>(
    category?.allowed_periods ??
      Array.from({ length: periodsPerDay }, (_, index) => index + 1),
  );

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  return (
    <form action={formAction} className="space-y-5">
      {category ? (
        <input type="hidden" name="id" value={category.id} />
      ) : null}
      <input
        type="hidden"
        name="allowed_weekdays"
        value={JSON.stringify(allowedWeekdays)}
      />
      <input
        type="hidden"
        name="allowed_periods"
        value={JSON.stringify(allowedPeriods)}
      />
      <input
        type="hidden"
        name="requires_presence"
        value={requiresPresence ? "1" : "0"}
      />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">Categoria salva e registrada na auditoria.</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>
            A chave é estável e usada pelo motor; o nome aparece na grade
            individual do professor.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Chave"
              htmlFor="key"
              hint="Minúsculas, números e _ (ex.: presencial)."
              error={fieldError("key")}
            >
              <Input
                id="key"
                name="key"
                defaultValue={category?.key ?? ""}
                placeholder="presencial"
                maxLength={40}
                required
              />
            </Field>
            <Field
              label="Nome"
              htmlFor="name"
              error={fieldError("name")}
            >
              <Input
                id="name"
                name="name"
                defaultValue={category?.name ?? ""}
                placeholder="Planejamento presencial"
                maxLength={80}
                required
              />
            </Field>
          </div>

          <Field
            label="Descrição"
            htmlFor="description"
            hint="Opcional."
            error={fieldError("description")}
          >
            <textarea
              id="description"
              name="description"
              rows={2}
              maxLength={600}
              defaultValue={category?.description ?? ""}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              placeholder="Planejamento realizado na escola."
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Cor de identificação" htmlFor="color_key">
              <Select
                id="color_key"
                name="color_key"
                value={colorKey}
                onChange={(event) => setColorKey(event.target.value)}
              >
                {DISCIPLINE_COLOR_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {DISCIPLINE_COLORS[key].label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Períodos de referência"
              htmlFor="default_weekly_periods"
              hint="Opcional, em hora-aula."
              error={fieldError("default_weekly_periods")}
            >
              <Input
                id="default_weekly_periods"
                name="default_weekly_periods"
                type="number"
                min={0}
                max={60}
                defaultValue={category?.default_weekly_periods ?? ""}
                placeholder="0"
              />
            </Field>

            <Field
              label="Ordem de exibição"
              htmlFor="sort_order"
              error={fieldError("sort_order")}
            >
              <Input
                id="sort_order"
                name="sort_order"
                type="number"
                min={0}
                max={999}
                defaultValue={category?.sort_order ?? 0}
              />
            </Field>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={requiresPresence}
              onChange={(event) => setRequiresPresence(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>
              Exige presença na escola
              <span className="block text-xs text-slate-500">
                Desmarque para planejamento que pode ser feito à distância
                (ex.: domiciliar).
              </span>
            </span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Regras de alocação</CardTitle>
          <CardDescription>
            O motor só coloca esta categoria nos dias e períodos permitidos.
            Nenhum planejamento aparece na grade da turma.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <PeriodChips
            legend="Dias permitidos"
            hint="Ao menos um dia."
            values={weekdays}
            selected={allowedWeekdays}
            onChange={setAllowedWeekdays}
            label={(value) => WEEKDAY_SHORT_LABELS[value] ?? String(value)}
          />
          <PeriodChips
            legend="Períodos permitidos"
            hint="Ao menos um período do dia."
            values={Array.from(
              { length: periodsPerDay },
              (_, index) => index + 1,
            )}
            selected={allowedPeriods}
            onChange={setAllowedPeriods}
            label={(value) => `${value}º`}
          />
          {fieldError("allowed_weekdays") ? (
            <p className="text-xs font-medium text-rose-600">
              {fieldError("allowed_weekdays")}
            </p>
          ) : null}
          {fieldError("allowed_periods") ? (
            <p className="text-xs font-medium text-rose-600">
              {fieldError("allowed_periods")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-2">
        <Link
          href="/planning"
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
          {isEdit ? "Salvar categoria" : "Cadastrar categoria"}
        </Button>
      </div>

      <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
        <ClipboardList className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        O total de planejamento de cada professor fica na carga horária dele;
        aqui ficam apenas as categorias e suas regras institucionais.
      </p>
    </form>
  );
}
