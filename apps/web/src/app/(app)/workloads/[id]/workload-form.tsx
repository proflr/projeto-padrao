"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CircleAlert, LoaderCircle, Save } from "lucide-react";

import { updateWorkloadAction } from "@/app/(app)/workloads/actions";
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
import type { TeacherWorkload } from "@/lib/data/workloads";
import { cn } from "@/lib/utils";

export function WorkloadForm({
  teacher,
  weeklyCapacity,
}: {
  teacher: TeacherWorkload;
  weeklyCapacity: number;
}) {
  const [state, formAction, pending] = useActionState(
    updateWorkloadAction,
    null as ActionResult | null,
  );

  const [teaching, setTeaching] = useState(teacher.weekly_teaching_periods);
  const [planning, setPlanning] = useState(teacher.weekly_planning_periods);

  const allocated = teacher.assigned_periods;
  const total = teaching + planning;
  const balance = teaching - allocated;
  const belowAllocated = teaching < allocated;
  const overCapacity = total > weeklyCapacity;
  const noLoad = teaching === 0 && allocated === 0;
  const percentage =
    teaching > 0 ? Math.min(100, Math.round((allocated / teaching) * 100)) : 0;

  const fieldError = (field: string) =>
    state && !state.ok ? state.fieldErrors?.[field]?.[0] : undefined;

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="id" value={teacher.id} />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">Carga horária salva e registrada na auditoria.</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Carga semanal registrada</CardTitle>
          <CardDescription>
            Sempre em períodos de 50 minutos. Regência e planejamento são
            contabilizados separadamente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Períodos de regência"
              htmlFor="weekly_teaching_periods"
              hint={`Já atribuídos em turmas: ${allocated}.`}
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
                  setTeaching(
                    Math.min(60, Math.max(0, Number(event.target.value || 0))),
                  )
                }
                aria-invalid={Boolean(fieldError("weekly_teaching_periods"))}
              />
            </Field>

            <Field
              label="Períodos de planejamento"
              htmlFor="weekly_planning_periods"
              hint="Não aparece na grade da turma."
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
                  setPlanning(
                    Math.min(60, Math.max(0, Number(event.target.value || 0))),
                  )
                }
                aria-invalid={Boolean(fieldError("weekly_planning_periods"))}
              />
            </Field>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-700">
                Atribuído em turmas: {allocated} de {teaching} períodos
              </span>
              <span
                className={cn(
                  "tabular-nums font-medium",
                  belowAllocated
                    ? "text-rose-700"
                    : balance === 0
                      ? "text-emerald-700"
                      : "text-slate-500",
                )}
              >
                {belowAllocated
                  ? `Faltam ${allocated - teaching} para o atribuído`
                  : noLoad
                    ? "Sem carga registrada"
                    : balance === 0
                      ? "Regência totalmente atribuída"
                      : `${balance} período(s) livre(s)`}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  belowAllocated
                    ? "bg-rose-500"
                    : noLoad
                      ? "bg-slate-400"
                      : balance === 0
                        ? "bg-emerald-500"
                        : "bg-brand-500",
                )}
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Total semanal: <strong className="text-slate-700">{total}</strong>{" "}
              período(s)
            </span>
            <span>
              Capacidade da escola:{" "}
              <strong className="text-slate-700">{weeklyCapacity}</strong>
            </span>
          </div>

          {belowAllocated ? (
            <Alert tone="danger" title="Regência abaixo do atribuído">
              <span className="flex items-start gap-1.5">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Este professor já tem {allocated} período(s) em turmas. Reduza a
                carga apenas depois de ajustar as turmas responsáveis.
              </span>
            </Alert>
          ) : null}

          {overCapacity ? (
            <Alert tone="warning" title="Acima da capacidade semanal da escola">
              Regência e planejamento somam {total} períodos, mas a semana da
              escola comporta {weeklyCapacity}. Confira antes de salvar.
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || belowAllocated}>
          {pending ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {pending ? "Salvando..." : "Salvar carga horária"}
        </Button>
        <Link
          href={`/teachers/${teacher.id}`}
          className="text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Abrir cadastro docente
        </Link>
      </div>
    </form>
  );
}
