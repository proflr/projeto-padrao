import type { TeacherWithDisciplines } from "@/lib/data/teachers";

export type TeacherOption = {
  id: string;
  name: string;
  inactive: boolean;
};

/**
 * Agrupa professores por disciplina habilitada. Por padrão só entram
 * professores ativos; professores inativos continuam disponíveis quando já
 * estão atribuídos à turma (para não perder o vínculo em uma edição).
 */
export function buildTeacherOptions(
  teachers: TeacherWithDisciplines[],
  assignedTeacherIds: Set<string> = new Set(),
): Record<string, TeacherOption[]> {
  const map: Record<string, TeacherOption[]> = {};

  for (const teacher of teachers) {
    const allowed =
      teacher.status === "active" || assignedTeacherIds.has(teacher.id);

    if (!allowed) continue;

    for (const discipline of teacher.disciplines) {
      const list = map[discipline.id] ?? [];
      list.push({
        id: teacher.id,
        name: teacher.full_name,
        inactive: teacher.status !== "active",
      });
      map[discipline.id] = list;
    }
  }

  for (const list of Object.values(map)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  return map;
}
