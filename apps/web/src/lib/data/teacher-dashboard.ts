import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { DataResult } from "@/lib/data/profiles";
import type { TeacherRow } from "@/lib/types/database";

export type TeacherDashboard = {
  teacher: TeacherRow | null;
  profile: {
    id: string;
    full_name: string;
    email: string;
    role: string;
    status: string;
  } | null;
};

export async function getTeacherDashboard(
  profileId: string,
): Promise<DataResult<TeacherDashboard>> {
  const supabase = await createClient();

  const [teacher, profile] = await Promise.all([
    supabase
      .from("teachers")
      .select("*")
      .eq("profile_id", profileId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, status")
      .eq("id", profileId)
      .maybeSingle(),
  ]);

  if (profile.error) {
    console.error("Erro ao carregar perfil do professor:", profile.error.message);
    return { data: null, error: "Não foi possível carregar seus dados." };
  }

  return {
    data: {
      teacher: teacher.data ?? null,
      profile: profile.data ?? null,
    },
    error: null,
  };
}
