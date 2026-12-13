import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/lib/types/database";

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Json;
}

/**
 * Registra uma operação sensível na trilha de auditoria. Uma falha de
 * auditoria não deve desfazer a operação principal, mas é registrada no log
 * do servidor para investigação.
 */
export async function recordAudit(
  supabase: SupabaseClient<Database>,
  entry: AuditEntry,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("audit_log").insert({
    actor_id: user?.id ?? null,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    details: entry.details ?? {},
  });

  if (error) {
    console.error("Falha ao registrar auditoria:", error.message);
  }
}
