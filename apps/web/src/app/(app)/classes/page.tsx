import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  GraduationCap,
  Pencil,
  Plus,
  TriangleAlert,
  Users,
} from "lucide-react";

import { ClassStatusButton } from "@/app/(app)/classes/class-status-button";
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
import { CLASS_SHIFT_BADGE, CLASS_SHIFT_LABELS } from "@/lib/class-shifts";
import { listClasses } from "@/lib/data/classes";
import { formatNumber, cn } from "@/lib/utils";

export const metadata = {
  title: "Turmas",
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

export default async function ClassesPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const classes = await listClasses();
  const items = classes.data ?? [];

  const active = items.filter((schoolClass) => schoolClass.status === "active");
  const students = active.reduce(
    (total, schoolClass) => total + (schoolClass.student_count ?? 0),
    0,
  );
  const complete = items.filter(
    (schoolClass) =>
      schoolClass.weekly_capacity > 0 &&
      schoolClass.allocated_periods === schoolClass.weekly_capacity,
  ).length;
  const unassigned = items.reduce(
    (total, schoolClass) =>
      total +
      schoolClass.disciplines.filter((item) => !item.teacher).length,
    0,
  );

  return (
    <>
      <PageHeader
        title="Turmas"
        description="Cada turma tem sua própria grade semanal. A soma dos períodos por disciplina precisa fechar a capacidade da turma."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">{formatNumber(items.length)} turmas</Badge>
          ) : null
        }
        actions={
          <Link
            href="/classes/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nova turma
          </Link>
        }
      />

      {classes.error ? (
        <Alert tone="danger" title="Não foi possível carregar as turmas">
          {classes.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Turmas ativas"
            value={formatNumber(active.length)}
            hint={`${formatNumber(items.length - active.length)} inativas`}
            icon={GraduationCap}
          />
          <StatCard
            label="Alunos matriculados"
            value={formatNumber(students)}
            hint="Soma das turmas ativas"
            icon={Users}
          />
          <StatCard
            label="Grades completas"
            value={`${formatNumber(complete)}/${formatNumber(items.length)}`}
            hint={`${formatNumber(items.length - complete)} com pendência`}
            icon={CalendarCheck}
          />
          <StatCard
            label="Disciplinas sem professor"
            value={formatNumber(unassigned)}
            hint="Vínculos a definir nas turmas"
            icon={TriangleAlert}
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Turmas da escola</CardTitle>
            <CardDescription>
              Capacidade = dias letivos × períodos diários. A grade de cada turma
              deve fechar exatamente esse total.
            </CardDescription>
          </div>
          <GraduationCap className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Turma</th>
                    <th className="px-3 py-2 font-medium">Turno</th>
                    <th className="px-3 py-2 text-center font-medium">Alunos</th>
                    <th className="px-3 py-2 font-medium">Grade semanal</th>
                    <th className="px-3 py-2 text-center font-medium">Professores</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((schoolClass) => {
                    const balanced =
                      schoolClass.allocated_periods ===
                      schoolClass.weekly_capacity;
                    const percentage =
                      schoolClass.weekly_capacity > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (schoolClass.allocated_periods /
                                schoolClass.weekly_capacity) *
                                100,
                            ),
                          )
                        : 0;
                    const teacherCount = new Set(
                      schoolClass.disciplines
                        .map((item) => item.teacher?.id)
                        .filter(Boolean),
                    ).size;

                    return (
                      <tr key={schoolClass.id} className="align-middle">
                        <td className="px-5 py-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800">
                              {schoolClass.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {schoolClass.grade_level}
                            </p>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={CLASS_SHIFT_BADGE[schoolClass.shift]}>
                            {CLASS_SHIFT_LABELS[schoolClass.shift]}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                          {schoolClass.student_count ?? (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="w-40">
                            <div className="flex items-center justify-between text-[11px]">
                              <span
                                className={cn(
                                  "font-medium",
                                  balanced
                                    ? "text-emerald-700"
                                    : "text-amber-700",
                                )}
                              >
                                {schoolClass.allocated_periods}/
                                {schoolClass.weekly_capacity}
                              </span>
                              <span className="text-slate-400">
                                {schoolClass.days_per_week}d ×{" "}
                                {schoolClass.periods_per_day}p
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  balanced ? "bg-emerald-500" : "bg-amber-400",
                                )}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                          {teacherCount}
                          {schoolClass.disciplines.length > 0 ? (
                            <span className="text-xs text-slate-400">
                              /{schoolClass.disciplines.length}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={
                              schoolClass.status === "active"
                                ? "success"
                                : "danger"
                            }
                          >
                            {schoolClass.status === "active" ? "Ativa" : "Inativa"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/classes/${schoolClass.id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              Editar
                            </Link>
                            <ClassStatusButton
                              id={schoolClass.id}
                              status={schoolClass.status}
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
              <GraduationCap className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma turma cadastrada
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Crie a turma, defina a capacidade semanal e distribua os períodos
                entre as disciplinas.
              </p>
              <Link
                href="/classes/new"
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
