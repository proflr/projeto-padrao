import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  Clock,
  Hourglass,
  Pencil,
  TriangleAlert,
  Users,
} from "lucide-react";

import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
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
import { listWorkloads } from "@/lib/data/workloads";
import { cn, formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Cargas horárias",
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "slate",
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Users;
  tone?: "slate" | "brand" | "emerald" | "amber";
}) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    brand: "bg-brand-50 text-brand-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  } as const;

  return (
    <Card>
      <CardContent className="flex items-start gap-3 py-4">
        <span
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            tones[tone],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="truncate text-[11px] text-slate-400">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function WorkloadsPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const [workloads, settings] = await Promise.all([
    listWorkloads(),
    getSchoolSettings(),
  ]);

  const items = workloads.data ?? [];
  const active = items.filter((teacher) => teacher.status === "active");

  const registered = active.reduce(
    (total, teacher) => total + teacher.weekly_teaching_periods,
    0,
  );
  const assigned = active.reduce(
    (total, teacher) => total + teacher.assigned_periods,
    0,
  );
  const free = active.reduce(
    (total, teacher) => total + Math.max(0, teacher.balance),
    0,
  );
  const planning = active.reduce(
    (total, teacher) => total + teacher.weekly_planning_periods,
    0,
  );
  const withoutClasses = active.filter(
    (teacher) =>
      teacher.weekly_teaching_periods > 0 && teacher.assigned_periods === 0,
  ).length;
  const overloaded = items.filter((teacher) => teacher.overloaded).length;
  const percentage =
    registered > 0 ? Math.round((assigned / registered) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Cargas horárias"
        description="Confira a regência registrada de cada professor contra os períodos já atribuídos nas turmas. Tudo é contado em períodos de 50 minutos."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">{formatNumber(items.length)} professores</Badge>
          ) : null
        }
      />

      {workloads.error ? (
        <Alert tone="danger" title="Não foi possível carregar as cargas horárias">
          {workloads.error}
        </Alert>
      ) : null}

      {settings.error ? (
        <Alert tone="warning" title="Configuração da escola indisponível">
          {settings.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Regência cadastrada"
            value={`${formatNumber(registered)}`}
            hint={`${formatNumber(planning)} de planejamento`}
            icon={Clock}
            tone="brand"
          />
          <StatCard
            label="Atribuído em turmas"
            value={`${formatNumber(assigned)}`}
            hint={`${percentage}% da regência cadastrada`}
            icon={CalendarCheck}
            tone="emerald"
          />
          <StatCard
            label="Saldo livre"
            value={`${formatNumber(free)}`}
            hint={
              withoutClasses > 0
                ? `${formatNumber(withoutClasses)} professor(es) sem turma`
                : "Nenhum professor sem turma"
            }
            icon={Hourglass}
            tone="amber"
          />
          <StatCard
            label="Sobrecargas"
            value={`${formatNumber(overloaded)}`}
            hint={
              overloaded > 0
                ? "Requer ajuste imediato"
                : "Nenhuma carga excedida"
            }
            icon={TriangleAlert}
            tone={overloaded > 0 ? "amber" : "slate"}
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Conferência por professor</CardTitle>
            <CardDescription>
              A regência não pode ficar abaixo do atribuído em turmas nem ser
              ultrapassada por novas atribuições. Planejamento fica fora da grade
              das turmas.
            </CardDescription>
          </div>
          <Clock className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Professor</th>
                    <th className="px-3 py-2 text-center font-medium">Regência</th>
                    <th className="px-3 py-2 font-medium">Atribuído</th>
                    <th className="px-3 py-2 text-center font-medium">Saldo</th>
                    <th className="px-3 py-2 text-center font-medium">Planejamento</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((teacher) => {
                    const total = teacher.weekly_teaching_periods;
                    const progress =
                      total > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (teacher.assigned_periods / total) * 100,
                            ),
                          )
                        : teacher.assigned_periods > 0
                          ? 100
                          : 0;
                    const complete =
                      total > 0 && teacher.assigned_periods === total;

                    return (
                      <tr key={teacher.id} className="align-middle">
                        <td className="px-5 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar
                              name={teacher.full_name}
                              className="h-8 w-8 text-[11px]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {teacher.full_name}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {teacher.functional_id ??
                                  teacher.email ??
                                  "Sem matrícula"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                          {formatNumber(total)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="w-40">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium tabular-nums text-slate-700">
                                {formatNumber(teacher.assigned_periods)}/
                                {formatNumber(total)}
                              </span>
                              <span className="text-slate-400">
                                {teacher.assignments.length} turma
                                {teacher.assignments.length === 1 ? "" : "s"}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  teacher.overloaded
                                    ? "bg-rose-500"
                                    : complete
                                      ? "bg-emerald-500"
                                      : "bg-brand-500",
                                )}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Badge
                            variant={
                              teacher.overloaded
                                ? "danger"
                                : complete
                                  ? "success"
                                  : total === 0
                                    ? "neutral"
                                    : teacher.assigned_periods === 0
                                      ? "warning"
                                      : "neutral"
                            }
                          >
                            {teacher.overloaded
                              ? `+${Math.abs(teacher.balance)}`
                              : complete
                                ? "Em dia"
                                : total === 0
                                  ? "Sem carga"
                                  : teacher.balance}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                          {formatNumber(teacher.weekly_planning_periods)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={
                              teacher.status === "active" ? "success" : "danger"
                            }
                          >
                            {teacher.status === "active" ? "Ativo" : "Inativo"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end">
                            <Link
                              href={`/workloads/${teacher.id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              Ajustar
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
              <Clock className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhum professor cadastrado
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Cadastre os professores e suas cargas de regência para acompanhar
                a distribuição nas turmas.
              </p>
              <Link
                href="/teachers/new"
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
              >
                Cadastrar professor
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
