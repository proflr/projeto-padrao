"use client";

import { useActionState, useState } from "react";
import { CalendarCheck, LoaderCircle, Save, Send } from "lucide-react";

import { saveAvailabilityAction } from "@/app/(app)/availability/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import type { ActionResult } from "@/lib/action-result";
import {
  AVAILABILITY_STATUS_BADGE,
  AVAILABILITY_STATUS_LABELS,
} from "@/lib/availability-status";
import type { TeacherAvailability } from "@/lib/data/availability";
import type { AvailabilityKind } from "@/lib/types/database";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

type CellKind = AvailabilityKind | "available";

const NEXT_KIND: Record<CellKind, CellKind> = {
  available: "unavailable",
  unavailable: "preferred",
  preferred: "available",
};

const CELL_LABELS: Record<CellKind, string> = {
  available: "Disponível",
  unavailable: "Indisponível",
  preferred: "Preferencial",
};

function cellClass(kind: CellKind) {
  if (kind === "unavailable") {
    return "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100";
  }

  if (kind === "preferred") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100";
  }

  return "border-slate-200 bg-white text-slate-400 hover:bg-slate-50";
}

export function AvailabilityEditor({
  teacher,
  weekdays,
  periodsPerDay,
}: {
  teacher: TeacherAvailability;
  weekdays: number[];
  periodsPerDay: number;
}) {
  const [state, formAction, pending] = useActionState(
    saveAvailabilityAction,
    null as ActionResult | null,
  );

  const [cells, setCells] = useState<Record<string, AvailabilityKind>>(() => {
    const initial: Record<string, AvailabilityKind> = {};

    for (const slot of teacher.submission?.slots ?? []) {
      initial[`${slot.weekday}-${slot.period}`] = slot.kind;
    }

    return initial;
  });
  const [notes, setNotes] = useState(teacher.submission?.notes ?? "");

  const slots = Object.entries(cells)
    .map(([key, kind]) => {
      const [weekday, period] = key.split("-").map(Number);
      return { weekday, period, kind };
    })
    .sort((a, b) => a.weekday - b.weekday || a.period - b.period);

  const unavailable = slots.filter((slot) => slot.kind === "unavailable").length;
  const preferred = slots.filter((slot) => slot.kind === "preferred").length;

  const submission = teacher.submission;
  const locked = Boolean(submission && submission.status === "submitted");

  const cycle = (weekday: number, period: number) => {
    if (locked) return;

    setCells((current) => {
      const key = `${weekday}-${period}`;
      const next = NEXT_KIND[current[key] ?? "available"];
      const updated = { ...current };

      if (next === "available") {
        delete updated[key];
      } else {
        updated[key] = next;
      }

      return updated;
    });
  };

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="teacher_id" value={teacher.id} />
      <input type="hidden" name="slots" value={JSON.stringify(slots)} />

      {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.ok ? (
        <Alert tone="success">
          Disponibilidade salva. A coordenação verá a atualização na análise.
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Semana de {teacher.full_name}</CardTitle>
            <CardDescription>
              Clique em cada período para alternar: disponível → indisponível →
              preferencial. Períodos sem marcação são considerados disponíveis.
            </CardDescription>
          </div>
          {submission ? (
            <Badge variant={AVAILABILITY_STATUS_BADGE[submission.status]}>
              {AVAILABILITY_STATUS_LABELS[submission.status]}
            </Badge>
          ) : (
            <Badge variant="neutral">Sem envio</Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-separate border-spacing-1 text-center text-xs">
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
                {Array.from({ length: periodsPerDay }, (_, index) => index + 1).map(
                  (period) => (
                    <tr key={period}>
                      <th className="px-2 text-left font-medium text-slate-400">
                        {period}º
                      </th>
                      {weekdays.map((weekday) => {
                        const kind =
                          cells[`${weekday}-${period}`] ?? "available";

                        return (
                          <td key={weekday}>
                            <button
                              type="button"
                              onClick={() => cycle(weekday, period)}
                              disabled={locked}
                              aria-label={`${WEEKDAY_SHORT_LABELS[weekday]} ${period}º período: ${CELL_LABELS[kind]}`}
                              className={cn(
                                "h-8 w-full rounded-md border text-[10px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
                                cellClass(kind),
                              )}
                            >
                              {kind === "unavailable"
                                ? "Indisp."
                                : kind === "preferred"
                                  ? "Prefer."
                                  : "Livre"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-slate-200 bg-white" />
              Disponível
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-rose-200 bg-rose-50" />
              Indisponível ({unavailable})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-200 bg-emerald-50" />
              Preferencial ({preferred})
            </span>
          </div>

          {locked ? (
            <Alert tone="info" title="Enviada para análise">
              A disponibilidade está aguardando a coordenação. Para alterá-la,
              peça a devolutiva ou aguarde a análise.
            </Alert>
          ) : null}

          <Field
            label="Observações para a coordenação"
            htmlFor="notes"
            hint="Opcional. Descreva restrições ou pedidos especiais."
          >
            <textarea
              id="notes"
              name="notes"
              rows={3}
              maxLength={600}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              disabled={locked}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
              placeholder="Ex.: sem disponibilidade nas sextas no período da tarde."
            />
          </Field>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="submit"
              variant="secondary"
              disabled={pending || locked}
            >
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Save className="h-4 w-4" aria-hidden />
              )}
              Salvar rascunho
            </Button>
            <Button
              type="submit"
              name="submit"
              value="1"
              disabled={pending || locked}
            >
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
              Enviar para análise
            </Button>
          </div>
        </CardContent>
      </Card>

      {submission?.review_notes ? (
        <Card>
          <CardHeader>
            <CardTitle>Devolutiva da coordenação</CardTitle>
            <CardDescription>
              {submission.reviewer?.full_name ?? "Coordenação"}
              {submission.reviewed_at
                ? ` · ${new Date(submission.reviewed_at).toLocaleString("pt-BR")}`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            {submission.review_notes}
          </CardContent>
        </Card>
      ) : null}

      <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
        <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        O motor de horários nunca aloca aulas nos períodos marcados como
        indisponíveis, salvo exceção formalmente autorizada pela coordenação.
      </p>
    </form>
  );
}
