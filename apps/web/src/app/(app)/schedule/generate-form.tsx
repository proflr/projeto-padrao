"use client";

import { useActionState } from "react";
import { LoaderCircle, Sparkles, TriangleAlert } from "lucide-react";

import {
  generateScheduleAction,
  type GenerateState,
} from "@/app/(app)/schedule/actions";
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
import { Input, Select } from "@/components/ui/input";

export function GenerateForm({
  hasApprovedVersion,
  hasClasses,
}: {
  hasApprovedVersion: boolean;
  hasClasses: boolean;
}) {
  const [state, formAction, pending] = useActionState<GenerateState, FormData>(
    generateScheduleAction,
    null,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Montar horários</CardTitle>
        <CardDescription>
          O motor resolve primeiro todas as restrições obrigatórias e só depois
          otimiza preferências. O resultado é um rascunho: nada substitui a
          grade aprovada sem aprovação explícita.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state && !state.ok ? (
          <Alert tone="danger" title="Montagem não concluída">
            <p>{state.error}</p>
            {state.diagnostics && state.diagnostics.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
                {state.diagnostics.map((diagnostic) => (
                  <li key={diagnostic}>{diagnostic}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        ) : null}

        <form action={formAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
            <Field
              label="Nome da versão"
              htmlFor="name"
              hint="Opcional. Sem nome, usa a data e hora da montagem."
            >
              <Input
                id="name"
                name="name"
                maxLength={120}
                placeholder="Montagem do 1º bimestre"
              />
            </Field>

            <Field
              label="Modalidade"
              htmlFor="mode"
              hint={
                hasApprovedVersion
                  ? "Parcial preserva a grade aprovada."
                  : "Parcial exige uma versão aprovada."
              }
            >
              <Select id="mode" name="mode" defaultValue="complete">
                <option value="complete">Completa</option>
                <option value="partial" disabled={!hasApprovedVersion}>
                  Parcial (preservar)
                </option>
              </Select>
            </Field>

            <Field
              label="Tempo limite"
              htmlFor="time_limit_seconds"
              hint="Segundos (5 a 300)."
            >
              <Input
                id="time_limit_seconds"
                name="time_limit_seconds"
                type="number"
                min={5}
                max={300}
                defaultValue={30}
              />
            </Field>
          </div>

          {!hasClasses ? (
            <Alert tone="warning" title="Grade das turmas incompleta">
              <span className="flex items-start gap-1.5">
                <TriangleAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden
                />
                Nenhuma turma ativa tem disciplinas distribuídas. O motor não
                tem o que montar.
              </span>
            </Alert>
          ) : null}

          <div className="flex items-center justify-end">
            <Button type="submit" disabled={pending || !hasClasses}>
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden />
              )}
              {pending ? "Montando…" : "Montar horários"}
            </Button>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            A montagem pode levar alguns segundos. Você será levado ao resultado
            assim que o motor terminar.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
