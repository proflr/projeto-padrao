import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/server";
import type {
  ClassDisciplineRow,
  ClassRow,
  DisciplineRow,
  TeacherRow,
} from "@/lib/types/database";

export type ClassDisciplineDetail = {
  discipline: DisciplineRow;
  weekly_periods: number;
  teacher: TeacherRow | null;
};

export type ClassWithDisciplines = ClassRow & {
  disciplines: ClassDisciplineDetail[];
  allocated_periods: number;
};

function mergeClasses(
  classes: ClassRow[],
  links: ClassDisciplineRow[],
  disciplines: DisciplineRow[],
  teachers: TeacherRow[],
): ClassWithDisciplines[] {
  const disciplinesById = new Map(
    disciplines.map((discipline) => [discipline.id, discipline]),
  );
  const teachersById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  const linksByClass = new Map<string, ClassDisciplineDetail[]>();

  for (const link of links) {
    const discipline = disciplinesById.get(link.discipline_id);
    if (!discipline) continue;

    const current = linksByClass.get(link.class_id) ?? [];
    current.push({
      discipline,
      weekly_periods: link.weekly_periods,
      teacher: link.teacher_id ? (teachersById.get(link.teacher_id) ?? null) : null,
    });
    linksByClass.set(link.class_id, current);
  }

  return classes.map((schoolClass) => {
    const classDisciplines = (linksByClass.get(schoolClass.id) ?? []).sort(
      (a, b) => a.discipline.name.localeCompare(b.discipline.name, "pt-BR"),
    );

    return {
      ...schoolClass,
      disciplines: classDisciplines,
      allocated_periods: classDisciplines.reduce(
        (total, item) => total + item.weekly_periods,
        0,
      ),
    };
  });
}

async function loadRelated() {
  const supabase = await createClient();

  const [disciplinesResult, teachersResult] = await Promise.all([
    supabase.from("disciplines").select("*"),
    supabase.from("teachers").select("*"),
  ]);

  return {
    disciplines: disciplinesResult.data ?? [],
    teachers: teachersResult.data ?? [],
    error: disciplinesResult.error ?? teachersResult.error ?? null,
  };
}

export async function listClasses(): Promise<
  DataResult<ClassWithDisciplines[]>
> {
  const supabase = await createClient();

  const [classesResult, linksResult, related] = await Promise.all([
    supabase.from("classes").select("*").order("name", { ascending: true }),
    supabase.from("class_disciplines").select("*"),
    loadRelated(),
  ]);

  if (classesResult.error) {
    console.error("Erro ao listar turmas:", classesResult.error.message);
    return { data: null, error: "Não foi possível carregar as turmas." };
  }

  if (linksResult.error) {
    console.error(
      "Erro ao listar a grade das turmas:",
      linksResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar a grade das turmas." };
  }

  if (related.error) {
    console.error(
      "Erro ao carregar dados relacionados das turmas:",
      related.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar disciplinas e professores.",
    };
  }

  return {
    data: mergeClasses(
      classesResult.data ?? [],
      linksResult.data ?? [],
      related.disciplines,
      related.teachers,
    ),
    error: null,
  };
}

export async function getClass(
  id: string,
): Promise<DataResult<ClassWithDisciplines | null>> {
  const supabase = await createClient();

  const { data: schoolClass, error } = await supabase
    .from("classes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar turma:", error.message);
    return { data: null, error: "Não foi possível carregar a turma." };
  }

  if (!schoolClass) {
    return { data: null, error: null };
  }

  const linksResult = await supabase
    .from("class_disciplines")
    .select("*")
    .eq("class_id", id);

  if (linksResult.error) {
    console.error(
      "Erro ao carregar a grade da turma:",
      linksResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar a grade da turma." };
  }

  const links = linksResult.data ?? [];
  const disciplineIds = links.map((link) => link.discipline_id);
  const teacherIds = links
    .map((link) => link.teacher_id)
    .filter((value): value is string => Boolean(value));

  const [disciplinesResult, teachersResult] = await Promise.all([
    disciplineIds.length > 0
      ? supabase.from("disciplines").select("*").in("id", disciplineIds)
      : Promise.resolve({ data: [] as DisciplineRow[], error: null }),
    teacherIds.length > 0
      ? supabase.from("teachers").select("*").in("id", teacherIds)
      : Promise.resolve({ data: [] as TeacherRow[], error: null }),
  ]);

  if (disciplinesResult.error || teachersResult.error) {
    console.error(
      "Erro ao carregar dados relacionados da turma:",
      disciplinesResult.error?.message ?? teachersResult.error?.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar disciplinas e professores da turma.",
    };
  }

  const [merged] = mergeClasses(
    [schoolClass],
    links,
    disciplinesResult.data ?? [],
    teachersResult.data ?? [],
  );

  return { data: merged, error: null };
}
