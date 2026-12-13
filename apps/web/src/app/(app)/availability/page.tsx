import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  CalendarClock,
  CircleAlert,
  ClipboardCheck,
  Pencil,
  Send,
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
import {
  AVAILABILITY_STATUS_BADGE,
  AVAILABILITY_STATUS_LABELS,
} from "@/lib/availability-status";
import {
  getAvailabilityForProfile,
  listAvailability,
} from "@/lib/data/availability";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Disponibilidades",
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

export default async function AvailabilityPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  const role = session.profile.role;

  if (!can(role, "availability.review")) {
    if (!can(role, "availability.submit")) {
      return <AccessDenied />;
    }

    const own = await getAvailabilityForProfile(session.id);

    if (own.error) {
      return (
        <Alert tone="danger" title="Não foi possível carregar sua disponibilidade">
          {own.error}
        </Alert>
      );
    }

    if (!own.data) {
      return (
        <Alert tone="warning" title="Cadastro docente não vinculado">
          Sua conta ainda não está ligada a um cadastro de professor. Peça à
          coordenação para vincular antes de informar a disponibilidade.
        </Alert>
      );
    }

    redirect(`/availability/${own.data.id}`);
  }

  const availability = await listAvailability();
  const items = availability.data ?? [];

  const submitted = items.filter(
    (teacher) => teacher.submission?.status === "submitted",
  ).length;
  const approved = items.filter(
    (teacher) => teacher.submission?.status === "approved",
  ).length;
  const adjustments = items.filter(
    (teacher) =>
      teacher.submission?.status === "changes_requested" ||
      teacher.submission?.status === "rejected",
  ).length;
  const missing = items.filter(
    (teacher) =>
      !teacher.submission || teacher.submission.status === "draft",
  ).length;

  return (
    <>
      <PageHeader
        title="Disponibilidades"
        description="Cada professor informa os períodos indisponíveis e preferenciais da semana. A coordenação analisa e decide antes de o motor usar os dados."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">
              {formatNumber(items.length)} professores
            </Badge>
          ) : null
        }
      />

      {availability.error ? (
        <Alert tone="danger" title="Não foi possível carregar as disponibilidades">
          {availability.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Aguardando análise"
            value={formatNumber(submitted)}
            hint="Enviadas e ainda sem decisão"
            icon={Send}
            tone="brand"
          />
          <StatCard
            label="Aprovadas"
            value={formatNumber(approved)}
            hint="Liberadas para o motor"
            icon={ClipboardCheck}
            tone="emerald"
          />
          <StatCard
            label="Ajustes ou rejeições"
            value={formatNumber(adjustments)}
            hint="Precisam de nova devolutiva"
            icon={CircleAlert}
            tone="amber"
          />
          <StatCard
            label="Sem envio"
            value={formatNumber(missing)}
            hint="Rascunho ou nenhum registro"
            icon={CalendarClock}
            tone="slate"
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Semana informada por professor</CardTitle>
            <CardDescription>
              Períodos sem marcação são considerados disponíveis. A grade usa a
              semana letiva configurada na escola.
            </CardDescription>
          </div>
          <CalendarCheck className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Professor</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-3 py-2 text-center font-medium">Indisponíveis</th>
                    <th className="px-3 py-2 text-center font-medium">Preferenciais</th>
                    <th className="px-3 py-2 font-medium">Enviado em</th>
                    <th className="px-3 py-2 font-medium">Análise</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((teacher) => {
                    const submission = teacher.submission;
                    const unavailable =
                      submission?.slots.filter(
                        (slot) => slot.kind === "unavailable",
                      ).length ?? 0;
                    const preferred =
                      submission?.slots.filter(
                        (slot) => slot.kind === "preferred",
                      ).length ?? 0;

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
                        <td className="px-3 py-3">
                          {submission ? (
                            <Badge
                              variant={
                                AVAILABILITY_STATUS_BADGE[submission.status]
                              }
                            >
                              {AVAILABILITY_STATUS_LABELS[submission.status]}
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Sem envio</Badge>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                          {unavailable > 0 ? (
                            <span className="font-medium text-rose-600">
                              {unavailable}
                            </span>
                          ) : (
                            0
                          )}
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                          {preferred}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500">
                          {submission?.submitted_at
                            ? formatDateTime(submission.submitted_at)
                            : "—"}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500">
                          {submission?.reviewed_at && submission.reviewer ? (
                            <span>
                              {submission.reviewer.full_name}
                              <span className="block text-slate-400">
                                {formatDateTime(submission.reviewed_at)}
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end">
                            <Link
                              href={`/availability/${teacher.id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              {submission?.status === "submitted"
                                ? "Analisar"
                                : "Editar"}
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
              <CalendarCheck className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhum professor cadastrado
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Cadastre professores para que eles possam informar a
                disponibilidade semanal.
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
