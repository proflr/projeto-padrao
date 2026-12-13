import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, Info, TriangleAlert, UserCheck } from "lucide-react";

import { ClassForm } from "@/app/(app)/classes/class-form";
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
import { buildTeacherOptions } from "@/lib/class-teacher-options";
import { getClass } from "@/lib/data/classes";
import { listDisciplines } from "@/lib/data/disciplines";
import { getSchoolSettings } from "@/lib/data/settings";
import { listTeachers } from "@/lib/data/teachers";
import { formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Editar turma",
};

export default async function EditClassPage({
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

  const [classResult, disciplines, teachers, settings] = await Promise.all([
    getClass(id),
    listDisciplines(),
    listTeachers(),
    getSchoolSettings(),
  ]);

  if (classResult.error) {
    return (
      <>
        <Link
          href="/classes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para turmas
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a turma">
          {classResult.error}
        </Alert>
      </>
    );
  }

  if (!classResult.data) {
    notFound();
  }

  const schoolClass = classResult.data;
  const { created } = await searchParams;

  const assignedIds = new Set(
    schoolClass.disciplines
      .map((item) => item.teacher?.id)
      .filter((value): value is string => Boolean(value)),
  );

  const teacherOptions = buildTeacherOptions(teachers.data ?? [], assignedIds);

  // Garante que um professor já atribuído continue selecionável, mesmo que a
  // habilitação tenha sido removida depois do cadastro da turma.
  for (const item of schoolClass.disciplines) {
    if (!item.teacher) continue;

    const list = teacherOptions[item.discipline.id] ?? [];
    if (!list.some((option) => option.id === item.teacher!.id)) {
      list.push({
        id: item.teacher.id,
        name: item.teacher.full_name,
        inactive: item.teacher.status !== "active",
      });
      teacherOptions[item.discipline.id] = list.sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR"),
      );
    }
  }

  const linkedIds = new Set(
    schoolClass.disciplines.map((item) => item.discipline.id),
  );
  const disciplineOptions = (disciplines.data ?? []).filter(
    (discipline) => discipline.status === "active" || linkedIds.has(discipline.id),
  );

  const withoutTeacher = schoolClass.disciplines.filter(
    (item) => !item.teacher,
  ).length;
  const complete =
    schoolClass.allocated_periods === schoolClass.weekly_capacity;

  return (
    <>
      <Link
        href="/classes"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para turmas
      </Link>

      <PageHeader
        title={schoolClass.name}
        description={`${schoolClass.grade_level} · ${CLASS_SHIFT_LABELS[schoolClass.shift]} · capacidade de ${schoolClass.weekly_capacity} períodos por semana`}
        badge={
          <>
            <Badge variant={CLASS_SHIFT_BADGE[schoolClass.shift]}>
              {CLASS_SHIFT_LABELS[schoolClass.shift]}
            </Badge>
            <Badge
              variant={schoolClass.status === "active" ? "success" : "danger"}
            >
              {schoolClass.status === "active" ? "Ativa" : "Inativa"}
            </Badge>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {created === "1" ? (
            <div className="mb-5">
              <Alert tone="success" title="Turma cadastrada">
                A grade semanal já está fechada. Professores e cargas entram na
                próxima conferência.
              </Alert>
            </div>
          ) : null}
          <ClassForm
            schoolClass={schoolClass}
            disciplines={disciplineOptions}
            teachersByDiscipline={teacherOptions}
            defaultDays={settings.data?.days_per_week ?? 5}
            defaultPeriods={settings.data?.periods_per_day ?? 9}
            schoolWeekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
          />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Turmas não são excluídas: são desativadas para preservar o
                histórico de horários.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <ClassStatusButton
                id={schoolClass.id}
                status={schoolClass.status}
                size="md"
              />
              <p className="text-xs text-slate-500">
                Uma turma inativa não entra em novas montagens, mas permanece nos
                horários já aprovados.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resumo da grade</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Capacidade semanal</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {schoolClass.weekly_capacity} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Distribuídos</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {schoolClass.allocated_periods} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Disciplinas</span>
                <span className="tabular-nums text-slate-700">
                  {schoolClass.disciplines.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Sem professor</span>
                <span className="tabular-nums text-slate-700">
                  {withoutTeacher}
                </span>
              </div>
            </CardContent>
          </Card>

          {!complete ? (
            <Alert tone="warning" title="Grade incompleta">
              A grade tem {schoolClass.allocated_periods} de{" "}
              {schoolClass.weekly_capacity} períodos. Ajuste a distribuição para
              fechar a capacidade antes de montar os horários.
            </Alert>
          ) : null}

          {complete && withoutTeacher > 0 ? (
            <Alert tone="info" title="Professores pendentes">
              <span className="flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {withoutTeacher} disciplina(s) ainda sem professor responsável.
              </span>
            </Alert>
          ) : null}

          {complete && withoutTeacher === 0 ? (
            <Alert tone="success" title="Grade fechada">
              <span className="flex items-start gap-1.5">
                <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Todos os períodos distribuídos e com professor definido.
              </span>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Registro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Criada em</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {formatDateTime(schoolClass.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Última alteração</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(schoolClass.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            A soma dos períodos precisa ser exatamente igual à capacidade. Nenhum
            arredondamento é aplicado.
          </p>
        </div>
      </div>
    </>
  );
}
