import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, Info } from "lucide-react";

import { TeacherForm } from "@/app/(app)/teachers/teacher-form";
import { TeacherStatusButton } from "@/app/(app)/teachers/teacher-status-button";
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
import { listDisciplines } from "@/lib/data/disciplines";
import { getTeacher, listLinkableTeacherProfiles } from "@/lib/data/teachers";
import { getSchoolSettings } from "@/lib/data/settings";
import { formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Editar professor",
};

export default async function EditTeacherPage({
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

  const [teacherResult, disciplines, profiles, settings] = await Promise.all([
    getTeacher(id),
    listDisciplines(),
    listLinkableTeacherProfiles(id),
    getSchoolSettings(),
  ]);

  if (teacherResult.error) {
    return (
      <>
        <Link
          href="/teachers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para professores
        </Link>
        <Alert tone="danger" title="Não foi possível carregar o professor">
          {teacherResult.error}
        </Alert>
      </>
    );
  }

  if (!teacherResult.data) {
    notFound();
  }

  const teacher = teacherResult.data;
  const { created } = await searchParams;

  const linkedIds = new Set(
    teacher.disciplines.map((discipline) => discipline.id),
  );
  const disciplineOptions = (disciplines.data ?? []).filter(
    (discipline) => discipline.status === "active" || linkedIds.has(discipline.id),
  );

  const weeklyCapacity = settings.data
    ? settings.data.days_per_week * settings.data.periods_per_day
    : 45;

  return (
    <>
      <Link
        href="/teachers"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para professores
      </Link>

      <PageHeader
        title={teacher.full_name}
        description={
          teacher.functional_id
            ? `Matrícula ${teacher.functional_id} · ${teacher.weekly_teaching_periods} períodos de regência por semana`
            : `${teacher.weekly_teaching_periods} períodos de regência por semana`
        }
        badge={
          <Badge variant={teacher.status === "active" ? "success" : "danger"}>
            {teacher.status === "active" ? "Ativo" : "Inativo"}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {created === "1" ? (
            <div className="mb-5">
              <Alert tone="success" title="Professor cadastrado">
                Agora você pode atribuí-lo na grade das turmas e conferir a
                distribuição em Cargas horárias.
              </Alert>
            </div>
          ) : null}
          <TeacherForm
            teacher={teacher}
            disciplines={disciplineOptions}
            profiles={profiles.data ?? []}
            weeklyCapacity={weeklyCapacity}
          />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Professores não são excluídos: são desativados para preservar o
                histórico de horários.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <TeacherStatusButton
                id={teacher.id}
                status={teacher.status}
                size="md"
              />
              <p className="text-xs text-slate-500">
                Um professor inativo não recebe novas aulas, mas permanece nos
                horários já aprovados.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resumo da carga</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Regência</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {teacher.weekly_teaching_periods} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Planejamento</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {teacher.weekly_planning_periods} períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Total semanal</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {teacher.weekly_teaching_periods +
                    teacher.weekly_planning_periods}{" "}
                  períodos
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Horas contratuais</span>
                <span className="text-xs text-slate-600">
                  {teacher.contract_hours !== null
                    ? `${teacher.contract_hours} h`
                    : "não informadas"}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Criado em</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {formatDateTime(teacher.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Última alteração</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(teacher.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Alert tone="info" title="Próximo passo">
            A distribuição das disciplinas por turma será definida em{" "}
            <strong>Turmas</strong>. Aqui ficam apenas as habilitações do
            professor.
          </Alert>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Planejamento e regência são contabilizados separadamente. O
            planejamento nunca aparece na grade da turma.
          </p>
        </div>
      </div>
    </>
  );
}
