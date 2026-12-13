import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SchoolSettingsRow } from "@/lib/types/database";
import type { DataResult } from "@/lib/data/profiles";

export async function getSchoolSettings(): Promise<DataResult<SchoolSettingsRow>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("school_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar configurações:", error.message);
    return { data: null, error: "Não foi possível carregar as configurações." };
  }

  if (!data) {
    return {
      data: null,
      error: "Configuração institucional não encontrada. Aplique as migrações do banco.",
    };
  }

  return { data, error: null };
}
