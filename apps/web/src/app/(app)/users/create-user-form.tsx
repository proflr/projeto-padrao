"use client";

import { useActionState, useEffect, useRef } from "react";
import { LoaderCircle, UserPlus } from "lucide-react";

import { createUserAction } from "@/app/(app)/users/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action-result";
import { ROLE_LABELS } from "@/lib/utils";
import type { UserRole } from "@/lib/types/database";

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState(
    createUserAction,
    null as ActionResult | null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Novo usuário</CardTitle>
        <CardDescription>
          Cria a conta de acesso com a senha inicial informada.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} action={formAction} className="space-y-4">
          {state && !state.ok ? <Alert tone="danger">{state.error}</Alert> : null}
          {state && state.ok && state.warning ? (
            <Alert tone="warning">
              {state.warning}
            </Alert>
          ) : null}
          {state?.ok && !state.warning ? (
            <Alert tone="success">
              Usuário criado. Compartilhe a senha inicial por um canal seguro e
              oriente a troca no primeiro acesso.
            </Alert>
          ) : null}

          <Field
            label="Nome completo"
            htmlFor="full_name"
            error={state && !state.ok ? state.fieldErrors?.full_name?.[0] : undefined}
          >
            <Input
              id="full_name"
              name="full_name"
              autoComplete="name"
              placeholder="Maria da Silva"
              required
              aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.full_name)}
            />
          </Field>

          <Field
            label="E-mail"
            htmlFor="new_user_email"
            error={state && !state.ok ? state.fieldErrors?.email?.[0] : undefined}
          >
            <Input
              id="new_user_email"
              name="email"
              type="email"
              autoComplete="off"
              placeholder="maria@escola.com"
              required
              aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.email)}
            />
          </Field>

          <Field
            label="Perfil de acesso"
            htmlFor="new_user_role"
            hint="Pode ser alterado depois por um administrador."
            error={state && !state.ok ? state.fieldErrors?.role?.[0] : undefined}
          >
            <Select id="new_user_role" name="role" defaultValue="teacher">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Senha inicial"
            htmlFor="new_user_password"
            hint="Mínimo de 8 caracteres, com letras e números."
            error={state && !state.ok ? state.fieldErrors?.password?.[0] : undefined}
          >
            <Input
              id="new_user_password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.password)}
            />
          </Field>

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <UserPlus className="h-4 w-4" aria-hidden />
            )}
            {pending ? "Criando..." : "Criar usuário"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
