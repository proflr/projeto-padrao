import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CircleCheck,
  Clock,
  Info,
  TriangleAlert,
} from "lucide-react";

import { WorkloadForm } from "@/app/(app)/workloads/[id]/workload-form";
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
import { getSchoolSettings } from "@/lib/data/settings";
import { getWorkload } from "@/lib/data/workloads";
import { disciplineColor } from "@/lib/discipline-colors";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Carga horária",
};

export default async function WorkloadPage({
  params,
}: {
  params: Promise<{ id: string }>;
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

  const [workload, settings] = await Promise.all([
    getWorkload(id),
    getSchoolSettings(),
  ]);

  if (workload.error) {
    return (
      <>
        <Link
          href="/workloads"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para cargas horárias
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a carga horária">
          {workload.error}
        </Alert>
      </>
    );
  }

  if (!workload.data) {
    notFound();
  }

  const teacher = workload.data;
  const weeklyCapacity =
    (settings.data?.days_per_week ?? 5) * (settings.data?.periods_per_day ?? 9);
  const complete =
    teacher.weekly_teaching_periods > 0 &&
    teacher.assigned_periods === teacher.weekly_teaching_periods;
  const withoutClasses = teacher.assigned_periods === 0;
  const free = Math.max(0, teacher.balance);

  return (
    <>
      <Link
        href="/workloads"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para cargas horárias
      </Link>

      <PageHeader
        title={teacher.full_name}
        description={
          teacher.disciplines.length > 0
            ? teacher.disciplines.map((discipline) => discipline.name).join(" · ")
            : "Sem habilitações cadastradas"
        }
        badge={
          <Badge variant={teacher.status === "active" ? "success" : "danger"}>
            {teacher.status === "active" ? "Ativo" : "Inativo"}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <WorkloadForm teacher={teacher} weeklyCapacity={weeklyCapacity} />

          <Card>
            <CardHeader>
              <CardTitle>Turmas atribuídas</CardTitle>
              <CardDescription>
                Períodos de regência que este professor já assume nas turmas.
                Ajustes de turma são feitos no módulo Turmas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {teacher.assignments.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {teacher.assignments.map((assignment) => {
                    const color = disciplineColor(assignment.color_key);

                    return (
                      <li
                        key={`${assignment.class_id}-${assignment.discipline_name}`}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden
                            className={cn(
                              "h-2.5 w-2.5 shrink-0 rounded-full",
                              color.dot,
                            )}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-800">
                              {assignment.discipline_name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {assignment.class_name}
                              {assignment.class_status === "inactive"
                                ? " · turma inativa"
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600">
                          {assignment.weekly_periods} período
                          {assignment.weekly_periods === 1 ? "" : "s"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center">
                  <Clock className="h-6 w-6 text-slate-300" aria-hidden />
                  <p className="text-sm font-medium text-slate-700">
                    Nenhuma turma atribuída
                  </p>
                  <p className="max-w-sm text-xs text-slate-500">
                    Defina o professor responsável na grade semanal de cada turma
                    para que os períodos apareçam aqui.
                  </p>
                  <Link
                    href="/classes"
                    className="mt-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                  >
                    Abrir turmas
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Resumo da carga</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Regência cadastrada</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatNumber(teacher.weekly_teaching_periods)} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Atribuído em turmas</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatNumber(teacher.assigned_periods)} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Saldo livre</span>
                <span
                  className={cn(
                    "tabular-nums font-medium",
                    teacher.overloaded
                      ? "text-rose-700"
                      : complete
                        ? "text-emerald-700"
                        : "text-slate-800",
                  )}
                >
                  {teacher.overloaded
                    ? `-${Math.abs(teacher.balance)}`
                    : formatNumber(free)}{" "}
                  período(s)
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Planejamento</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(teacher.weekly_planning_periods)} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Total semanal</span>
                <span className="tabular-nums text-slate-700">
                  {formatNumber(
                    teacher.weekly_teaching_periods +
                      teacher.weekly_planning_periods,
                  )}{" "}
                  períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Contrato</span>
                <span className="text-xs text-slate-600">
                  {teacher.contract_hours
                    ? `${formatNumber(teacher.contract_hours)} h (informativo)`
                    : "Não informado"}
                </span>
              </div>
            </CardContent>
          </Card>

          {teacher.overloaded ? (
            <Alert tone="danger" title="Sobrecarga identificada">
              <span className="flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Há {teacher.assigned_periods - teacher.weekly_teaching_periods}{" "}
                período(s) atribuídos além da regência cadastrada. Ajuste as
                turmas ou aumente a carga.
              </span>
            </Alert>
          ) : null}

          {!teacher.overloaded && complete ? (
            <Alert tone="success" title="Regência completa">
              <span className="flex items-start gap-1.5">
                <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Todos os períodos de regência estão atribuídos em turmas.
              </span>
            </Alert>
          ) : null}

          {!teacher.overloaded && !complete && withoutClasses ? (
            teacher.weekly_teaching_periods === 0 ? (
              <Alert tone="warning" title="Sem carga cadastrada">
                Defina os períodos de regência para que a distribuição nas
                turmas possa ser conferida.
              </Alert>
            ) : (
              <Alert tone="warning" title="Sem turmas atribuídas">
                A carga está registrada, mas nenhum período foi vinculado a
                turmas.
              </Alert>
            )
          ) : null}

          {!teacher.overloaded && !complete && !withoutClasses ? (
            <Alert tone="info" title="Períodos livres">
              Restam {free} período(s) de regência sem turma atribuída.
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Regra de contagem</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs leading-relaxed text-slate-500">
              <p className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                A carga é sempre contada em períodos de 50 minutos. As horas
                contratuais são apenas informativas.
              </p>
              <p className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                O planejamento é exclusivo da grade do professor e nunca aparece
                na grade da turma.
              </p>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  Última alteração
                </span>
                <span className="text-slate-600">
                  {formatDateTime(teacher.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
