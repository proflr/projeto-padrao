import "server-only";

import { cache } from "react";

import { can, type Capability } from "@/lib/auth/permissions";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/lib/types/database";

export interface SessionUser {
  id: string;
  email: string | null;
  profile: ProfileRow | null;
}

/**
 * Retorna o usuário autenticado e seu perfil. O cache do React deduplica a
 * consulta dentro da mesma requisição. Retorna null quando não há sessão.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("Erro ao carregar perfil:", profileError.message);
      return { id: user.id, email: user.email ?? null, profile: null };
    }

    return { id: user.id, email: user.email ?? null, profile };
  } catch (error) {
    // Durante o build o Next sinaliza rotas dinâmicas lançando este erro; ele
    // precisa subir para o Next marcar a rota como dinâmica, e não virar log.
    if (
      error instanceof Error &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("DYNAMIC_SERVER_USAGE")
    ) {
      throw error;
    }

    console.error("Erro ao obter sessão:", error);
    return null;
  }
});

type AuthorizationResult =
  | { ok: true; session: SessionUser & { profile: ProfileRow } }
  | { ok: false; error: string };

/**
 * Verifica sessão, situação da conta e capacidade exigida. Usado por Server
 * Actions e serviços para autorização no servidor.
 */
export async function getAuthorizedSession(
  capability: Capability,
): Promise<AuthorizationResult> {
  const session = await getSessionUser();

  if (!session) {
    return { ok: false, error: "Sessão expirada. Entre novamente." };
  }

  if (!session.profile) {
    return {
      ok: false,
      error: "Perfil não encontrado. Solicite suporte à administração.",
    };
  }

  if (session.profile.status !== "active") {
    return { ok: false, error: "Sua conta está inativa." };
  }

  if (!can(session.profile.role, capability)) {
    return { ok: false, error: "Você não tem permissão para esta operação." };
  }

  return { ok: true, session: { ...session, profile: session.profile } };
}
