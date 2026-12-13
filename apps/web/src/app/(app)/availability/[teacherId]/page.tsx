import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, Info } from "lucide-react";

import { AvailabilityEditor } from "@/app/(app)/availability/[teacherId]/availability-editor";
import { AvailabilityReview } from "@/app/(app)/availability/[teacherId]/availability-review";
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
  AVAILABILITY_STATUS_BADGE,
  AVAILABILITY_STATUS_LABELS,
} from "@/lib/availability-status";
import {
  getAvailabilityForProfile,
  getAvailabilityForTeacher,
} from "@/lib/data/availability";
import { getSchoolSettings } from "@/lib/data/settings";
import { formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Disponibilidade do professor",
};

export default async function TeacherAvailabilityPage({
  params,
}: {
  params: Promise<{ teacherId: string }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  const { teacherId } = await params;

  if (!UUID_PATTERN.test(teacherId)) {
    notFound();
  }

  const role = session.profile.role;
  const isStaff = can(role, "availability.review");

  if (!isStaff) {
    if (!can(role, "availability.submit")) {
      return <AccessDenied />;
    }

    const own = await getAvailabilityForProfile(session.id);

    if (!own.data || own.data.id !== teacherId) {
      return <AccessDenied />;
    }
  }

  const [availability, settings] = await Promise.all([
    getAvailabilityForTeacher(teacherId),
    getSchoolSettings(),
  ]);

  if (availability.error) {
    return (
      <>
        <Link
          href="/availability"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para disponibilidades
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a disponibilidade">
          {availability.error}
        </Alert>
      </>
    );
  }

  if (!availability.data) {
    notFound();
  }

  const teacher = availability.data;
  const submission = teacher.submission;
  const weekdays = settings.data?.active_weekdays ?? [1, 2, 3, 4, 5];
  const periodsPerDay = settings.data?.periods_per_day ?? 9;

  const unavailable =
    submission?.slots.filter((slot) => slot.kind === "unavailable").length ?? 0;
  const preferred =
    submission?.slots.filter((slot) => slot.kind === "preferred").length ?? 0;
  const weeklySlots = weekdays.length * periodsPerDay;

  return (
    <>
      <Link
        href={isStaff ? "/availability" : "/dashboard"}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        {isStaff ? "Voltar para disponibilidades" : "Voltar para o dashboard"}
      </Link>

      <PageHeader
        title={teacher.full_name}
        description={`Semana letiva de ${weekdays.length} dias × ${periodsPerDay} períodos = ${weeklySlots} períodos. Tudo em blocos de 50 minutos.`}
        badge={
          submission ? (
            <Badge variant={AVAILABILITY_STATUS_BADGE[submission.status]}>
              {AVAILABILITY_STATUS_LABELS[submission.status]}
            </Badge>
          ) : (
            <Badge variant="neutral">Sem envio</Badge>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <AvailabilityEditor
            teacher={teacher}
            weekdays={weekdays}
            periodsPerDay={periodsPerDay}
          />

          {isStaff && submission?.status === "submitted" ? (
            <AvailabilityReview submission={submission} />
          ) : null}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Resumo da semana</CardTitle>
              <CardDescription>
                Sem marcação, o período conta como disponível.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Períodos da semana</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {weeklySlots}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Indisponíveis</span>
                <span className="tabular-nums font-medium text-rose-600">
                  {unavailable}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Preferenciais</span>
                <span className="tabular-nums font-medium text-emerald-600">
                  {preferred}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Disponíveis</span>
                <span className="tabular-nums text-slate-700">
                  {weeklySlots - unavailable}
                </span>
              </div>
            </CardContent>
          </Card>

          {submission ? (
            <Card>
              <CardHeader>
                <CardTitle>Registro</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Enviado em</span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarClock
                      className="h-3.5 w-3.5 text-slate-400"
                      aria-hidden
                    />
                    {submission.submitted_at
                      ? formatDateTime(submission.submitted_at)
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Analisado em</span>
                  <span className="text-xs text-slate-600">
                    {submission.reviewed_at
                      ? formatDateTime(submission.reviewed_at)
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Responsável</span>
                  <span className="text-xs text-slate-600">
                    {submission.reviewer?.full_name ?? "—"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {submission?.status === "approved" ? (
            <Alert tone="success" title="Disponibilidade aprovada">
              O motor de horários pode usar esta semana nas montagens.
            </Alert>
          ) : null}

          {submission?.status === "changes_requested" ? (
            <Alert tone="warning" title="Ajustes solicitados">
              Revise os períodos e envie novamente após as correções.
            </Alert>
          ) : null}

          {submission?.status === "rejected" ? (
            <Alert tone="danger" title="Disponibilidade rejeitada">
              Veja a devolutiva, ajuste a semana e envie uma nova versão.
            </Alert>
          ) : null}

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Disponibilidade é diferente de carga horária: ela indica quando o
            professor pode ser alocado, não quantas aulas ele leciona.
          </p>
        </div>
      </div>
    </>
  );
}
