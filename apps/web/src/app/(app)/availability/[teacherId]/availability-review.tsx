"use client";

import { useActionState } from "react";
import { Check, LoaderCircle, RotateCcw, X } from "lucide-react";

import { reviewAvailabilityAction } from "@/app/(app)/availability/actions";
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
import type { ActionResult } from "@/lib/action-result";
import type { AvailabilitySubmissionRow } from "@/lib/types/database";

type Decision = "approved" | "rejected" | "changes_requested";

const DECISIONS: { value: Decision; label: string; variant: "primary" | "secondary" | "danger" }[] = [
  { value: "approved", label: "Aprovar", variant: "primary" },
  { value: "changes_requested", label: "Solicitar ajustes", variant: "secondary" },
  { value: "rejected", label: "Rejeitar", variant: "danger" },
];

export function AvailabilityReview({
  submission,
}: {
  submission: AvailabilitySubmissionRow;
}) {
  const [state, formAction, pending] = useActionState(
    reviewAvailabilityAction,
    null as ActionResult | null,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Análise da coordenação</CardTitle>
        <CardDescription>
          A decisão fica registrada com autor e data. Aprovar não monta horários:
          libera a disponibilidade para o motor.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="submission_id" value={submission.id} />

          {state && !state.ok ? (
            <Alert tone="danger">{state.error}</Alert>
          ) : null}
          {state?.ok ? (
            <Alert tone="success">Análise registrada.</Alert>
          ) : null}

          <Field
            label="Devolutiva"
            htmlFor="review_notes"
            hint="Opcional, mas recomendada ao rejeitar ou pedir ajustes."
          >
            <textarea
              id="review_notes"
              name="review_notes"
              rows={3}
              maxLength={600}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              placeholder="Ex.: a turma 1º Ano A precisa de disponibilidade no 2º período."
            />
          </Field>

          <div className="flex flex-wrap justify-end gap-2">
            {DECISIONS.map((decision) => (
              <Button
                key={decision.value}
                type="submit"
                name="decision"
                value={decision.value}
                variant={decision.variant}
                disabled={pending}
              >
                {pending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
                ) : decision.value === "approved" ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : decision.value === "rejected" ? (
                  <X className="h-4 w-4" aria-hidden />
                ) : (
                  <RotateCcw className="h-4 w-4" aria-hidden />
                )}
                {decision.label}
              </Button>
            ))}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
