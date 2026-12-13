import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { EnvironmentForm } from "@/app/(app)/environments/environment-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { listClasses } from "@/lib/data/classes";
import { listDisciplines } from "@/lib/data/disciplines";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers } from "@/lib/data/teachers";

export const metadata = {
  title: "Novo ambiente",
};

export default async function NewEnvironmentPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const [disciplines, teachers, classes, settings] = await Promise.all([
    listDisciplines(),
    listTeachers(),
    listClasses(),
    getSchoolSettings(),
  ]);

  const firstError =
    disciplines.error ?? teachers.error ?? classes.error ?? null;

  return (
    <>
      <Link
        href="/environments"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para ambientes
      </Link>

      <PageHeader
        title="Novo ambiente"
        description="Defina o espaço, quem pode usá-lo e em quais períodos ele está indisponível."
      />

      {firstError ? (
        <Alert tone="warning" title="Alguns dados não puderam ser carregados">
          {firstError}
        </Alert>
      ) : null}

      <EnvironmentForm
        disciplines={disciplines.data ?? []}
        teachers={teachers.data ?? []}
        classes={classes.data ?? []}
        weekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
        periodsPerDay={settings.data?.periods_per_day ?? 9}
      />
    </>
  );
}
