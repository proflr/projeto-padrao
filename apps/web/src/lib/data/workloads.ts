import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { getTeacher, listTeachers } from "@/lib/data/teachers";
import type { TeacherWithDisciplines } from "@/lib/data/teachers";
import { createClient } from "@/lib/supabase/server";
import type {
  ClassDisciplineRow,
  ClassRow,
  DisciplineRow,
  EntityStatus,
} from "@/lib/types/database";

export type WorkloadAssignment = {
  class_id: string;
  class_name: string;
  class_status: EntityStatus;
  discipline_name: string;
  color_key: string;
  weekly_periods: number;
};

export type TeacherWorkload = TeacherWithDisciplines & {
  assigned_periods: number;
  assignments: WorkloadAssignment[];
  balance: number;
  overloaded: boolean;
};

type RelatedData = {
  classes: ClassRow[];
  links: ClassDisciplineRow[];
  disciplines: DisciplineRow[];
};

function buildAssignments({
  classes,
  links,
  disciplines,
}: RelatedData): Map<string, WorkloadAssignment[]> {
  const classesById = new Map(classes.map((schoolClass) => [schoolClass.id, schoolClass]));
  const disciplinesById = new Map(
    disciplines.map((discipline) => [discipline.id, discipline]),
  );
  const byTeacher = new Map<string, WorkloadAssignment[]>();

  for (const link of links) {
    if (!link.teacher_id) continue;

    const schoolClass = classesById.get(link.class_id);
    const discipline = disciplinesById.get(link.discipline_id);
    if (!schoolClass || !discipline) continue;

    const current = byTeacher.get(link.teacher_id) ?? [];
    current.push({
      class_id: schoolClass.id,
      class_name: schoolClass.name,
      class_status: schoolClass.status,
      discipline_name: discipline.name,
      color_key: discipline.color_key,
      weekly_periods: link.weekly_periods,
    });
    byTeacher.set(link.teacher_id, current);
  }

  for (const assignments of byTeacher.values()) {
    assignments.sort(
      (a, b) =>
        a.class_name.localeCompare(b.class_name, "pt-BR") ||
        a.discipline_name.localeCompare(b.discipline_name, "pt-BR"),
    );
  }

  return byTeacher;
}

function attachWorkloads(
  teachers: TeacherWithDisciplines[],
  related: RelatedData,
): TeacherWorkload[] {
  const byTeacher = buildAssignments(related);

  return teachers.map((teacher) => {
    const assignments = byTeacher.get(teacher.id) ?? [];
    const assigned = assignments.reduce(
      (total, assignment) => total + assignment.weekly_periods,
      0,
    );

    return {
      ...teacher,
      assignments,
      assigned_periods: assigned,
      balance: teacher.weekly_teaching_periods - assigned,
      overloaded: assigned > teacher.weekly_teaching_periods,
    };
  });
}

async function loadRelatedData(): Promise<DataResult<RelatedData>> {
  const supabase = await createClient();

  const [classesResult, linksResult, disciplinesResult] = await Promise.all([
    supabase.from("classes").select("*"),
    supabase.from("class_disciplines").select("*"),
    supabase.from("disciplines").select("*"),
  ]);

  if (classesResult.error) {
    console.error("Erro ao carregar turmas das cargas:", classesResult.error.message);
    return { data: null, error: "Não foi possível carregar as turmas." };
  }

  if (linksResult.error) {
    console.error(
      "Erro ao carregar a grade das turmas:",
      linksResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar os períodos atribuídos." };
  }

  if (disciplinesResult.error) {
    console.error(
      "Erro ao carregar disciplinas das cargas:",
      disciplinesResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar as disciplinas." };
  }

  return {
    data: {
      classes: classesResult.data ?? [],
      links: linksResult.data ?? [],
      disciplines: disciplinesResult.data ?? [],
    },
    error: null,
  };
}

export async function listWorkloads(): Promise<
  DataResult<TeacherWorkload[]>
> {
  const [teachers, related] = await Promise.all([
    listTeachers(),
    loadRelatedData(),
  ]);

  if (teachers.error) {
    return { data: null, error: teachers.error };
  }

  if (related.error || !related.data) {
    return {
      data: null,
      error: related.error ?? "Não foi possível carregar as cargas horárias.",
    };
  }

  return {
    data: attachWorkloads(teachers.data ?? [], related.data),
    error: null,
  };
}

export async function getWorkload(
  id: string,
): Promise<DataResult<TeacherWorkload | null>> {
  const supabase = await createClient();

  const [teacherResult, linksResult] = await Promise.all([
    getTeacher(id),
    supabase.from("class_disciplines").select("*").eq("teacher_id", id),
  ]);

  if (teacherResult.error) {
    return { data: null, error: teacherResult.error };
  }

  if (!teacherResult.data) {
    return { data: null, error: null };
  }

  if (linksResult.error) {
    console.error(
      "Erro ao carregar períodos atribuídos:",
      linksResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar os períodos atribuídos." };
  }

  const links = linksResult.data ?? [];
  const classIds = [...new Set(links.map((link) => link.class_id))];
  const disciplineIds = [...new Set(links.map((link) => link.discipline_id))];

  const [classesResult, disciplinesResult] = await Promise.all([
    classIds.length > 0
      ? supabase.from("classes").select("*").in("id", classIds)
      : Promise.resolve({ data: [] as ClassRow[], error: null }),
    disciplineIds.length > 0
      ? supabase.from("disciplines").select("*").in("id", disciplineIds)
      : Promise.resolve({ data: [] as DisciplineRow[], error: null }),
  ]);

  if (classesResult.error || disciplinesResult.error) {
    console.error(
      "Erro ao carregar dados das atribuições:",
      classesResult.error?.message ?? disciplinesResult.error?.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar as turmas e disciplinas atribuídas.",
    };
  }

  const [workload] = attachWorkloads([teacherResult.data], {
    classes: classesResult.data ?? [],
    links,
    disciplines: disciplinesResult.data ?? [],
  });

  return { data: workload, error: null };
}
