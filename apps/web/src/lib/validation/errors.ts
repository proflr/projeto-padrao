import type { ZodError } from "zod";

import type { FieldErrors } from "@/lib/action-result";

export function toFieldErrors(error: ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }

  return fieldErrors;
}

export function firstError(fieldErrors: FieldErrors): string {
  const first = Object.values(fieldErrors)[0];
  return first?.[0] ?? "Dados inválidos.";
}
