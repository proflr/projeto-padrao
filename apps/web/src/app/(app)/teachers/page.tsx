import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Clock,
  Pencil,
  Plus,
  TriangleAlert,
  Users,
} from "lucide-react";

import { TeacherStatusButton } from "@/app/(app)/teachers/teacher-status-button";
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
import { listTeachers } from "@/lib/data/teachers";
import { disciplineColor } from "@/lib/discipline-colors";
import { formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Professores",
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
  icon: typeof Users;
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

export default async function TeachersPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const teachers = await listTeachers();
  const items = teachers.data ?? [];

  const active = items.filter((teacher) => teacher.status === "active");
  const teachingPeriods = active.reduce(
    (total, teacher) => total + teacher.weekly_teaching_periods,
    0,
  );
  const planningPeriods = active.reduce(
    (total, teacher) => total + teacher.weekly_planning_periods,
    0,
  );
  const withoutDisciplines = items.filter(
    (teacher) => teacher.disciplines.length === 0,
  ).length;

  return (
    <>
      <PageHeader
        title="Professores"
        description="Cadastro docente com habilitações por disciplina e carga semanal em períodos de aula."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">{formatNumber(items.length)} cadastrados</Badge>
          ) : null
        }
        actions={
          <Link
            href="/teachers/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Novo professor
          </Link>
        }
      />

      {teachers.error ? (
        <Alert tone="danger" title="Não foi possível carregar os professores">
          {teachers.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Professores ativos"
            value={formatNumber(active.length)}
            hint={`${formatNumber(items.length - active.length)} inativos`}
            icon={Users}
          />
          <StatCard
            label="Períodos de regência"
            value={formatNumber(teachingPeriods)}
            hint="Soma semanal dos professores ativos"
            icon={Clock}
          />
          <StatCard
            label="Períodos de planejamento"
            value={formatNumber(planningPeriods)}
            hint="Contabilizados à parte da regência"
            icon={BookOpen}
          />
          <StatCard
            label="Sem habilitações"
            value={formatNumber(withoutDisciplines)}
            hint="Não podem receber aulas do motor"
            icon={TriangleAlert}
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Corpo docente</CardTitle>
            <CardDescription>
              A carga abaixo é semanal e contada em hora-aula. Horas contratuais
              são apenas informativas e não geram períodos automaticamente.
            </CardDescription>
          </div>
          <Users className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Professor</th>
                    <th className="px-3 py-2 font-medium">Habilitações</th>
                    <th className="px-3 py-2 text-center font-medium">Regência</th>
                    <th className="px-3 py-2 text-center font-medium">Planej.</th>
                    <th className="px-3 py-2 text-center font-medium">Total</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((teacher) => (
                    <tr key={teacher.id} className="align-middle">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={teacher.full_name}
                            className="h-8 w-8 shrink-0 text-[11px]"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800">
                              {teacher.full_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {teacher.functional_id
                                ? `Matrícula ${teacher.functional_id}`
                                : "Sem matrícula informada"}
                              {teacher.profile_id ? " · com acesso" : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {teacher.disciplines.length > 0 ? (
                          <div className="flex max-w-[240px] flex-wrap gap-1">
                            {teacher.disciplines.slice(0, 3).map((discipline) => {
                              const color = disciplineColor(discipline.color_key);
                              return (
                                <span
                                  key={discipline.id}
                                  title={discipline.name}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${color.chip}`}
                                >
                                  {discipline.short_name}
                                </span>
                              );
                            })}
                            {teacher.disciplines.length > 3 ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                +{teacher.disciplines.length - 3}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <Badge variant="warning">Sem habilitação</Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                        {teacher.weekly_teaching_periods}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                        {teacher.weekly_planning_periods}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums font-medium text-slate-800">
                        {teacher.weekly_teaching_periods +
                          teacher.weekly_planning_periods}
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
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/teachers/${teacher.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            Editar
                          </Link>
                          <TeacherStatusButton
                            id={teacher.id}
                            status={teacher.status}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
              <Users className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhum professor cadastrado
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Cadastre o corpo docente, vincule as disciplinas habilitadas e
                defina a carga semanal em períodos.
              </p>
              <Link
                href="/teachers/new"
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Cadastrar o primeiro
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
