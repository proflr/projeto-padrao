import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";

/**
 * Cliente Supabase para o navegador. Use apenas para recursos client-side que
 * exigem sessão (ex.: realtime). Operações de escrita passam por Server Actions.
 */
export function createClient() {
  const env = getSupabaseEnv();

  if (!env) {
    throw new Error("Supabase não configurado.");
  }

  return createBrowserClient<Database>(env.url, env.anonKey);
}
