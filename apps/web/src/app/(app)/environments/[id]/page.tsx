import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, DoorOpen, Info } from "lucide-react";

import { EnvironmentForm } from "@/app/(app)/environments/environment-form";
import { EnvironmentStatusButton } from "@/app/(app)/environments/environment-status-button";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { listClasses } from "@/lib/data/classes";
import { listDisciplines } from "@/lib/data/disciplines";
import { getEnvironment } from "@/lib/data/environments";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers } from "@/lib/data/teachers";
import { formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Editar ambiente",
};

export default async function EditEnvironmentPage({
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

  const [environmentResult, disciplines, teachers, classes, settings] =
    await Promise.all([
      getEnvironment(id),
      listDisciplines(),
      listTeachers(),
      listClasses(),
      getSchoolSettings(),
    ]);

  if (environmentResult.error) {
    return (
      <>
        <Link
          href="/environments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para ambientes
        </Link>
        <Alert tone="danger" title="Não foi possível carregar o ambiente">
          {environmentResult.error}
        </Alert>
      </>
    );
  }

  if (!environmentResult.data) {
    notFound();
  }

  const environment = environmentResult.data;
  const { created } = await searchParams;
  const weeklySlots =
    (settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]).length *
    (settings.data?.periods_per_day ?? 9);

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
        title={environment.name}
        description={
          environment.description ??
          "Configure o espaço, as autorizações e os bloqueios da semana."
        }
        badge={
          <Badge
            variant={environment.status === "active" ? "success" : "danger"}
          >
            {environment.status === "active" ? "Ativo" : "Inativo"}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {created === "1" ? (
            <div className="mb-5">
              <Alert tone="success" title="Ambiente cadastrado">
                As autorizações e bloqueios já estão gravados.
              </Alert>
            </div>
          ) : null}
          <EnvironmentForm
            environment={environment}
            disciplines={disciplines.data ?? []}
            teachers={teachers.data ?? []}
            classes={classes.data ?? []}
            weekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
            periodsPerDay={settings.data?.periods_per_day ?? 9}
          />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Ambientes não são excluídos: são desativados para preservar o
                histórico de horários.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <EnvironmentStatusButton
                id={environment.id}
                status={environment.status}
                size="md"
              />
              <p className="text-xs text-slate-500">
                Um ambiente inativo não entra em novas montagens, mas permanece
                nos horários já aprovados.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resumo do espaço</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Capacidade</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {environment.capacity ?? "Não informada"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Períodos livres</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {weeklySlots - environment.blocks.length} de {weeklySlots}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Disciplinas</span>
                <span className="tabular-nums text-slate-700">
                  {environment.discipline_ids.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Professores</span>
                <span className="tabular-nums text-slate-700">
                  {environment.teacher_ids.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Turmas</span>
                <span className="tabular-nums text-slate-700">
                  {environment.class_ids.length}
                </span>
              </div>
            </CardContent>
          </Card>

          {environment.restrictions ? (
            <Alert tone="warning" title="Restrições registradas">
              {environment.restrictions}
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Registro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Criado em</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarClock
                    className="h-3.5 w-3.5 text-slate-400"
                    aria-hidden
                  />
                  {formatDateTime(environment.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Última alteração</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(environment.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              <DoorOpen
                className="mr-1 inline h-3 w-3 align-[-1px]"
                aria-hidden
              />
              A disponibilidade do ambiente é a semana letiva menos os
              bloqueios. Um ambiente nunca recebe duas atividades no mesmo
              período.
            </span>
          </p>
        </div>
      </div>
    </>
  );
}
