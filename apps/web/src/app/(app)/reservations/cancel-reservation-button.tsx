"use client";

import { useActionState } from "react";
import { LoaderCircle, X } from "lucide-react";

import { cancelReservationAction } from "@/app/(app)/reservations/actions";
import type { ActionResult } from "@/lib/action-result";

export function CancelReservationButton({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(
    cancelReservationAction,
    null as ActionResult | null,
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm("Cancelar esta reserva? A aula volta a ficar livre.")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-white px-2 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
      >
        {pending ? (
          <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
        ) : (
          <X className="h-3 w-3" aria-hidden />
        )}
        Cancelar
      </button>
      {state && !state.ok ? (
        <p className="mt-1 max-w-40 text-[10px] text-rose-600">{state.error}</p>
      ) : null}
    </form>
  );
}
