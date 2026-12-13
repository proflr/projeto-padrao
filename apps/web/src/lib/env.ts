export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

/**
 * Lê a configuração pública do Supabase. Retorna null quando o ambiente ainda
 * não foi configurado, permitindo que a aplicação exiba instruções em vez de
 * quebrar na inicialização.
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function getSiteUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return null;
}

/**
 * Endereço do serviço do motor de montagem (Python + OR-Tools). Em produção é
 * um serviço interno; em desenvolvimento, o uvicorn local na porta 8000.
 */
export function getEngineUrl(): string {
  const configured = process.env.ENGINE_URL?.trim();
  return (configured || "http://127.0.0.1:8000").replace(/\/$/, "");
}
