import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AuditLogRow } from "@/lib/types/database";
import type { DataResult } from "@/lib/data/profiles";

export type AuditEntryWithActor = AuditLogRow & {
  actor_name: string | null;
};

export async function listAuditEntries(
  limit = 8,
): Promise<DataResult<AuditEntryWithActor[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Erro ao carregar auditoria:", error.message);
    return { data: null, error: "Não foi possível carregar o histórico." };
  }

  const actorIds = Array.from(
    new Set(
      (data ?? [])
        .map((entry) => entry.actor_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const actorNames = new Map<string, string>();

  if (actorIds.length > 0) {
    const { data: actors, error: actorsError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds);

    if (actorsError) {
      console.error("Erro ao carregar autores da auditoria:", actorsError.message);
    } else {
      for (const actor of actors ?? []) {
        actorNames.set(actor.id, actor.full_name);
      }
    }
  }

  return {
    data: (data ?? []).map((entry) => ({
      ...entry,
      actor_name: entry.actor_id ? (actorNames.get(entry.actor_id) ?? null) : null,
    })),
    error: null,
  };
}
