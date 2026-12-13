import "server-only";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { getAuthorizedSession } from "@/lib/auth/session";
import { isServiceRoleConfigured } from "@/lib/env";
import { recordAudit } from "@/lib/services/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  createUserSchema,
  updateUserAccessSchema,
  type CreateUserInput,
  type UpdateUserAccessInput,
} from "@/lib/validation/auth";
import { firstError, toFieldErrors } from "@/lib/validation/errors";

export async function createUser(
  input: CreateUserInput,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("users.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = createUserSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  const { full_name, email, role, password } = parsed.data;

  // Quando a chave de serviço não está configurada, ainda é possível criar o
  // perfil de acesso na tabela pública (o RLS permite que a coordenação
  // escreva). A senha não é definida aqui: o novo usuário acessa o login e usa
  // "Esqueci minha senha" para criar a senha inicial.
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from("profiles")
      .select("id, email, role, status")
      .eq("email", email)
      .maybeSingle();

    if (existing) {
      return {
        ok: false,
        error: "Já existe um perfil com este e-mail.",
        fieldErrors: { email: ["Já existe um perfil com este e-mail."] },
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .insert({
        full_name,
        email,
        role,
        status: "active",
      } as never)
      .select("id, email, role, status")
      .maybeSingle();

    if (profileError || !profile) {
      console.error("Erro ao criar perfil de acesso:", profileError?.message);
      return {
        ok: false,
        error: profileError?.message || "Não foi possível criar o perfil de acesso.",
      };
    }

    await recordAudit(supabase, {
      action: "user.created",
      entity: "profiles",
      entityId: profile.id,
      details: { email, role, auth_user_created: false },
    });

    revalidatePath("/users");
    revalidatePath("/dashboard");

    return {
      ok: true,
      warning:
        "Perfil de acesso criado. Como a chave de serviço do Supabase não está configurada, " +
        "a conta de autenticação não foi criada automaticamente. Oriente o usuário a acessar " +
        "a tela de login e usar \"Esqueci minha senha\" para definir a senha inicial.",
    };
  }

  let admin;

  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("Erro ao criar cliente administrativo:", error);
    return { ok: false, error: "Configuração administrativa indisponível." };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });

  if (createError || !created.user) {
    console.error("Erro ao criar usuário:", createError?.message);

    if (createError?.message.toLowerCase().includes("already")) {
      return { ok: false, error: "Já existe um usuário com este e-mail." };
    }

    return { ok: false, error: "Não foi possível criar o usuário." };
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id: created.user.id,
    full_name,
    email,
    role,
    status: "active",
  });

  if (profileError) {
    console.error("Erro ao salvar perfil do novo usuário:", profileError.message);
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, error: "Não foi possível criar o perfil do usuário." };
  }

  const supabase = await createClient();
  await recordAudit(supabase, {
    action: "user.created",
    entity: "profiles",
    entityId: created.user.id,
    details: { email, role },
  });

  revalidatePath("/users");
  revalidatePath("/dashboard");

  return { ok: true };
}

export async function updateUserAccess(
  input: UpdateUserAccessInput,
): Promise<ActionResult> {
  const authorization = await getAuthorizedSession("users.manage");

  if (!authorization.ok) {
    return { ok: false, error: authorization.error };
  }

  const parsed = updateUserAccessSchema.safeParse(input);

  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return { ok: false, error: firstError(fieldErrors), fieldErrors };
  }

  if (parsed.data.user_id === authorization.session.id) {
    return {
      ok: false,
      error: "Você não pode alterar o próprio papel ou situação.",
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role, status: parsed.data.status })
    .eq("id", parsed.data.user_id)
    .select("id, role, status")
    .maybeSingle();

  if (error) {
    console.error("Erro ao atualizar acesso:", error.message);
    return { ok: false, error: error.message || "Não foi possível atualizar o acesso." };
  }

  if (!updated) {
    return { ok: false, error: "Usuário não encontrado." };
  }

  await recordAudit(supabase, {
    action: "user.access_updated",
    entity: "profiles",
    entityId: parsed.data.user_id,
    details: { role: parsed.data.role, status: parsed.data.status },
  });

  revalidatePath("/users");
  revalidatePath("/dashboard");

  return { ok: true };
}
