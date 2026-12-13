import { redirect } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { getApprovedScheduleVersion } from "@/lib/data/schedule";

export const metadata = {
  title: "Grade aprovada",
};

export default async function CurrentSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const approved = await getApprovedScheduleVersion();

  if (approved.error) {
    return (
      <>
        <PageHeader title="Grade aprovada" />
        <Alert tone="danger" title="Não foi possível carregar a grade">
          {approved.error}
        </Alert>
      </>
    );
  }

  if (!approved.data) {
    return (
      <>
        <PageHeader
          title="Grade aprovada"
          description="Consulta das grades oficiais da escola."
        />
        <Alert tone="warning" title="Nenhuma versão aprovada">
          Aprove uma versão na montagem de horários para consultar as grades por
          turma e por professor.
        </Alert>
      </>
    );
  }

  redirect(
    `/schedule/${approved.data.id}?view=${view === "teachers" ? "teachers" : "classes"}`,
  );
}
