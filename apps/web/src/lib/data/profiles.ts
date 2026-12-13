import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/lib/types/database";

export type DataResult<T> =
  | { data: T; error: null }
  | { data: null; error: string };

export interface ProfileStats {
  total: number;
  active: number;
  admins: number;
  coordination: number;
  teachers: number;
  management: number;
}

export async function listProfiles(): Promise<DataResult<ProfileRow[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Erro ao listar perfis:", error.message);
    return { data: null, error: "Não foi possível carregar os usuários." };
  }

  return { data: data ?? [], error: null };
}

export async function getProfileStats(): Promise<DataResult<ProfileStats>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("role, status");

  if (error) {
    console.error("Erro ao calcular estatísticas de perfis:", error.message);
    return { data: null, error: "Não foi possível carregar os indicadores." };
  }

  const stats: ProfileStats = {
    total: data.length,
    active: 0,
    admins: 0,
    coordination: 0,
    teachers: 0,
    management: 0,
  };

  for (const profile of data) {
    if (profile.status === "active") stats.active += 1;
    if (profile.role === "admin") stats.admins += 1;
    if (profile.role === "coordination") stats.coordination += 1;
    if (profile.role === "teacher") stats.teachers += 1;
    if (profile.role === "management") stats.management += 1;
  }

  return { data: stats, error: null };
}
