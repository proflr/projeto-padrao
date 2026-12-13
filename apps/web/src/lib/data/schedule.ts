import "server-only";

import { listClasses, type ClassWithDisciplines } from "@/lib/data/classes";
import { listDisciplines } from "@/lib/data/disciplines";
import { listEnvironments, type EnvironmentWithLinks } from "@/lib/data/environments";
import { listPlanningCategories } from "@/lib/data/planning";
import type { DataResult } from "@/lib/data/profiles";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers, type TeacherWithDisciplines } from "@/lib/data/teachers";
import { createClient } from "@/lib/supabase/server";
import type {
  AvailabilitySlotRow,
  AvailabilitySubmissionRow,
  ClassRow,
  DisciplineRow,
  EnvironmentRow,
  PlanningCategoryRow,
  ScheduleEntryRow,
  ScheduleVersionRow,
  SchoolSettingsRow,
  TeacherRow,
} from "@/lib/types/database";

export type TeacherAvailabilityInfo = {
  submission: AvailabilitySubmissionRow | null;
  slots: AvailabilitySlotRow[];
};

export type ScheduleContext = {
  settings: SchoolSettingsRow;
  teachers: TeacherWithDisciplines[];
  classes: ClassWithDisciplines[];
  disciplines: DisciplineRow[];
  environments: EnvironmentWithLinks[];
  planningCategories: PlanningCategoryRow[];
  availability: Record<string, TeacherAvailabilityInfo>;
};

export type ScheduleVersionDetail = {
  version: ScheduleVersionRow;
  entries: ScheduleEntryRow[];
  classes: ClassRow[];
  disciplines: DisciplineRow[];
  teachers: Pick<TeacherRow, "id" | "full_name">[];
  environments: EnvironmentRow[];
  planningCategories: PlanningCategoryRow[];
};

async function loadAvailability(): Promise<
  DataResult<Record<string, TeacherAvailabilityInfo>>
> {
  const supabase = await createClient();

  const [submissions, slots] = await Promise.all([
    supabase.from("availability_submissions").select("*"),
    supabase.from("availability_slots").select("*"),
  ]);

  if (submissions.error) {
    console.error(
      "Erro ao carregar disponibilidades para o motor:",
      submissions.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar as disponibilidades.",
    };
  }

  if (slots.error) {
    console.error(
      "Erro ao carregar períodos das disponibilidades para o motor:",
      slots.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os períodos das disponibilidades.",
    };
  }

  const slotsBySubmission = new Map<string, AvailabilitySlotRow[]>();
  for (const slot of slots.data ?? []) {
    const current = slotsBySubmission.get(slot.submission_id) ?? [];
    current.push(slot);
    slotsBySubmission.set(slot.submission_id, current);
  }

  const result: Record<string, TeacherAvailabilityInfo> = {};

  for (const submission of submissions.data ?? []) {
    result[submission.teacher_id] = {
      submission,
      slots: slotsBySubmission.get(submission.id) ?? [],
    };
  }

  return { data: result, error: null };
}

/** Carrega tudo o que o motor precisa para montar a grade da escola. */
export async function getScheduleContext(): Promise<DataResult<ScheduleContext>> {
  const [
    settings,
    teachers,
    classes,
    disciplines,
    environments,
    planningCategories,
    availability,
  ] = await Promise.all([
    getSchoolSettings(),
    listTeachers(),
    listClasses(),
    listDisciplines(),
    listEnvironments(),
    listPlanningCategories(),
    loadAvailability(),
  ]);

  const error =
    settings.error ??
    teachers.error ??
    classes.error ??
    disciplines.error ??
    environments.error ??
    planningCategories.error ??
    availability.error;

  if (error || !settings.data || !availability.data) {
    return {
      data: null,
      error: error ?? "Não foi possível carregar os dados da montagem.",
    };
  }

  return {
    data: {
      settings: settings.data,
      teachers: teachers.data ?? [],
      classes: classes.data ?? [],
      disciplines: disciplines.data ?? [],
      environments: environments.data ?? [],
      planningCategories: planningCategories.data ?? [],
      availability: availability.data,
    },
    error: null,
  };
}

export async function listScheduleVersions(
  limit = 20,
): Promise<DataResult<ScheduleVersionRow[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("schedule_versions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Erro ao listar versões de horário:", error.message);
    return { data: null, error: "Não foi possível carregar as versões." };
  }

  return { data: data ?? [], error: null };
}

export async function getScheduleVersion(
  id: string,
): Promise<DataResult<ScheduleVersionDetail | null>> {
  const supabase = await createClient();

  const { data: version, error } = await supabase
    .from("schedule_versions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar versão de horário:", error.message);
    return { data: null, error: "Não foi possível carregar a versão." };
  }

  if (!version) {
    return { data: null, error: null };
  }

  const [
    entries,
    classes,
    disciplines,
    teachers,
    environments,
    planningCategories,
  ] = await Promise.all([
    supabase
      .from("schedule_entries")
      .select("*")
      .eq("version_id", id)
      .order("weekday", { ascending: true })
      .order("period", { ascending: true }),
    supabase.from("classes").select("*").order("name", { ascending: true }),
    supabase.from("disciplines").select("*"),
    supabase.rpc("teacher_names"),
    supabase.from("environments").select("*"),
    supabase.from("planning_categories").select("*"),
  ]);

  const firstError =
    entries.error ??
    classes.error ??
    disciplines.error ??
    teachers.error ??
    environments.error ??
    planningCategories.error;

  if (firstError) {
    console.error(
      "Erro ao carregar dados da versão de horário:",
      firstError.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar a versão completa.",
    };
  }

  return {
    data: {
      version,
      entries: entries.data ?? [],
      classes: classes.data ?? [],
      disciplines: disciplines.data ?? [],
      teachers: teachers.data ?? [],
      environments: environments.data ?? [],
      planningCategories: planningCategories.data ?? [],
    },
    error: null,
  };
}

/** Versão aprovada atualmente em vigor, se existir. */
export async function getApprovedScheduleVersion(): Promise<
  DataResult<ScheduleVersionRow | null>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("schedule_versions")
    .select("*")
    .eq("status", "approved")
    .order("approved_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Erro ao carregar versão aprovada:", error.message);
    return { data: null, error: "Não foi possível carregar a versão aprovada." };
  }

  return { data, error: null };
}
