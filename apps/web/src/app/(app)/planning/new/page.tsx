import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PlanningForm } from "@/app/(app)/planning/planning-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getSchoolSettings } from "@/lib/data/settings";

export const metadata = {
  title: "Nova categoria de planejamento",
};

export default async function NewPlanningCategoryPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const settings = await getSchoolSettings();

  return (
    <>
      <Link
        href="/planning"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para planejamentos
      </Link>

      <PageHeader
        title="Nova categoria de planejamento"
        description="Defina como a categoria aparece e em quais dias e períodos ela pode ser alocada."
      />

      <PlanningForm
        weekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
        periodsPerDay={settings.data?.periods_per_day ?? 9}
      />
    </>
  );
}
