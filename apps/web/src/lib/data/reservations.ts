import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { getSchoolSettings } from "@/lib/data/settings";
import { createClient } from "@/lib/supabase/server";
import type {
  ClassRow,
  EnvironmentReservationRow,
  EnvironmentRow,
  SchoolSettingsRow,
  TeacherRow,
} from "@/lib/types/database";

export type ReservationDetail = EnvironmentReservationRow & {
  environment_name: string;
  teacher_name: string;
  class_name: string | null;
};

export type ReservationContext = {
  settings: SchoolSettingsRow;
  environments: EnvironmentRow[];
  teachers: TeacherRow[];
  classes: ClassRow[];
  ownTeacher: TeacherRow | null;
};

export async function getReservationContext(
  profileId: string,
): Promise<DataResult<ReservationContext>> {
  const supabase = await createClient();

  const [settings, environments, teachers, classes] = await Promise.all([
    getSchoolSettings(),
    supabase
      .from("environments")
      .select("*")
      .eq("status", "active")
      .order("name", { ascending: true }),
    supabase
      .from("teachers")
      .select("*")
      .eq("status", "active")
      .order("full_name", { ascending: true }),
    supabase
      .from("classes")
      .select("*")
      .eq("status", "active")
      .order("name", { ascending: true }),
  ]);

  const error =
    settings.error ??
    environments.error ??
    teachers.error ??
    classes.error;

  if (error || !settings.data) {
    console.error(
      "Erro ao carregar contexto de reservas:",
      typeof error === "string" ? error : error?.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os dados das reservas.",
    };
  }

  return {
    data: {
      settings: settings.data,
      environments: environments.data ?? [],
      teachers: teachers.data ?? [],
      classes: classes.data ?? [],
      ownTeacher:
        (teachers.data ?? []).find(
          (teacher) => teacher.profile_id === profileId,
        ) ?? null,
    },
    error: null,
  };
}

export async function listReservations(filters: {
  environmentId?: string;
  teacherId?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<DataResult<ReservationDetail[]>> {
  const supabase = await createClient();

  let query = supabase
    .from("environment_reservations")
    .select("*")
    .order("reservation_date", { ascending: true })
    .order("period", { ascending: true })
    .limit(filters.limit ?? 200);

  if (filters.environmentId) {
    query = query.eq("environment_id", filters.environmentId);
  }
  if (filters.teacherId) {
    query = query.eq("teacher_id", filters.teacherId);
  }
  if (filters.from) {
    query = query.gte("reservation_date", filters.from);
  }
  if (filters.to) {
    query = query.lte("reservation_date", filters.to);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Erro ao listar reservas:", error.message);
    return { data: null, error: "Não foi possível carregar as reservas." };
  }

  const [environments, teachers, classes] = await Promise.all([
    supabase.from("environments").select("id, name"),
    supabase.from("teachers").select("id, full_name"),
    supabase.from("classes").select("id, name"),
  ]);

  const environmentNames = new Map(
    (environments.data ?? []).map((item) => [item.id, item.name]),
  );
  const teacherNames = new Map(
    (teachers.data ?? []).map((item) => [item.id, item.full_name]),
  );
  const classNames = new Map(
    (classes.data ?? []).map((item) => [item.id, item.name]),
  );

  return {
    data: (data ?? []).map((reservation) => ({
      ...reservation,
      environment_name:
        environmentNames.get(reservation.environment_id) ?? "Ambiente",
      teacher_name: teacherNames.get(reservation.teacher_id) ?? "Professor",
      class_name: reservation.class_id
        ? (classNames.get(reservation.class_id) ?? null)
        : null,
    })),
    error: null,
  };
}
