"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BookOpen, KeyRound, LoaderCircle, Save, Users } from "lucide-react";

import {
  createTeacherAction,
  updateTeacherAction,
} from "@/app/(app)/teachers/actions";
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
import type { TeacherWithDisciplines } from "@/lib/data/teachers";
import { disciplineColor } from "@/lib/discipline-colors";
import type { DisciplineRow, ProfileRow } from "@/lib/types/database";
import { cn } from "@/lib/utils";

function DisciplineToggle({
  discipline,
  checked,
  onChange,
}: {
  discipline: DisciplineRow;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const color = disciplineColor(discipline.color_key);

  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 transition",
        checked
          ? "border-brand-300 bg-brand-50/60 ring-1 ring-brand-200"
          : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <input
        type="checkbox"
        name="discipline_ids"
        value={discipline.id}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "h-2.5 w-2.5 shrink-0 rounded-full",
          color.dot,
          !checked && "opacity-60",
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-800">
          {discipline.name}
        </span>
        <span className="block text-[11px] text-slate-500">
          {discipline.short_name}
          {discipline.status === "inactive" ? " · inativa" : ""}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold text-white transition",
          checked ? "border-brand-600 bg-brand-600" : "border-slate-300 bg-white",
        )}
      >
        {checked ? "✓" : ""}
      </span>
    </label>
  );
}

export function TeacherForm({
  teacher,
  disciplines,
  profiles,
  weeklyCapacity,
}: {
  teacher?: TeacherWithDisciplines;
  disciplines: DisciplineRow[];
  profiles: ProfileRow[];
  weeklyCapacity: number;
}) {
  const isEdit = Boolean(teacher);
  const [state, formAction, pending] = useActionState(
    isEdit ? updateTeacherAction : createTeacherAction,
    null as ActionResult | null,
  );

  const [teaching, setTeaching] = useState(
    teacher?.weekly_teaching_periods ?? 0,
  );
  const [planning, setPlanning] = useState(
    teacher?.weekly_planning_periods ?? 0,
  );
  const [selected, setSelected] = useState<string[]>(
    teacher?.disciplines.map((discipline) => discipline.id) ?? [],
  );

  const toggleDiscipline = (id: string, checked: boolean) => {
    setSelected((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id),
    );
  };

  const totalPeriods = teaching + planning;
  const overCapacity = totalPeriods > weeklyCapacity;

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  return (
    <form action={formAction} className="space-y-5">
      {isEdit ? <input type="hidden" name="id" value={teacher?.id} /> : null}

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">Alterações salvas e registradas na auditoria.</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>
            Dados funcionais do professor. A matrícula e o e-mail são únicos no
            cadastro.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Nome completo"
            htmlFor="full_name"
            className="sm:col-span-2"
            error={fieldError("full_name")}
          >
            <Input
              id="full_name"
              name="full_name"
              defaultValue={teacher?.full_name}
              placeholder="Maria Aparecida de Souza"
              required
              aria-invalid={Boolean(fieldError("full_name"))}
            />
          </Field>

          <Field
            label="Matrícula funcional"
            htmlFor="functional_id"
            hint="Opcional. Usada em relatórios e exportações."
            error={fieldError("functional_id")}
          >
            <Input
              id="functional_id"
              name="functional_id"
              defaultValue={teacher?.functional_id ?? ""}
              placeholder="00012345"
              maxLength={30}
              aria-invalid={Boolean(fieldError("functional_id"))}
            />
          </Field>

          <Field
            label="Telefone"
            htmlFor="phone"
            hint="Opcional."
            error={fieldError("phone")}
          >
            <Input
              id="phone"
              name="phone"
              defaultValue={teacher?.phone ?? ""}
              placeholder="(88) 99999-0000"
              maxLength={20}
              aria-invalid={Boolean(fieldError("phone"))}
            />
          </Field>

          <Field
            label="E-mail"
            htmlFor="email"
            className="sm:col-span-2"
            hint="Informativo. O acesso ao portal é feito pela conta vinculada."
            error={fieldError("email")}
          >
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={teacher?.email ?? ""}
              placeholder="professor@escola.com"
              aria-invalid={Boolean(fieldError("email"))}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Carga semanal</CardTitle>
          <CardDescription>
            Tudo é contado em períodos de aula (hora-aula). Nenhuma conversão de
            horas em períodos é feita automaticamente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Horas contratuais"
              htmlFor="contract_hours"
              hint="Informação contratual, não usada no cálculo."
              error={fieldError("contract_hours")}
            >
              <Input
                id="contract_hours"
                name="contract_hours"
                type="number"
                min={0}
                max={60}
                step="0.5"
                defaultValue={teacher?.contract_hours ?? ""}
                placeholder="40"
                aria-invalid={Boolean(fieldError("contract_hours"))}
              />
            </Field>

            <Field
              label="Períodos de regência"
              htmlFor="weekly_teaching_periods"
              hint="Aulas semanais em turmas."
              error={fieldError("weekly_teaching_periods")}
            >
              <Input
                id="weekly_teaching_periods"
                name="weekly_teaching_periods"
                type="number"
                min={0}
                max={60}
                step={1}
                value={teaching}
                onChange={(event) =>
                  setTeaching(Number(event.target.value || 0))
                }
                aria-invalid={Boolean(fieldError("weekly_teaching_periods"))}
              />
            </Field>

            <Field
              label="Períodos de planejamento"
              htmlFor="weekly_planning_periods"
              hint="Planejamento e reuniões."
              error={fieldError("weekly_planning_periods")}
            >
              <Input
                id="weekly_planning_periods"
                name="weekly_planning_periods"
                type="number"
                min={0}
                max={60}
                step={1}
                value={planning}
                onChange={(event) =>
                  setPlanning(Number(event.target.value || 0))
                }
                aria-invalid={Boolean(fieldError("weekly_planning_periods"))}
              />
            </Field>
          </div>

          <div
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-3 py-2.5 text-xs",
              overCapacity
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-slate-50 text-slate-600",
            )}
          >
            <span className="font-medium">
              Total: {totalPeriods} período{totalPeriods === 1 ? "" : "s"} / semana
            </span>
            <span>
              Regência {teaching} · Planejamento {planning}
            </span>
            <span className="text-slate-400">
              Capacidade semanal da escola: {weeklyCapacity} períodos
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Habilitações</CardTitle>
          <CardDescription>
            Disciplinas que este professor pode lecionar. O motor de montagem só
            atribui aulas das disciplinas marcadas aqui.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {fieldError("discipline_ids") ? (
            <Alert tone="danger">{fieldError("discipline_ids")}</Alert>
          ) : null}

          {disciplines.length > 0 ? (
            <>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {disciplines.map((discipline) => (
                  <DisciplineToggle
                    key={discipline.id}
                    discipline={discipline}
                    checked={selected.includes(discipline.id)}
                    onChange={(checked) =>
                      toggleDiscipline(discipline.id, checked)
                    }
                  />
                ))}
              </div>
              <p className="text-xs text-slate-500">
                {selected.length} disciplina
                {selected.length === 1 ? "" : "s"} selecionada
                {selected.length === 1 ? "" : "s"}.
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center">
              <BookOpen className="h-6 w-6 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma disciplina cadastrada
              </p>
              <p className="text-xs text-slate-500">
                Cadastre as disciplinas antes de definir as habilitações.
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
          <CardTitle>Portal do professor</CardTitle>
          <CardDescription>
            Vincule uma conta de acesso para o professor consultar horários e
            informar disponibilidade.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Conta de acesso"
            htmlFor="profile_id"
            hint="Somente contas com o perfil Professor e ainda sem vínculo."
            error={fieldError("profile_id")}
          >
            <Select
              id="profile_id"
              name="profile_id"
              defaultValue={teacher?.profile_id ?? ""}
              aria-invalid={Boolean(fieldError("profile_id"))}
            >
              <option value="">Sem acesso ao portal</option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.full_name} · {profile.email}
                </option>
              ))}
            </Select>
          </Field>

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 sm:mt-6">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
            <p>
              As contas são criadas em <strong>Usuários e permissões</strong>. Sem
              vínculo, o professor continua no cadastro, mas não acessa o portal.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Observações</CardTitle>
          <CardDescription>
            Restrições, preferências e combinados com a coordenação.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <textarea
            id="notes"
            name="notes"
            defaultValue={teacher?.notes ?? ""}
            rows={3}
            maxLength={600}
            placeholder="Ex.: não pode assumir aulas no turno da noite."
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
              : "Cadastrar professor"}
        </Button>
        <Link
          href="/teachers"
          className="text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Voltar para a lista
        </Link>
        {!isEdit ? (
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-slate-400 sm:flex">
            <Users className="h-3.5 w-3.5" aria-hidden />
            O cadastro pode ser editado depois
          </span>
        ) : null}
      </div>
    </form>
  );
}
