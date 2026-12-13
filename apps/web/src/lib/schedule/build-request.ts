import type {
  ScheduleContext,
  TeacherAvailabilityInfo,
} from "@/lib/data/schedule";
import type { ScheduleEntryRow } from "@/lib/types/database";

/**
 * Contrato JSON do motor Python (engine/horaria/models.py). Mantido à mão para
 * que o frontend não dependa de geração de código do serviço.
 */
export interface EngineAvailabilitySlot {
  weekday: number;
  period: number;
  kind: "preferred" | "unavailable";
}

export interface EngineTeacher {
  id: string;
  name: string;
  teaching_periods: number;
  planning_periods: number;
  availability: EngineAvailabilitySlot[];
}

export interface EngineDiscipline {
  id: string;
  name: string;
  requires_environment: boolean;
  allows_consecutive: boolean;
}

export interface EngineClassDiscipline {
  discipline_id: string;
  teacher_id: string | null;
  weekly_periods: number;
}

export interface EngineClass {
  id: string;
  name: string;
  student_count: number | null;
  days: number[];
  periods_per_day: number;
  disciplines: EngineClassDiscipline[];
}

export interface EngineEnvironment {
  id: string;
  name: string;
  capacity: number | null;
  discipline_ids: string[];
  teacher_ids: string[];
  class_ids: string[];
  blocked: { weekday: number; period: number }[];
}

export interface EnginePlanningCategory {
  id: string;
  key: string;
  requires_presence: boolean;
  allowed_weekdays: number[];
  allowed_periods: number[];
}

export interface EngineFixedAssignment {
  kind: "lesson" | "planning";
  class_id: string | null;
  discipline_id: string | null;
  teacher_id: string | null;
  environment_id: string | null;
  planning_category_id: string | null;
  weekday: number;
  period: number;
}

export interface EngineSolveRequest {
  days: number[];
  periods_per_day: number;
  teachers: EngineTeacher[];
  disciplines: EngineDiscipline[];
  classes: EngineClass[];
  environments: EngineEnvironment[];
  planning_categories: EnginePlanningCategory[];
  fixed: EngineFixedAssignment[];
  time_limit_seconds: number;
  random_seed: number;
}

export interface EngineLesson {
  class_id: string;
  discipline_id: string;
  teacher_id: string | null;
  environment_id: string | null;
  weekday: number;
  period: number;
}

export interface EnginePlanning {
  teacher_id: string;
  planning_category_id: string | null;
  weekday: number;
  period: number;
}

export interface EngineSolveResult {
  status: "optimal" | "feasible" | "infeasible" | "unknown";
  message: string;
  lessons: EngineLesson[];
  planning: EnginePlanning[];
  stats: Record<string, number>;
  diagnostics: string[];
  preferences_met: number;
  preferences_total: number;
}

export type ScheduleMode = "complete" | "partial";

function availabilitySlots(
  info: TeacherAvailabilityInfo | undefined,
): EngineAvailabilitySlot[] {
  if (!info) return [];

  const approved = info.submission?.status === "approved";

  return info.slots
    .filter((slot) => slot.kind === "unavailable" || approved)
    .map((slot) => ({
      weekday: slot.weekday,
      period: slot.period,
      kind: slot.kind,
    }));
}

export function toFixedAssignments(
  entries: ScheduleEntryRow[],
): EngineFixedAssignment[] {
  return entries
    .filter((entry) => entry.kind === "lesson" || entry.kind === "planning")
    .map((entry) => ({
      kind: entry.kind,
      class_id: entry.class_id,
      discipline_id: entry.discipline_id,
      teacher_id: entry.teacher_id,
      environment_id: entry.environment_id,
      planning_category_id: entry.planning_category_id,
      weekday: entry.weekday,
      period: entry.period,
    }));
}

/**
 * Monta o problema enviado ao motor a partir dos dados reais do banco.
 * Nenhum horário é inventado: tudo vem dos cadastros e da grade das turmas.
 */
export function buildSolveRequest({
  context,
  mode,
  fixedEntries = [],
  timeLimitSeconds = 30,
}: {
  context: ScheduleContext;
  mode: ScheduleMode;
  fixedEntries?: ScheduleEntryRow[];
  timeLimitSeconds?: number;
}): EngineSolveRequest {
  const { settings } = context;
  const weekdays = settings.active_weekdays;

  return {
    days: weekdays,
    periods_per_day: settings.periods_per_day,
    teachers: context.teachers.map((teacher) => ({
      id: teacher.id,
      name: teacher.full_name,
      teaching_periods: teacher.weekly_teaching_periods,
      planning_periods: teacher.weekly_planning_periods,
      availability: availabilitySlots(context.availability[teacher.id]),
    })),
    disciplines: context.disciplines.map((discipline) => ({
      id: discipline.id,
      name: discipline.name,
      requires_environment: discipline.requires_environment,
      allows_consecutive: discipline.allows_consecutive,
    })),
    classes: context.classes
      .filter((schoolClass) => schoolClass.status === "active")
      .map((schoolClass) => ({
        id: schoolClass.id,
        name: schoolClass.name,
        student_count: schoolClass.student_count,
        days: weekdays.slice(0, schoolClass.days_per_week),
        periods_per_day: schoolClass.periods_per_day,
        disciplines: schoolClass.disciplines.map((item) => ({
          discipline_id: item.discipline.id,
          teacher_id: item.teacher?.id ?? null,
          weekly_periods: item.weekly_periods,
        })),
      })),
    environments: context.environments
      .filter((environment) => environment.status === "active")
      .map((environment) => ({
        id: environment.id,
        name: environment.name,
        capacity: environment.capacity,
        discipline_ids: environment.discipline_ids,
        teacher_ids: environment.teacher_ids,
        class_ids: environment.class_ids,
        blocked: environment.blocks.map((block) => ({
          weekday: block.weekday,
          period: block.period,
        })),
      })),
    planning_categories: context.planningCategories
      .filter((category) => category.status === "active")
      .map((category) => ({
        id: category.id,
        key: category.key,
        requires_presence: category.requires_presence,
        allowed_weekdays: category.allowed_weekdays,
        allowed_periods: category.allowed_periods,
      })),
    fixed: mode === "partial" ? toFixedAssignments(fixedEntries) : [],
    time_limit_seconds: timeLimitSeconds,
    random_seed: 42,
  };
}
