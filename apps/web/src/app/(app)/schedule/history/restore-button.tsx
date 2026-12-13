"use client";

import { useActionState } from "react";
import { LoaderCircle, RotateCcw } from "lucide-react";

import { restoreVersionAction } from "@/app/(app)/schedule/actions";
import type { ActionResult } from "@/lib/action-result";

export function RestoreButton({
  versionId,
  versionName,
}: {
  versionId: string;
  versionName: string;
}) {
  const [state, formAction, pending] = useActionState(
    restoreVersionAction,
    null as ActionResult | null,
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Restaurar "${versionName}" como novo rascunho? A grade aprovada atual não será alterada.`,
        );
        if (!confirmed) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={versionId} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? (
          <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
        ) : (
          <RotateCcw className="h-3 w-3" aria-hidden />
        )}
        Restaurar
      </button>
      {state && !state.ok ? (
        <p className="mt-1 max-w-40 text-[10px] text-rose-600">{state.error}</p>
      ) : null}
    </form>
  );
}
