import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/server";
import type {
  DisciplineRow,
  ProfileRow,
  TeacherRow,
} from "@/lib/types/database";

export type TeacherWithDisciplines = TeacherRow & {
  disciplines: DisciplineRow[];
};

function mergeDisciplines(
  teachers: TeacherRow[],
  links: { teacher_id: string; discipline_id: string }[],
  disciplines: DisciplineRow[],
): TeacherWithDisciplines[] {
  const disciplinesById = new Map(
    disciplines.map((discipline) => [discipline.id, discipline]),
  );
  const byTeacher = new Map<string, DisciplineRow[]>();

  for (const link of links) {
    const discipline = disciplinesById.get(link.discipline_id);
    if (!discipline) continue;

    const current = byTeacher.get(link.teacher_id) ?? [];
    current.push(discipline);
    byTeacher.set(link.teacher_id, current);
  }

  return teachers.map((teacher) => ({
    ...teacher,
    disciplines: (byTeacher.get(teacher.id) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR"),
    ),
  }));
}

export async function listTeachers(): Promise<
  DataResult<TeacherWithDisciplines[]>
> {
  const supabase = await createClient();

  const [teachersResult, linksResult, disciplinesResult] = await Promise.all([
    supabase.from("teachers").select("*").order("full_name", { ascending: true }),
    supabase.from("teacher_disciplines").select("teacher_id, discipline_id"),
    supabase.from("disciplines").select("*"),
  ]);

  if (teachersResult.error) {
    console.error("Erro ao listar professores:", teachersResult.error.message);
    return { data: null, error: "Não foi possível carregar os professores." };
  }

  if (linksResult.error) {
    console.error(
      "Erro ao listar habilitações dos professores:",
      linksResult.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar as habilitações dos professores.",
    };
  }

  if (disciplinesResult.error) {
    console.error(
      "Erro ao listar disciplinas dos professores:",
      disciplinesResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar as disciplinas." };
  }

  return {
    data: mergeDisciplines(
      teachersResult.data ?? [],
      linksResult.data ?? [],
      disciplinesResult.data ?? [],
    ),
    error: null,
  };
}

export async function getTeacher(
  id: string,
): Promise<DataResult<TeacherWithDisciplines | null>> {
  const supabase = await createClient();

  const { data: teacher, error } = await supabase
    .from("teachers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar professor:", error.message);
    return { data: null, error: "Não foi possível carregar o professor." };
  }

  if (!teacher) {
    return { data: null, error: null };
  }

  const linksResult = await supabase
    .from("teacher_disciplines")
    .select("discipline_id")
    .eq("teacher_id", id);

  if (linksResult.error) {
    console.error(
      "Erro ao carregar habilitações do professor:",
      linksResult.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar as habilitações do professor.",
    };
  }

  const disciplineIds = (linksResult.data ?? []).map(
    (link) => link.discipline_id,
  );

  let disciplines: DisciplineRow[] = [];

  if (disciplineIds.length > 0) {
    const disciplinesResult = await supabase
      .from("disciplines")
      .select("*")
      .in("id", disciplineIds);

    if (disciplinesResult.error) {
      console.error(
        "Erro ao carregar disciplinas do professor:",
        disciplinesResult.error.message,
      );
      return {
        data: null,
        error: "Não foi possível carregar as disciplinas do professor.",
      };
    }

    disciplines = disciplinesResult.data ?? [];
  }

  return {
    data: {
      ...teacher,
      disciplines: disciplines.sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR"),
      ),
    },
    error: null,
  };
}

/**
 * Contas de acesso que podem ser vinculadas ao cadastro docente: perfil
 * "Professor", ativo, e que ainda não esteja ligado a outro professor.
 */
export async function listLinkableTeacherProfiles(
  teacherId?: string,
): Promise<DataResult<ProfileRow[]>> {
  const supabase = await createClient();

  const [profilesResult, teachersResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "teacher")
      .order("full_name", { ascending: true }),
    supabase.from("teachers").select("id, profile_id").not("profile_id", "is", null),
  ]);

  if (profilesResult.error) {
    console.error(
      "Erro ao listar contas de professor:",
      profilesResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar as contas de acesso." };
  }

  if (teachersResult.error) {
    console.error(
      "Erro ao verificar vínculos de professor:",
      teachersResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar os vínculos existentes." };
  }

  const linkedByOthers = new Set(
    (teachersResult.data ?? [])
      .filter((row) => row.id !== teacherId && row.profile_id)
      .map((row) => row.profile_id as string),
  );

  const currentProfileId =
    (teachersResult.data ?? []).find((row) => row.id === teacherId)?.profile_id ??
    null;

  return {
    data: (profilesResult.data ?? []).filter(
      (profile) =>
        !linkedByOthers.has(profile.id) &&
        (profile.status === "active" || profile.id === currentProfileId),
    ),
    error: null,
  };
}
