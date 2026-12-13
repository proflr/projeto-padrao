import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ClipboardList,
  Download,
  FileBarChart,
  Printer,
  Table2,
  TriangleAlert,
  Users,
} from "lucide-react";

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
import {
  getApprovedScheduleVersion,
  listScheduleVersions,
} from "@/lib/data/schedule";
import { listWorkloads } from "@/lib/data/workloads";
import {
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import type { Json } from "@/lib/types/database";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Relatórios",
};

function statNumber(stats: Json, key: string): number {
  if (stats && typeof stats === "object" && !Array.isArray(stats)) {
    const value = (stats as Record<string, Json>)[key];
    return typeof value === "number" ? value : 0;
  }

  return 0;
}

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
  tone?: "slate" | "brand" | "emerald" | "amber" | "rose";
}) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    brand: "bg-brand-50 text-brand-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    rose: "bg-rose-50 text-rose-600",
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

export default async function ReportsPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "reports.view")) {
    return <AccessDenied />;
  }

  const isStaff = can(session.profile.role, "school.manage");

  const [approved, versions] = await Promise.all([
    getApprovedScheduleVersion(),
    listScheduleVersions(10),
  ]);

  const workloads = isStaff ? await listWorkloads() : null;
  const current = approved.data;

  const lessons = current ? statNumber(current.stats, "lessons_assigned") : 0;
  const required = current ? statNumber(current.stats, "lessons_required") : 0;
  const fill = current ? statNumber(current.stats, "fill_percentage") : 0;

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Panorama da grade aprovada, exportações em Excel/PDF e indicadores de carga docente."
        badge={
          current ? (
            <Badge variant="success">Em vigor: {current.name}</Badge>
          ) : (
            <Badge variant="neutral">Sem grade aprovada</Badge>
          )
        }
        actions={
          <Link
            href="/conflicts"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
            Conflitos
          </Link>
        }
      />

      {approved.error ? (
        <Alert tone="danger" title="Não foi possível carregar a grade aprovada">
          {approved.error}
        </Alert>
      ) : null}

      {!current ? (
        <Alert tone="warning" title="Nenhuma versão aprovada">
          Aprove uma montagem para que os relatórios oficiais e as exportações
          completas fiquem disponíveis.
        </Alert>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Aulas na grade aprovada"
          value={current ? formatNumber(lessons) : "—"}
          hint={current ? `${formatNumber(required)} exigidas` : "Sem versão"}
          icon={Table2}
          tone="brand"
        />
        <StatCard
          label="Preenchimento"
          value={current ? `${fill}%` : "—"}
          hint="Aulas distribuídas / exigidas"
          icon={FileBarChart}
          tone={fill === 100 ? "emerald" : "amber"}
        />
        <StatCard
          label="Professores"
          value={
            workloads?.data ? formatNumber(workloads.data.length) : "—"
          }
          hint={
            workloads?.data
              ? `${formatNumber(workloads.data.filter((item) => item.overloaded).length)} com sobrecarga`
              : "Indicador da coordenação"
          }
          icon={Users}
          tone="slate"
        />
        <StatCard
          label="Versões recentes"
          value={formatNumber((versions.data ?? []).length)}
          hint="Para comparar e exportar"
          icon={ClipboardList}
          tone="slate"
        />
      </section>

      {current ? (
        <Card>
          <CardHeader>
            <CardTitle>Grade em vigor</CardTitle>
            <CardDescription>
              Exportação da versão aprovada com todas as abas e opções de
              impressão.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/export?format=xlsx&version=${current.id}&scope=all`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Excel completo
            </a>
            <a
              href={`/api/export?format=pdf&version=${current.id}&scope=all`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              PDF completo
            </a>
            <Link
              href={`/print/${current.id}`}
              target="_blank"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden />
              Imprimir
            </Link>
            <Link
              href={`/schedule/${current.id}`}
              className="inline-flex h-9 items-center gap-1.5 px-2 text-xs font-medium text-brand-700 hover:text-brand-800"
            >
              Abrir versão
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {workloads?.data ? (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Carga horária docente</CardTitle>
              <CardDescription>
                Regência cadastrada contra os períodos atribuídos nas turmas.
                Tudo em períodos de 50 minutos.
              </CardDescription>
            </div>
            <Link
              href="/workloads"
              className="shrink-0 text-xs font-medium text-brand-700 hover:text-brand-800"
            >
              Ajustar
            </Link>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Professor</th>
                    <th className="px-3 py-2 text-center font-medium">Regência</th>
                    <th className="px-3 py-2 text-center font-medium">Atribuído</th>
                    <th className="px-3 py-2 text-center font-medium">Saldo</th>
                    <th className="px-3 py-2 text-center font-medium">Planejamento</th>
                    <th className="px-5 py-2 font-medium">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workloads.data.map((teacher) => (
                    <tr key={teacher.id}>
                      <td className="px-5 py-2.5 font-medium text-slate-800">
                        {teacher.full_name}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-700">
                        {teacher.weekly_teaching_periods}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-700">
                        {teacher.assigned_periods}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">
                        <span
                          className={
                            teacher.overloaded
                              ? "font-medium text-rose-600"
                              : "text-slate-700"
                          }
                        >
                          {teacher.overloaded
                            ? `+${Math.abs(teacher.balance)}`
                            : teacher.balance}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-700">
                        {teacher.weekly_planning_periods}
                      </td>
                      <td className="px-5 py-2.5">
                        <Badge
                          variant={
                            teacher.overloaded
                              ? "danger"
                              : teacher.assigned_periods ===
                                  teacher.weekly_teaching_periods
                                ? "success"
                                : "warning"
                          }
                        >
                          {teacher.overloaded
                            ? "Sobrecarga"
                            : teacher.assigned_periods ===
                                teacher.weekly_teaching_periods
                              ? "Em dia"
                              : "Pendente"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Versões recentes</CardTitle>
          <CardDescription>
            Exporte qualquer versão, aprovada ou em rascunho, em Excel ou PDF.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {(versions.data ?? []).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Versão</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-3 py-2 text-center font-medium">Aulas</th>
                    <th className="px-3 py-2 font-medium">Criada em</th>
                    <th className="px-5 py-2 text-right font-medium">Exportar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(versions.data ?? []).map((version) => (
                    <tr key={version.id}>
                      <td className="px-5 py-2.5">
                        <Link
                          href={`/schedule/${version.id}`}
                          className="font-medium text-slate-800 hover:text-brand-700"
                        >
                          {version.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={SCHEDULE_STATUS_BADGE[version.status]}>
                          {SCHEDULE_STATUS_LABELS[version.status]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                        {statNumber(version.stats, "lessons_assigned")}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {formatDateTime(version.created_at)}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex justify-end gap-2 text-[11px] font-medium">
                          <a
                            href={`/api/export?format=xlsx&version=${version.id}&scope=all`}
                            className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                          >
                            XLSX
                          </a>
                          <a
                            href={`/api/export?format=pdf&version=${version.id}&scope=all`}
                            className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                          >
                            PDF
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Nenhuma versão montada ainda.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
