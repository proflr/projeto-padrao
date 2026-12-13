import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { TeacherForm } from "@/app/(app)/teachers/teacher-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { listDisciplines } from "@/lib/data/disciplines";
import { listLinkableTeacherProfiles } from "@/lib/data/teachers";
import { getSchoolSettings } from "@/lib/data/settings";

export const metadata = {
  title: "Novo professor",
};

export default async function NewTeacherPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const [disciplines, profiles, settings] = await Promise.all([
    listDisciplines(),
    listLinkableTeacherProfiles(),
    getSchoolSettings(),
  ]);

  const availableDisciplines = (disciplines.data ?? []).filter(
    (discipline) => discipline.status === "active",
  );
  const weeklyCapacity = settings.data
    ? settings.data.days_per_week * settings.data.periods_per_day
    : 45;

  return (
    <>
      <Link
        href="/teachers"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para professores
      </Link>

      <PageHeader
        title="Novo professor"
        description="Cadastre os dados funcionais, a carga semanal em períodos e as disciplinas habilitadas."
      />

      {disciplines.error ? (
        <Alert tone="danger" title="Disciplinas indisponíveis">
          {disciplines.error}
        </Alert>
      ) : null}

      {profiles.error ? (
        <Alert tone="warning" title="Contas de acesso indisponíveis">
          {profiles.error}
        </Alert>
      ) : null}

      <TeacherForm
        disciplines={availableDisciplines}
        profiles={profiles.data ?? []}
        weeklyCapacity={weeklyCapacity}
      />
    </>
  );
}
