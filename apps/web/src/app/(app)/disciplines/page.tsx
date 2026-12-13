import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Clock,
  DoorOpen,
  Layers,
  Pencil,
  Plus,
  TriangleAlert,
} from "lucide-react";

import { DisciplineStatusButton } from "@/app/(app)/disciplines/discipline-status-button";
import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { listDisciplines } from "@/lib/data/disciplines";
import { disciplineColor } from "@/lib/discipline-colors";
import { formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Disciplinas",
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof BookOpen;
}) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 py-4">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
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

export default async function DisciplinesPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const disciplines = await listDisciplines();
  const items = disciplines.data ?? [];

  const active = items.filter((item) => item.status === "active").length;
  const requiringEnvironment = items.filter(
    (item) => item.requires_environment,
  ).length;
  const referencePeriods = items
    .filter((item) => item.status === "active")
    .reduce((total, item) => total + (item.default_weekly_periods ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Disciplinas"
        description="Componentes curriculares da escola. Os períodos semanais de referência agilizam o cadastro da grade de cada turma."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">{formatNumber(items.length)} cadastradas</Badge>
          ) : null
        }
        actions={
          <Link
            href="/disciplines/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nova disciplina
          </Link>
        }
      />

      {disciplines.error ? (
        <Alert tone="danger" title="Não foi possível carregar as disciplinas">
          {disciplines.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Disciplinas ativas"
            value={formatNumber(active)}
            hint={`${formatNumber(items.length - active)} inativas`}
            icon={Layers}
          />
          <StatCard
            label="Exigem ambiente"
            value={formatNumber(requiringEnvironment)}
            hint="Laboratórios e biblioteca"
            icon={DoorOpen}
          />
          <StatCard
            label="Períodos de referência"
            value={formatNumber(referencePeriods)}
            hint="Soma por turma, quando informado"
            icon={Clock}
          />
          <StatCard
            label="Sem referência"
            value={formatNumber(
              items.filter(
                (item) => item.status === "active" && item.default_weekly_periods === null,
              ).length,
            )}
            hint="Serão definidas na grade da turma"
            icon={TriangleAlert}
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Cadastro de disciplinas</CardTitle>
            <CardDescription>
              A quantidade efetiva de períodos é definida por turma, na janela
              Turmas. Nenhuma carga é arredondada automaticamente.
            </CardDescription>
          </div>
          <BookOpen className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Disciplina</th>
                    <th className="px-3 py-2 font-medium">Períodos ref.</th>
                    <th className="px-3 py-2 font-medium">Consecutivas</th>
                    <th className="px-3 py-2 font-medium">Ambiente</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((discipline) => {
                    const color = disciplineColor(discipline.color_key);

                    return (
                      <tr key={discipline.id} className="align-middle">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${color.dot}`}
                              aria-hidden
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {discipline.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${color.chip}`}
                                >
                                  {discipline.short_name}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {discipline.default_weekly_periods ?? (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {discipline.allows_consecutive ? "Sim" : "Não"}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {discipline.requires_environment ? "Sim" : "Não"}
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={discipline.status === "active" ? "success" : "danger"}
                          >
                            {discipline.status === "active" ? "Ativa" : "Inativa"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/disciplines/${discipline.id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              Editar
                            </Link>
                            <DisciplineStatusButton
                              id={discipline.id}
                              status={discipline.status}
                            />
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
              <BookOpen className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma disciplina cadastrada
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Comece pelas disciplinas: elas são a base dos professores, das
                turmas e da montagem dos horários.
              </p>
              <Link
                href="/disciplines/new"
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Cadastrar a primeira
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
