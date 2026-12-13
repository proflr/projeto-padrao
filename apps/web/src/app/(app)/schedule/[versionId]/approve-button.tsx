"use client";

import { useActionState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";

import { approveScheduleAction } from "@/app/(app)/schedule/actions";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

export function ApproveButton({
  versionId,
  disabled,
}: {
  versionId: string;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    approveScheduleAction,
    null as ActionResult | null,
  );

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={versionId} />
      <Button type="submit" disabled={pending || disabled} className="w-full">
        {pending ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <CheckCircle2 className="h-4 w-4" aria-hidden />
        )}
        Aprovar esta versão
      </Button>
      {state && !state.ok ? (
        <p className="text-xs font-medium text-rose-600">{state.error}</p>
      ) : null}
      {state?.ok ? (
        <p className="text-xs font-medium text-emerald-600">
          Versão aprovada. As grades passam a usá-la.
        </p>
      ) : null}
    </form>
  );
}
