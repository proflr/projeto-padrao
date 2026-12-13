import type { ScheduleContext } from "@/lib/data/schedule";
import {
  AVAILABILITY_STATUS_LABELS,
} from "@/lib/availability-status";
import type {
  ScheduleEntryRow,
  ScheduleVersionRow,
} from "@/lib/types/database";
import { WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export type ConflictSeverity = "critical" | "warning" | "info";

export type ScheduleConflict = {
  id: string;
  type: string;
  severity: ConflictSeverity;
  description: string;
  suggestion: string;
  entryId?: string;
  teacher?: string;
  className?: string;
  discipline?: string;
  environment?: string;
  weekday?: number;
  period?: number;
};

export const SEVERITY_LABELS: Record<ConflictSeverity, string> = {
  critical: "Crítico",
  warning: "Aviso",
  info: "Informativo",
};

export const SEVERITY_ORDER: Record<ConflictSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

function slotLabel(weekday: number, period: number) {
  return `${WEEKDAY_SHORT_LABELS[weekday] ?? weekday}, ${period}º período`;
}

/**
 * Conflitos dos cadastros: problemas que existem antes mesmo de montar.
 */
export function detectContextConflicts(
  context: ScheduleContext,
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const activeClasses = context.classes.filter(
    (schoolClass) => schoolClass.status === "active",
  );
  const activeTeachers = context.teachers.filter(
    (teacher) => teacher.status === "active",
  );
  const weeklySlots =
    context.settings.active_weekdays.length * context.settings.periods_per_day;

  for (const schoolClass of activeClasses) {
    if (schoolClass.disciplines.length === 0) {
      conflicts.push({
        id: `context:class-without-grade:${schoolClass.id}`,
        type: "Turma sem grade",
        severity: "warning",
        className: schoolClass.name,
        description: `A turma ${schoolClass.name} não tem disciplinas distribuídas.`,
        suggestion:
          "Abra a turma e distribua os períodos por disciplina até fechar a capacidade.",
      });
      continue;
    }

    if (schoolClass.allocated_periods !== schoolClass.weekly_capacity) {
      const over = schoolClass.allocated_periods > schoolClass.weekly_capacity;

      conflicts.push({
        id: `context:class-capacity:${schoolClass.id}`,
        type: over ? "Turma acima da capacidade" : "Grade da turma incompleta",
        severity: over ? "critical" : "warning",
        className: schoolClass.name,
        description: `A turma ${schoolClass.name} tem ${schoolClass.allocated_periods} de ${schoolClass.weekly_capacity} períodos distribuídos.`,
        suggestion:
          "Ajuste a grade da turma para que a soma feche exatamente a capacidade semanal.",
      });
    }

    for (const item of schoolClass.disciplines) {
      if (!item.teacher) {
        conflicts.push({
          id: `context:class-teacher:${schoolClass.id}:${item.discipline.id}`,
          type: "Disciplina sem professor",
          severity: "warning",
          className: schoolClass.name,
          discipline: item.discipline.name,
          description: `${item.discipline.name} em ${schoolClass.name} está sem professor responsável.`,
          suggestion:
            "Atribua um professor habilitado na grade da turma.",
        });
      }

      if (!item.discipline.requires_environment) continue;

      const eligible = context.environments.filter(
        (environment) =>
          environment.status === "active" &&
          environment.discipline_ids.includes(item.discipline.id) &&
          environment.class_ids.includes(schoolClass.id) &&
          (!item.teacher ||
            environment.teacher_ids.includes(item.teacher.id)),
      );

      if (eligible.length === 0) {
        conflicts.push({
          id: `context:class-environment:${schoolClass.id}:${item.discipline.id}`,
          type: "Disciplina exige ambiente",
          severity: "warning",
          className: schoolClass.name,
          discipline: item.discipline.name,
          description: `${item.discipline.name} exige ambiente, mas nenhum espaço autoriza esta turma${item.teacher ? " e este professor" : ""}.`,
          suggestion:
            "Cadastre ou autorize um laboratório para a disciplina, a turma e o professor.",
        });
      }
    }
  }

  const assignedByTeacher = new Map<string, number>();
  for (const schoolClass of activeClasses) {
    for (const item of schoolClass.disciplines) {
      if (!item.teacher) continue;
      assignedByTeacher.set(
        item.teacher.id,
        (assignedByTeacher.get(item.teacher.id) ?? 0) + item.weekly_periods,
      );
    }
  }

  for (const teacher of activeTeachers) {
    const assigned = assignedByTeacher.get(teacher.id) ?? 0;

    if (assigned > teacher.weekly_teaching_periods) {
      conflicts.push({
        id: `context:teacher-overload:${teacher.id}`,
        type: "Carga horária excedida",
        severity: "critical",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${assigned} períodos atribuídos em turmas, acima dos ${teacher.weekly_teaching_periods} cadastrados.`,
        suggestion:
          "Redistribua as turmas ou aumente a regência em Cargas horárias.",
      });
    } else if (
      assigned < teacher.weekly_teaching_periods &&
      teacher.weekly_teaching_periods > 0
    ) {
      conflicts.push({
        id: `context:teacher-underload:${teacher.id}`,
        type: "Carga horária incompleta",
        severity: "warning",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${assigned} de ${teacher.weekly_teaching_periods} períodos de regência atribuídos.`,
        suggestion:
          "Atribua as turmas restantes ou ajuste a carga cadastrada.",
      });
    }

    const total = teacher.weekly_teaching_periods + teacher.weekly_planning_periods;
    if (total > weeklySlots) {
      conflicts.push({
        id: `context:teacher-week:${teacher.id}`,
        type: "Carga acima da semana",
        severity: "warning",
        teacher: teacher.full_name,
        description: `${teacher.full_name} soma ${total} períodos (regência + planejamento) em uma semana de ${weeklySlots}.`,
        suggestion:
          "Revise a carga: períodos de 50 minutos não são arredondados.",
      });
    }

    const availability = context.availability[teacher.id]?.submission;

    if (!availability) {
      conflicts.push({
        id: `context:teacher-availability-missing:${teacher.id}`,
        type: "Disponibilidade não informada",
        severity: "info",
        teacher: teacher.full_name,
        description: `${teacher.full_name} ainda não informou a disponibilidade semanal.`,
        suggestion:
          "Peça ao professor para enviar a disponibilidade no portal.",
      });
    } else if (availability.status !== "approved") {
      conflicts.push({
        id: `context:teacher-availability-pending:${teacher.id}`,
        type: "Disponibilidade pendente",
        severity: "info",
        teacher: teacher.full_name,
        description: `${teacher.full_name} está com a disponibilidade em "${AVAILABILITY_STATUS_LABELS[availability.status]}".`,
        suggestion:
          "Analise a disponibilidade na janela Disponibilidades.",
      });
    }
  }

  return conflicts;
}

/**
 * Conflitos de uma versão de horário contra os cadastros e a grade das turmas.
 * Também funciona como conferência de uma versão já aprovada: se a
 * disponibilidade mudou depois, o detector mostra.
 */
export function detectVersionConflicts({
  version,
  entries,
  context,
}: {
  version: ScheduleVersionRow;
  entries: ScheduleEntryRow[];
  context: ScheduleContext;
}): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];

  const classesById = new Map(context.classes.map((item) => [item.id, item]));
  const teachersById = new Map(
    context.teachers.map((item) => [item.id, item]),
  );
  const disciplinesById = new Map(
    context.disciplines.map((item) => [item.id, item]),
  );
  const environmentsById = new Map(
    context.environments.map((item) => [item.id, item]),
  );
  const categoriesById = new Map(
    context.planningCategories.map((item) => [item.id, item]),
  );

  const lessons = entries.filter((entry) => entry.kind === "lesson");
  const planning = entries.filter((entry) => entry.kind === "planning");
  const approved = version.status === "approved";
  const missingSeverity: ConflictSeverity = approved ? "critical" : "warning";

  if (entries.length === 0) {
    conflicts.push({
      id: `version:empty:${version.id}`,
      type: "Versão vazia",
      severity: "warning",
      description: "A versão não tem aulas nem planejamentos.",
      suggestion: "Monte os horários novamente ou descarte esta versão.",
    });
  }

  // Grade da turma versus aulas da versão
  const lessonsByClassDiscipline = new Map<string, number>();
  for (const entry of lessons) {
    if (!entry.class_id || !entry.discipline_id) continue;
    const key = `${entry.class_id}:${entry.discipline_id}`;
    lessonsByClassDiscipline.set(
      key,
      (lessonsByClassDiscipline.get(key) ?? 0) + 1,
    );
  }

  for (const schoolClass of context.classes) {
    const grade = new Map(
      schoolClass.disciplines.map((item) => [
        item.discipline.id,
        { periods: item.weekly_periods, teacherId: item.teacher?.id ?? null },
      ]),
    );

    for (const [disciplineId, item] of grade) {
      const assigned =
        lessonsByClassDiscipline.get(`${schoolClass.id}:${disciplineId}`) ?? 0;
      const discipline = disciplinesById.get(disciplineId)?.name ?? "Disciplina";

      if (assigned < item.periods) {
        conflicts.push({
          id: `version:missing:${schoolClass.id}:${disciplineId}`,
          type: "Aulas obrigatórias não distribuídas",
          severity: missingSeverity,
          className: schoolClass.name,
          discipline,
          description: `Faltam ${item.periods - assigned} aula(s) de ${discipline} em ${schoolClass.name} (${assigned} de ${item.periods}).`,
          suggestion:
            "Gere novamente a montagem ou complete a grade manualmente.",
        });
      } else if (assigned > item.periods) {
        conflicts.push({
          id: `version:excess:${schoolClass.id}:${disciplineId}`,
          type: "Aulas acima da grade",
          severity: "warning",
          className: schoolClass.name,
          discipline,
          description: `${assigned - item.periods} aula(s) de ${discipline} em ${schoolClass.name} acima do planejado (${item.periods}).`,
          suggestion: "Revise a grade da turma antes de aprovar.",
        });
      }
    }

    for (const key of lessonsByClassDiscipline.keys()) {
      const [classId, disciplineId] = key.split(":");
      if (classId !== schoolClass.id || grade.has(disciplineId)) continue;

      conflicts.push({
        id: `version:outside-grade:${classId}:${disciplineId}`,
        type: "Aula fora da grade da turma",
        severity: "warning",
        className: schoolClass.name,
        discipline: disciplinesById.get(disciplineId)?.name ?? "Disciplina",
        description: `Há aulas de uma disciplina que não está na grade de ${schoolClass.name}.`,
        suggestion: "Inclua a disciplina na turma ou remova a aula.",
      });
    }
  }

  // Entradas: duplicidade defensiva, disponibilidade, ambiente e categoria
  const classSlots = new Map<string, ScheduleEntryRow>();
  const teacherSlots = new Map<string, ScheduleEntryRow>();
  const environmentSlots = new Map<string, ScheduleEntryRow>();

  for (const entry of entries) {
    const slot = `${entry.weekday}-${entry.period}`;
    const teacher = entry.teacher_id
      ? teachersById.get(entry.teacher_id)
      : undefined;
    const schoolClass = entry.class_id
      ? classesById.get(entry.class_id)
      : undefined;
    const discipline = entry.discipline_id
      ? disciplinesById.get(entry.discipline_id)
      : undefined;
    const environment = entry.environment_id
      ? environmentsById.get(entry.environment_id)
      : undefined;

    if (entry.class_id) {
      const key = `${entry.class_id}:${slot}`;
      if (classSlots.has(key)) {
        conflicts.push({
          id: `version:duplicate-class:${key}`,
          type: "Turma com duas aulas no mesmo período",
          severity: "critical",
          className: schoolClass?.name,
          weekday: entry.weekday,
          period: entry.period,
          description: `${schoolClass?.name ?? "Turma"} tem mais de uma atividade em ${slotLabel(entry.weekday, entry.period)}.`,
          suggestion: "Mova ou remova uma das atividades.",
        });
      } else {
        classSlots.set(key, entry);
      }
    }

    if (entry.teacher_id) {
      const key = `${entry.teacher_id}:${slot}`;
      if (teacherSlots.has(key)) {
        conflicts.push({
          id: `version:duplicate-teacher:${key}`,
          type: "Professor em dois lugares no mesmo período",
          severity: "critical",
          teacher: teacher?.full_name,
          weekday: entry.weekday,
          period: entry.period,
          description: `${teacher?.full_name ?? "Professor"} aparece em mais de uma atividade em ${slotLabel(entry.weekday, entry.period)}.`,
          suggestion: "Mova uma das atividades para outro período.",
        });
      } else {
        teacherSlots.set(key, entry);
      }

      const unavailable = context.availability[
        entry.teacher_id
      ]?.slots.some(
        (item) =>
          item.weekday === entry.weekday &&
          item.period === entry.period &&
          item.kind === "unavailable",
      );

      if (unavailable) {
        conflicts.push({
          id: `version:unavailable:${entry.id}`,
          type: "Indisponibilidade desrespeitada",
          severity: "critical",
          entryId: entry.id,
          teacher: teacher?.full_name,
          className: schoolClass?.name,
          discipline: discipline?.name,
          weekday: entry.weekday,
          period: entry.period,
          description: `${teacher?.full_name ?? "Professor"} está alocado em período marcado como indisponível (${slotLabel(entry.weekday, entry.period)}).`,
          suggestion:
            "Mova a atividade ou peça ao professor uma nova disponibilidade.",
        });
      }
    }

    if (entry.environment_id) {
      const key = `${entry.environment_id}:${slot}`;
      if (environmentSlots.has(key)) {
        conflicts.push({
          id: `version:duplicate-environment:${key}`,
          type: "Ambiente em uso simultâneo",
          severity: "critical",
          environment: environment?.name,
          weekday: entry.weekday,
          period: entry.period,
          description: `${environment?.name ?? "Ambiente"} recebe duas atividades em ${slotLabel(entry.weekday, entry.period)}.`,
          suggestion: "Mova uma das atividades para outro período ou ambiente.",
        });
      } else {
        environmentSlots.set(key, entry);
      }

      if (environment) {
        const blocked = environment.blocks.some(
          (block) =>
            block.weekday === entry.weekday && block.period === entry.period,
        );

        if (blocked) {
          conflicts.push({
            id: `version:environment-block:${entry.id}`,
            type: "Ambiente bloqueado",
            severity: "warning",
            entryId: entry.id,
            environment: environment.name,
            weekday: entry.weekday,
            period: entry.period,
            description: `${environment.name} está bloqueado em ${slotLabel(entry.weekday, entry.period)}.`,
            suggestion: "Mova a atividade ou libere o período no ambiente.",
          });
        }

        if (
          entry.discipline_id &&
          !environment.discipline_ids.includes(entry.discipline_id)
        ) {
          conflicts.push({
            id: `version:environment-discipline:${entry.id}`,
            type: "Ambiente incompatível",
            severity: "warning",
            entryId: entry.id,
            environment: environment.name,
            discipline: discipline?.name,
            description: `${environment.name} não é elegível para ${discipline?.name ?? "a disciplina"}.`,
            suggestion: "Ajuste os vínculos do ambiente ou mova a aula.",
          });
        }

        if (
          entry.teacher_id &&
          !environment.teacher_ids.includes(entry.teacher_id)
        ) {
          conflicts.push({
            id: `version:environment-teacher:${entry.id}`,
            type: "Professor não autorizado no ambiente",
            severity: "warning",
            entryId: entry.id,
            environment: environment.name,
            teacher: teacher?.full_name,
            description: `${teacher?.full_name ?? "Professor"} não está autorizado em ${environment.name}.`,
            suggestion: "Autorize o professor no ambiente ou mova a aula.",
          });
        }

        if (
          entry.class_id &&
          !environment.class_ids.includes(entry.class_id)
        ) {
          conflicts.push({
            id: `version:environment-class:${entry.id}`,
            type: "Turma não autorizada no ambiente",
            severity: "warning",
            entryId: entry.id,
            environment: environment.name,
            className: schoolClass?.name,
            description: `${schoolClass?.name ?? "Turma"} não está autorizada em ${environment.name}.`,
            suggestion: "Autorize a turma no ambiente ou mova a aula.",
          });
        }
      }
    }

    if (entry.kind === "planning" && entry.planning_category_id) {
      const category = categoriesById.get(entry.planning_category_id);

      if (
        category &&
        (!category.allowed_weekdays.includes(entry.weekday) ||
          !category.allowed_periods.includes(entry.period))
      ) {
        conflicts.push({
          id: `version:planning-rule:${entry.id}`,
          type: "Planejamento fora das regras",
          severity: "warning",
          entryId: entry.id,
          teacher: teacher?.full_name,
          weekday: entry.weekday,
          period: entry.period,
          description: `${category.name} foi alocado em período não permitido (${slotLabel(entry.weekday, entry.period)}).`,
          suggestion: "Mova o planejamento ou ajuste as regras da categoria.",
        });
      }
    }

    if (entry.kind === "lesson" && !entry.teacher_id) {
      conflicts.push({
        id: `version:lesson-teacher:${entry.id}`,
        type: "Aula sem professor",
        severity: "warning",
        entryId: entry.id,
        className: schoolClass?.name,
        discipline: discipline?.name,
        weekday: entry.weekday,
        period: entry.period,
        description: `Aula de ${discipline?.name ?? "disciplina"} em ${schoolClass?.name ?? "turma"} sem professor responsável.`,
        suggestion: "Atribua o professor na grade da turma e monte novamente.",
      });
    }
  }

  // Carga de regência e planejamento na versão
  const lessonsByTeacher = new Map<string, number>();
  for (const entry of lessons) {
    if (!entry.teacher_id) continue;
    lessonsByTeacher.set(
      entry.teacher_id,
      (lessonsByTeacher.get(entry.teacher_id) ?? 0) + 1,
    );
  }

  const planningByTeacher = new Map<string, number>();
  for (const entry of planning) {
    if (!entry.teacher_id) continue;
    planningByTeacher.set(
      entry.teacher_id,
      (planningByTeacher.get(entry.teacher_id) ?? 0) + 1,
    );
  }

  for (const teacher of context.teachers) {
    if (teacher.status !== "active") continue;

    const assigned = lessonsByTeacher.get(teacher.id) ?? 0;

    if (assigned > teacher.weekly_teaching_periods) {
      conflicts.push({
        id: `version:teacher-overload:${teacher.id}`,
        type: "Carga excedida na versão",
        severity: "critical",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${assigned} aulas na versão, acima dos ${teacher.weekly_teaching_periods} períodos de regência.`,
        suggestion: "Reduza aulas ou aumente a carga antes de aprovar.",
      });
    } else if (
      assigned < teacher.weekly_teaching_periods &&
      teacher.weekly_teaching_periods > 0
    ) {
      conflicts.push({
        id: `version:teacher-underload:${teacher.id}`,
        type: "Carga incompleta na versão",
        severity: "warning",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${assigned} de ${teacher.weekly_teaching_periods} períodos de regência nesta versão.`,
        suggestion: "Complete a montagem antes de aprovar.",
      });
    }

    const planned = planningByTeacher.get(teacher.id) ?? 0;

    if (planned < teacher.weekly_planning_periods) {
      conflicts.push({
        id: `version:planning-missing:${teacher.id}`,
        type: "Planejamento não organizado",
        severity: "warning",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${planned} de ${teacher.weekly_planning_periods} períodos de planejamento organizados.`,
        suggestion:
          "Ajuste o planejamento nas categorias da grade individual.",
      });
    } else if (planned > teacher.weekly_planning_periods) {
      conflicts.push({
        id: `version:planning-excess:${teacher.id}`,
        type: "Planejamento excedido",
        severity: "warning",
        teacher: teacher.full_name,
        description: `${teacher.full_name} tem ${planned} planejamentos para ${teacher.weekly_planning_periods} períodos cadastrados.`,
        suggestion: "Remova o excesso ou ajuste a carga de planejamento.",
      });
    }
  }

  return conflicts;
}
