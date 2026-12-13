import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { ClassForm } from "@/app/(app)/classes/class-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { buildTeacherOptions } from "@/lib/class-teacher-options";
import { listDisciplines } from "@/lib/data/disciplines";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers } from "@/lib/data/teachers";

export const metadata = {
  title: "Nova turma",
};

export default async function NewClassPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const [disciplines, teachers, settings] = await Promise.all([
    listDisciplines(),
    listTeachers(),
    getSchoolSettings(),
  ]);

  const availableDisciplines = (disciplines.data ?? []).filter(
    (discipline) => discipline.status === "active",
  );
  const teacherOptions = buildTeacherOptions(teachers.data ?? []);

  return (
    <>
      <Link
        href="/classes"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para turmas
      </Link>

      <PageHeader
        title="Nova turma"
        description="Defina a capacidade semanal e distribua os períodos de cada disciplina, fechando exatamente o total da turma."
      />

      {disciplines.error ? (
        <Alert tone="danger" title="Disciplinas indisponíveis">
          {disciplines.error}
        </Alert>
      ) : null}

      {teachers.error ? (
        <Alert tone="warning" title="Professores indisponíveis">
          {teachers.error}
        </Alert>
      ) : null}

      <ClassForm
        disciplines={availableDisciplines}
        teachersByDiscipline={teacherOptions}
        defaultDays={settings.data?.days_per_week ?? 5}
        defaultPeriods={settings.data?.periods_per_day ?? 9}
        schoolWeekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
      />
    </>
  );
}
