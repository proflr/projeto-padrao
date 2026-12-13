import { redirect } from "next/navigation";

import { ImportForm } from "@/app/(app)/import/import-form";
import { AccessDenied } from "@/components/ui/access-denied";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = {
  title: "Importar dados",
};

export default async function ImportPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "import.manage")) {
    return <AccessDenied />;
  }

  return (
    <>
      <PageHeader
        title="Importar dados"
        description="Traga disciplinas, professores, turmas, grades e ambientes de uma planilha Excel. O sistema valida tudo e mostra o impacto antes de gravar."
      />
      <ImportForm />
    </>
  );
}
