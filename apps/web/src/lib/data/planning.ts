import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/server";
import type { PlanningCategoryRow } from "@/lib/types/database";

export async function listPlanningCategories(): Promise<
  DataResult<PlanningCategoryRow[]>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planning_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error(
      "Erro ao listar categorias de planejamento:",
      error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar as categorias de planejamento.",
    };
  }

  return { data: data ?? [], error: null };
}

export async function getPlanningCategory(
  id: string,
): Promise<DataResult<PlanningCategoryRow | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planning_categories")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar categoria de planejamento:", error.message);
    return {
      data: null,
      error: "Não foi possível carregar a categoria de planejamento.",
    };
  }

  return { data, error: null };
}
