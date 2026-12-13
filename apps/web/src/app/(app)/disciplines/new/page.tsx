import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { DisciplineForm } from "@/app/(app)/disciplines/discipline-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = {
  title: "Nova disciplina",
};

export default async function NewDisciplinePage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  return (
    <>
      <Link
        href="/disciplines"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para disciplinas
      </Link>

      <PageHeader
        title="Nova disciplina"
        description="Cadastre o componente curricular com nome, sigla e identificação visual."
      />

      <DisciplineForm />
    </>
  );
}
