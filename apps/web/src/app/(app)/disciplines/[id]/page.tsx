import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, Info } from "lucide-react";

import { DisciplineForm } from "@/app/(app)/disciplines/discipline-form";
import { DisciplineStatusButton } from "@/app/(app)/disciplines/discipline-status-button";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getDiscipline } from "@/lib/data/disciplines";
import { formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Editar disciplina",
};

export default async function EditDisciplinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const { id } = await params;

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const result = await getDiscipline(id);

  if (result.error) {
    return (
      <>
        <Link
          href="/disciplines"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para disciplinas
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a disciplina">
          {result.error}
        </Alert>
      </>
    );
  }

  if (!result.data) {
    notFound();
  }

  const discipline = result.data;
  const { created } = await searchParams;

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
        title={discipline.name}
        description={`Sigla ${discipline.short_name} · identificação visual ${discipline.color_key}`}
        badge={
          <Badge variant={discipline.status === "active" ? "success" : "danger"}>
            {discipline.status === "active" ? "Ativa" : "Inativa"}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {created === "1" ? (
            <div className="mb-5">
              <Alert tone="success" title="Disciplina cadastrada">
                Ela já está disponível para as turmas e para os professores.
              </Alert>
            </div>
          ) : null}
          <DisciplineForm discipline={discipline} />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Disciplinas não são excluídas: elas são desativadas para preservar
                o histórico.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <DisciplineStatusButton
                id={discipline.id}
                status={discipline.status}
                size="md"
              />
              <p className="text-xs text-slate-500">
                Uma disciplina inativa não é considerada em novas montagens, mas
                permanece nos horários já aprovados.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Criada em</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {formatDateTime(discipline.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Última alteração</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(discipline.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Alert tone="info" title="Próximo passo">
            A quantidade de períodos por turma será informada em{" "}
            <strong>Turmas</strong>. Os valores de referência aqui servem apenas de
            sugestão.
          </Alert>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Carga horária é sempre contada em períodos de aula (hora-aula). O
            sistema não converte horas em períodos por arredondamento.
          </p>
        </div>
      </div>
    </>
  );
}
