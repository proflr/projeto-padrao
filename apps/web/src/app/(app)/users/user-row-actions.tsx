"use client";

import { useActionState } from "react";
import { Check, LoaderCircle, Save } from "lucide-react";

import { updateUserAccessAction } from "@/app/(app)/users/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import type { ProfileStatus, UserRole } from "@/lib/types/database";
import { ROLE_LABELS, STATUS_LABELS } from "@/lib/utils";

export function UserRowActions({
  userId,
  role,
  status,
  isSelf,
}: {
  userId: string;
  role: UserRole;
  status: ProfileStatus;
  isSelf: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateUserAccessAction,
    null as ActionResult | null,
  );

  if (isSelf) {
    return <span className="text-xs text-slate-400">Sua conta</span>;
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />

      <Select
        name="role"
        defaultValue={role}
        aria-label="Perfil de acesso"
        className="h-8 w-[130px] text-xs"
      >
        {(Object.keys(ROLE_LABELS) as UserRole[]).map((value) => (
          <option key={value} value={value}>
            {ROLE_LABELS[value]}
          </option>
        ))}
      </Select>

      <Select
        name="status"
        defaultValue={status}
        aria-label="Situação"
        className="h-8 w-[100px] text-xs"
      >
        {(Object.keys(STATUS_LABELS) as ProfileStatus[]).map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value]}
          </option>
        ))}
      </Select>

      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? (
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : (
          <Save className="h-3.5 w-3.5" aria-hidden />
        )}
        Salvar
      </Button>

      {state?.ok ? (
        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600">
          <Check className="h-3.5 w-3.5" aria-hidden />
          Atualizado
        </span>
      ) : null}
      {state && !state.ok ? (
        <span className="text-[11px] text-rose-600">{state.error}</span>
      ) : null}
    </form>
  );
}
