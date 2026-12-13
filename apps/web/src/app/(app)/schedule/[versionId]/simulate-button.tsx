"use client";

import { useActionState } from "react";
import { GitCompareArrows, LoaderCircle } from "lucide-react";

import { startSimulationAction } from "@/app/(app)/schedule/actions";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

export function SimulateButton({ versionId }: { versionId: string }) {
  const [state, formAction, pending] = useActionState(
    startSimulationAction,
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
          <GitCompareArrows className="h-4 w-4" aria-hidden />
        )}
        Simular alterações
      </Button>
      {state && !state.ok ? (
        <p className="text-xs font-medium text-rose-600">{state.error}</p>
      ) : null}
    </form>
  );
}
