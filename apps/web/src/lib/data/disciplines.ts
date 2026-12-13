import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/server";
import type { DisciplineRow } from "@/lib/types/database";

export async function listDisciplines(): Promise<DataResult<DisciplineRow[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("disciplines")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    console.error("Erro ao listar disciplinas:", error.message);
    return { data: null, error: "Não foi possível carregar as disciplinas." };
  }

  return { data: data ?? [], error: null };
}

export async function getDiscipline(
  id: string,
): Promise<DataResult<DisciplineRow | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("disciplines")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar disciplina:", error.message);
    return { data: null, error: "Não foi possível carregar a disciplina." };
  }

  return { data, error: null };
}
