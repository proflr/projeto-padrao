"use client";

import { useActionState } from "react";
import { LoaderCircle, Power } from "lucide-react";

import { setPlanningCategoryStatusAction } from "@/app/(app)/planning/actions";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { EntityStatus } from "@/lib/types/database";

export function PlanningStatusButton({
  id,
  status,
  size = "sm",
}: {
  id: string;
  status: EntityStatus;
  size?: "sm" | "md";
}) {
  const [state, formAction, pending] = useActionState(
    setPlanningCategoryStatusAction,
    null as ActionResult | null,
  );

  const next: EntityStatus = status === "active" ? "inactive" : "active";

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={next} />
      <Button type="submit" size={size} variant="secondary" disabled={pending}>
        {pending ? (
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : (
          <Power className="h-3.5 w-3.5" aria-hidden />
        )}
        {status === "active" ? "Desativar" : "Reativar"}
      </Button>
      {state && !state.ok ? (
        <span className="text-[11px] text-rose-600">{state.error}</span>
      ) : null}
    </form>
  );
}
