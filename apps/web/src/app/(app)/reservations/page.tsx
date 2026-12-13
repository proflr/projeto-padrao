import { redirect } from "next/navigation";
import { CalendarDays, CalendarRange, Clock, Users } from "lucide-react";

import { CancelReservationButton } from "@/app/(app)/reservations/cancel-reservation-button";
import { ReservationForm } from "@/app/(app)/reservations/reservation-form";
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
  getReservationContext,
  listReservations,
} from "@/lib/data/reservations";
import {
  addDaysIso,
  cn,
  isoWeekday,
  nextActiveDate,
  todayIn,
  WEEKDAY_SHORT_LABELS,
} from "@/lib/utils";

export const metadata = {
  title: "Reservas de ambientes",
};

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function mondayOf(date: string): string {
  return addDaysIso(date, -(isoWeekday(date) - 1));
}

function formatDatePt(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ environment?: string; week?: string }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "environment.reserve")) {
    return <AccessDenied />;
  }

  const context = await getReservationContext(session.id);

  if (context.error || !context.data) {
    return (
      <>
        <PageHeader title="Reservas de ambientes" />
        <Alert tone="danger" title="Não foi possível carregar os dados">
          {context.error}
        </Alert>
      </>
    );
  }

  const { settings, environments, teachers, classes, ownTeacher } =
    context.data;
  const isStaff = can(session.profile.role, "school.manage");
  const canReserve = isStaff || Boolean(ownTeacher);
  const params = await searchParams;

  const today = todayIn(settings.timezone);
  const defaultReservationDate = nextActiveDate(today, settings.active_weekdays);
  const environmentId = environments.some(
    (environment) => environment.id === params.environment,
  )
    ? params.environment
    : environments[0]?.id;

  const weekDate =
    params.week && isValidIsoDate(params.week) ? params.week : today;
  const monday = mondayOf(weekDate);

  const weekDays = [...settings.active_weekdays]
    .sort((a, b) => a - b)
    .map((weekday) => ({ weekday, date: addDaysIso(monday, weekday - 1) }));

  const from = weekDays[0]?.date ?? monday;
  const to = weekDays[weekDays.length - 1]?.date ?? addDaysIso(monday, 4);

  const [weekReservations, upcoming] = await Promise.all([
    environmentId
      ? listReservations({ environmentId, from, to })
      : Promise.resolve({ data: [], error: null }),
    listReservations({
      from: today,
      teacherId: isStaff ? undefined : ownTeacher?.id,
      limit: 100,
    }),
  ]);

  const reserved = new Map(
    (weekReservations.data ?? [])
      .filter((reservation) => reservation.status === "reserved")
      .map((reservation) => [
        `${reservation.reservation_date}-${reservation.period}`,
        reservation,
      ]),
  );

  const environmentName =
    environments.find((environment) => environment.id === environmentId)
      ?.name ?? "Ambiente";

  const nextReservations = (upcoming.data ?? []).filter(
    (reservation) => reservation.status === "reserved",
  );

  return (
    <>
      <PageHeader
        title="Reservas de ambientes"
        description="Reserve laboratórios, biblioteca, sala de vídeo e outros espaços em dias letivos, por aula. O calendário segue a semana da escola (segunda a sexta por padrão)."
        badge={
          <Badge variant="neutral">
            {environments.length} ambiente(s) ativo(s)
          </Badge>
        }
      />

      {!canReserve ? (
        <Alert tone="warning" title="Cadastro docente não vinculado">
          Sua conta ainda não está ligada a um professor. Peça à coordenação
          para vincular antes de reservar.
        </Alert>
      ) : null}

      {environments.length === 0 ? (
        <Alert tone="warning" title="Nenhum ambiente ativo">
          A coordenação precisa cadastrar e ativar ambientes para reservas.
        </Alert>
      ) : null}

      {canReserve && environments.length > 0 ? (
        <ReservationForm
          environments={environments.map((environment) => ({
            id: environment.id,
            name: environment.name,
          }))}
          teachers={teachers.map((teacher) => ({
            id: teacher.id,
            full_name: teacher.full_name,
          }))}
          classes={classes.map((schoolClass) => ({
            id: schoolClass.id,
            name: schoolClass.name,
          }))}
          defaultEnvironmentId={environmentId}
          defaultDate={defaultReservationDate}
          periodsPerDay={settings.periods_per_day}
          isStaff={isStaff}
          ownTeacherName={ownTeacher?.full_name}
        />
      ) : null}

      <div>
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Semana de {formatDatePt(monday)}</CardTitle>
              <CardDescription>
                Ocupação de {environmentName} por dia e aula.
              </CardDescription>
            </div>
            <CalendarRange
              className="h-5 w-5 shrink-0 text-slate-300"
              aria-hidden
            />
          </CardHeader>
          <CardContent className="space-y-3">
            <form method="get" className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-xs font-medium text-slate-500">
                <span className="mb-1 block">Ambiente</span>
                <select
                  name="environment"
                  defaultValue={environmentId ?? ""}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                >
                  {environments.map((environment) => (
                    <option key={environment.id} value={environment.id}>
                      {environment.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-500">
                <span className="mb-1 block">Semana</span>
                <input
                  type="date"
                  name="week"
                  defaultValue={weekDate}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Ver
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-separate border-spacing-0.5 text-center">
                <thead>
                  <tr>
                    <th className="w-10 text-[10px] font-medium text-slate-400">
                      Aula
                    </th>
                    {weekDays.map((day) => (
                      <th
                        key={day.weekday}
                        className="px-1 text-[10px] font-medium text-slate-400"
                      >
                        {WEEKDAY_SHORT_LABELS[day.weekday] ?? day.weekday}
                        <span className="block text-[9px] font-normal text-slate-300">
                          {day.date.slice(8, 10)}/{day.date.slice(5, 7)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from(
                    { length: settings.periods_per_day },
                    (_, index) => index + 1,
                  ).map((period) => (
                    <tr key={period}>
                      <th className="text-[10px] font-medium text-slate-300">
                        {period}ª
                      </th>
                      {weekDays.map((day) => {
                        const reservation = reserved.get(
                          `${day.date}-${period}`,
                        );
                        const mine =
                          reservation?.teacher_id === ownTeacher?.id;

                        return (
                          <td
                            key={day.weekday}
                            className={cn(
                              "h-9 rounded border px-0.5 align-middle text-[9px]",
                              reservation
                                ? mine
                                  ? "border-brand-200 bg-brand-50 font-medium text-brand-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600"
                                : "border-slate-100 bg-white text-slate-200",
                            )}
                            title={
                              reservation
                                ? isStaff || mine
                                  ? `${reservation.teacher_name} · ${reservation.environment_name}`
                                  : `Ocupado · ${reservation.environment_name}`
                                : "Livre"
                            }
                          >
                            {reservation
                              ? isStaff || mine
                                ? reservation.teacher_name.split(" ")[0]
                                : "Ocupado"
                              : "livre"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Próximas reservas</CardTitle>
            <CardDescription>
              {isStaff
                ? "Todas as reservas a partir de hoje."
                : "Suas reservas a partir de hoje."}
            </CardDescription>
          </div>
          <CalendarDays
            className="h-5 w-5 shrink-0 text-slate-300"
            aria-hidden
          />
        </CardHeader>
        <CardContent className="px-0">
          {upcoming.error ? (
            <div className="px-5 pb-4">
              <Alert tone="danger">{upcoming.error}</Alert>
            </div>
          ) : null}

          {nextReservations.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Data</th>
                    <th className="px-3 py-2 font-medium">Aula</th>
                    <th className="px-3 py-2 font-medium">Ambiente</th>
                    <th className="px-3 py-2 font-medium">Professor</th>
                    <th className="px-3 py-2 font-medium">Turma</th>
                    <th className="px-3 py-2 font-medium">Observações</th>
                    <th className="px-5 py-2 text-right font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {nextReservations.map((reservation) => (
                    <tr key={reservation.id}>
                      <td className="px-5 py-2.5">
                        <span className="font-medium text-slate-800">
                          {formatDatePt(reservation.reservation_date)}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {WEEKDAY_SHORT_LABELS[
                            isoWeekday(reservation.reservation_date)
                          ] ?? ""}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {reservation.period}ª
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {reservation.environment_name}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {reservation.teacher_name}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {reservation.class_name ?? "—"}
                      </td>
                      <td className="max-w-56 truncate px-3 py-2.5 text-xs text-slate-500">
                        {reservation.notes ?? "—"}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex justify-end">
                          {isStaff ||
                          reservation.teacher_id === ownTeacher?.id ? (
                            <CancelReservationButton id={reservation.id} />
                          ) : (
                            <span className="text-[11px] text-slate-300">
                              Somente leitura
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <Clock className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma reserva futura
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Use o formulário para reservar um ambiente.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Reservas são exclusivas: um ambiente não pode ter duas reservas no mesmo
        dia e aula. Ao cancelar, o registro fica no histórico e a aula volta a
        ficar livre.
      </p>
    </>
  );
}
