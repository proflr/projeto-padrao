"use client";

import { useActionState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";

import { discardSimulationAction } from "@/app/(app)/schedule/actions";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

export function DiscardButton({ versionId }: { versionId: string }) {
  const [state, formAction, pending] = useActionState(
    discardSimulationAction,
    null as ActionResult | null,
  );

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={versionId} />
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        className="w-full"
      >
        {pending ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Trash2 className="h-4 w-4" aria-hidden />
        )}
        Descartar rascunho
      </Button>
      {state && !state.ok ? (
        <p className="text-xs font-medium text-rose-600">{state.error}</p>
      ) : null}
    </form>
  );
}
