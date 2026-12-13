import "server-only";

import type { DataResult } from "@/lib/data/profiles";
import { listTeachers } from "@/lib/data/teachers";
import type { TeacherWithDisciplines } from "@/lib/data/teachers";
import { createClient } from "@/lib/supabase/server";
import type {
  AvailabilitySlotRow,
  AvailabilitySubmissionRow,
  DisciplineRow,
  ProfileRow,
  TeacherRow,
} from "@/lib/types/database";

export type AvailabilitySubmissionDetail = AvailabilitySubmissionRow & {
  slots: AvailabilitySlotRow[];
  reviewer: Pick<ProfileRow, "id" | "full_name"> | null;
};

export type TeacherAvailability = TeacherWithDisciplines & {
  submission: AvailabilitySubmissionDetail | null;
};

function groupSlots(slots: AvailabilitySlotRow[]) {
  const bySubmission = new Map<string, AvailabilitySlotRow[]>();

  for (const slot of slots) {
    const current = bySubmission.get(slot.submission_id) ?? [];
    current.push(slot);
    bySubmission.set(slot.submission_id, current);
  }

  for (const list of bySubmission.values()) {
    list.sort((a, b) => a.weekday - b.weekday || a.period - b.period);
  }

  return bySubmission;
}

function toDetail(
  submission: AvailabilitySubmissionRow,
  slotsBySubmission: Map<string, AvailabilitySlotRow[]>,
  reviewers: Map<string, Pick<ProfileRow, "id" | "full_name">>,
): AvailabilitySubmissionDetail {
  return {
    ...submission,
    slots: slotsBySubmission.get(submission.id) ?? [],
    reviewer: submission.reviewed_by
      ? (reviewers.get(submission.reviewed_by) ?? null)
      : null,
  };
}

async function loadReviewers(ids: string[]) {
  if (ids.length === 0) return new Map<string, Pick<ProfileRow, "id" | "full_name">>();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", ids);

  if (error) {
    console.error("Erro ao carregar revisores:", error.message);
    return new Map<string, Pick<ProfileRow, "id" | "full_name">>();
  }

  return new Map((data ?? []).map((profile) => [profile.id, profile]));
}

async function loadForTeacher(
  teacher: TeacherWithDisciplines,
): Promise<DataResult<TeacherAvailability>> {
  const supabase = await createClient();

  const submissionResult = await supabase
    .from("availability_submissions")
    .select("*")
    .eq("teacher_id", teacher.id)
    .maybeSingle();

  if (submissionResult.error) {
    console.error(
      "Erro ao carregar disponibilidade:",
      submissionResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar a disponibilidade." };
  }

  if (!submissionResult.data) {
    return { data: { ...teacher, submission: null }, error: null };
  }

  const slotsResult = await supabase
    .from("availability_slots")
    .select("*")
    .eq("submission_id", submissionResult.data.id)
    .order("weekday", { ascending: true })
    .order("period", { ascending: true });

  if (slotsResult.error) {
    console.error(
      "Erro ao carregar períodos da disponibilidade:",
      slotsResult.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os períodos da disponibilidade.",
    };
  }

  const reviewers = await loadReviewers(
    submissionResult.data.reviewed_by ? [submissionResult.data.reviewed_by] : [],
  );

  const slotsBySubmission = groupSlots(slotsResult.data ?? []);

  return {
    data: {
      ...teacher,
      submission: toDetail(submissionResult.data, slotsBySubmission, reviewers),
    },
    error: null,
  };
}

async function loadTeacherWithDisciplines(
  filter: { id?: string; profileId?: string },
): Promise<DataResult<TeacherWithDisciplines | null>> {
  const supabase = await createClient();

  let query = supabase.from("teachers").select("*");
  query = filter.id
    ? query.eq("id", filter.id)
    : query.eq("profile_id", filter.profileId ?? "");

  const { data: teacher, error } = await query.maybeSingle();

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
    .eq("teacher_id", teacher.id);

  if (linksResult.error) {
    console.error(
      "Erro ao carregar habilitações do professor:",
      linksResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar as habilitações." };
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
      return { data: null, error: "Não foi possível carregar as disciplinas." };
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

export async function listAvailability(): Promise<
  DataResult<TeacherAvailability[]>
> {
  const teachersResult = await listTeachers();

  if (teachersResult.error) {
    return { data: null, error: teachersResult.error };
  }

  const supabase = await createClient();

  const [submissionsResult, slotsResult] = await Promise.all([
    supabase.from("availability_submissions").select("*"),
    supabase.from("availability_slots").select("*"),
  ]);

  if (submissionsResult.error) {
    console.error(
      "Erro ao listar disponibilidades:",
      submissionsResult.error.message,
    );
    return { data: null, error: "Não foi possível carregar as disponibilidades." };
  }

  if (slotsResult.error) {
    console.error(
      "Erro ao listar períodos das disponibilidades:",
      slotsResult.error.message,
    );
    return {
      data: null,
      error: "Não foi possível carregar os períodos das disponibilidades.",
    };
  }

  const reviewerIds = [
    ...new Set(
      (submissionsResult.data ?? [])
        .map((submission) => submission.reviewed_by)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const reviewers = await loadReviewers(reviewerIds);
  const slotsBySubmission = groupSlots(slotsResult.data ?? []);
  const submissionsByTeacher = new Map(
    (submissionsResult.data ?? []).map((submission) => [
      submission.teacher_id,
      toDetail(submission, slotsBySubmission, reviewers),
    ]),
  );

  return {
    data: (teachersResult.data ?? []).map((teacher) => ({
      ...teacher,
      submission: submissionsByTeacher.get(teacher.id) ?? null,
    })),
    error: null,
  };
}

export async function getAvailabilityForTeacher(
  teacherId: string,
): Promise<DataResult<TeacherAvailability | null>> {
  const teacherResult = await loadTeacherWithDisciplines({ id: teacherId });

  if (teacherResult.error) {
    return { data: null, error: teacherResult.error };
  }

  if (!teacherResult.data) {
    return { data: null, error: null };
  }

  return loadForTeacher(teacherResult.data);
}

export async function getAvailabilityForProfile(
  profileId: string,
): Promise<DataResult<TeacherAvailability | null>> {
  const teacherResult = await loadTeacherWithDisciplines({ profileId });

  if (teacherResult.error) {
    return { data: null, error: teacherResult.error };
  }

  if (!teacherResult.data) {
    return { data: null, error: null };
  }

  return loadForTeacher(teacherResult.data);
}

export type { TeacherRow };
