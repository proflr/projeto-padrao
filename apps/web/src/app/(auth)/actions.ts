"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth/session";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  signInSchema,
  updatePasswordSchema,
} from "@/lib/validation/auth";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

export interface AuthFormState {
  error: string | null;
  success?: string | null;
  fieldErrors?: Record<string, string[]>;
}

const unconfiguredMessage =
  "Supabase não configurado. Preencha apps/web/.env.local e reinicie o servidor.";

export async function signIn(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { error: firstError(fieldErrors), fieldErrors };
  }

  if (!isSupabaseConfigured()) {
    return { error: unconfiguredMessage };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: "E-mail ou senha inválidos. Verifique e tente novamente." };
  }

  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  redirect("/login");
}

export async function requestPasswordReset(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { error: firstError(fieldErrors), fieldErrors };
  }

  if (!isSupabaseConfigured()) {
    return { error: unconfiguredMessage };
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const origin =
    getSiteUrl() ?? (host ? `${protocol}://${host}` : "http://localhost:3000");

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/update-password`,
  });

  if (error) {
    console.error("Erro ao solicitar redefinição de senha:", error.message);
  }

  // Resposta genérica para não revelar a existência de cadastros.
  return {
    error: null,
    success:
      "Se houver uma conta com este e-mail, enviaremos um link para redefinir a senha.",
  };
}

export async function updatePassword(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { error: firstError(fieldErrors), fieldErrors };
  }

  if (!isSupabaseConfigured()) {
    return { error: unconfiguredMessage };
  }

  const session = await getSessionUser();

  if (!session) {
    return {
      error:
        "Link expirado ou sessão não encontrada. Solicite uma nova redefinição de senha.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    console.error("Erro ao atualizar senha:", error.message);
    return { error: "Não foi possível atualizar a senha. Tente novamente." };
  }

  redirect("/dashboard");
}
