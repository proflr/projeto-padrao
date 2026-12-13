"use client";

import { useActionState } from "react";
import { LoaderCircle, Move, Trash2 } from "lucide-react";

import { entryAction } from "@/app/(app)/schedule/actions";
import type { ActionResult } from "@/lib/action-result";
import { WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export function EntryEditor({
  entryId,
  versionId,
  weekday,
  period,
  weekdays,
  periodsPerDay,
}: {
  entryId: string;
  versionId: string;
  weekday: number;
  period: number;
  weekdays: number[];
  periodsPerDay: number;
}) {
  const [state, formAction, pending] = useActionState(
    entryAction,
    null as ActionResult | null,
  );

  return (
    <details className="mt-1">
      <summary className="cursor-pointer select-none text-[10px] font-medium text-slate-400 hover:text-slate-600">
        Ajustar
      </summary>
      <form action={formAction} className="mt-1.5 space-y-1.5">
        <input type="hidden" name="entry_id" value={entryId} />
        <input type="hidden" name="version_id" value={versionId} />
        <div className="flex gap-1">
          <select
            name="weekday"
            defaultValue={weekday}
            aria-label="Dia"
            className="h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-1 text-[11px] text-slate-700"
          >
            {weekdays.map((day) => (
              <option key={day} value={day}>
                {WEEKDAY_SHORT_LABELS[day] ?? day}
              </option>
            ))}
          </select>
          <select
            name="period"
            defaultValue={period}
            aria-label="Período"
            className="h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-1 text-[11px] text-slate-700"
          >
            {Array.from({ length: periodsPerDay }, (_, index) => index + 1).map(
              (value) => (
                <option key={value} value={value}>
                  {value}º
                </option>
              ),
            )}
          </select>
        </div>
        <div className="flex gap-1">
          <button
            type="submit"
            name="intent"
            value="move"
            disabled={pending}
            className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-brand-600 px-1.5 text-[11px] font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {pending ? (
              <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
            ) : (
              <Move className="h-3 w-3" aria-hidden />
            )}
            Mover
          </button>
          <button
            type="submit"
            name="intent"
            value="remove"
            disabled={pending}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-rose-200 bg-white px-1.5 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
          >
            <Trash2 className="h-3 w-3" aria-hidden />
            Remover
          </button>
        </div>
      </form>
      {state && !state.ok ? (
        <p className="mt-1 text-[10px] font-medium text-rose-600">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="mt-1 text-[10px] font-medium text-emerald-600">
          Ajuste salvo.
        </p>
      ) : null}
    </details>
  );
}
