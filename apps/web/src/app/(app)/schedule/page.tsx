import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  DoorOpen,
  Eye,
  GraduationCap,
  History,
  Sparkles,
  Table2,
  TriangleAlert,
  Users,
} from "lucide-react";

import { AssistantChat } from "@/app/(app)/assistant/assistant-chat";
import { GenerateForm } from "@/app/(app)/schedule/generate-form";
import { SchedulePreview } from "@/app/(app)/schedule/preview-panel";
import { isAiConfigured } from "@/lib/ai/client";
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
  getScheduleContext,
  getScheduleVersion,
  listScheduleVersions,
} from "@/lib/data/schedule";
import {
  ENGINE_STATUS_LABELS,
  SCHEDULE_MODE_LABELS,
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import type { Json } from "@/lib/types/database";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Montagem de horários",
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

function ChecklistItem({
  done,
  label,
  hint,
  href,
}: {
  done: boolean;
  label: string;
  hint: string;
  href: string;
}) {
  return (
    <li className="flex items-start gap-2.5 py-2">
      <span
        className={cn(
          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          done
            ? "bg-emerald-50 text-emerald-600"
            : "bg-amber-50 text-amber-600",
        )}
      >
        {done ? (
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={href}
          className="text-sm font-medium text-slate-800 hover:text-brand-700"
        >
          {label}
        </Link>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
    </li>
  );
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{
    version?: string;
    view?: string;
    class?: string;
    teacher?: string;
    created?: string;
  }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "schedule.manage")) {
    return <AccessDenied />;
  }

  const [context, versions, approved] = await Promise.all([
    getScheduleContext(),
    listScheduleVersions(30),
    getApprovedScheduleVersion(),
  ]);

  const paramsValue = await searchParams;
  const fallbackVersion = (versions.data ?? [])[0] ?? approved.data ?? null;
  const requestedVersionId =
    paramsValue.version && UUID_PATTERN.test(paramsValue.version)
      ? paramsValue.version
      : null;
  const previewVersionId = requestedVersionId ?? fallbackVersion?.id ?? null;
  const previewDetail = previewVersionId
    ? await getScheduleVersion(previewVersionId)
    : null;
  const preview = previewDetail?.data ?? null;
  const view =
    paramsValue.view === "teachers"
      ? "teachers"
      : paramsValue.view === "general"
        ? "general"
        : "classes";
  const weekdays = context.data?.settings.active_weekdays ?? [1, 2, 3, 4, 5];
  const periodsPerDay = context.data?.settings.periods_per_day ?? 9;

  const previewLessons =
    preview?.entries.filter((entry) => entry.kind === "lesson") ?? [];
  const previewClasses = (preview?.classes ?? []).filter((schoolClass) =>
    previewLessons.some((entry) => entry.class_id === schoolClass.id),
  );
  const previewTeacherIds = [
    ...new Set(
      (preview?.entries ?? [])
        .map((entry) => entry.teacher_id)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const selectedClassId =
    paramsValue.class && previewClasses.some((item) => item.id === paramsValue.class)
      ? paramsValue.class
      : previewClasses[0]?.id;
  const selectedTeacherId =
    paramsValue.teacher && previewTeacherIds.includes(paramsValue.teacher)
      ? paramsValue.teacher
      : previewTeacherIds[0];

  const teachers = (context.data?.teachers ?? []).filter(
    (teacher) => teacher.status === "active",
  );
  const classes = (context.data?.classes ?? []).filter(
    (schoolClass) => schoolClass.status === "active",
  );
  const closedClasses = classes.filter(
    (schoolClass) =>
      schoolClass.allocated_periods === schoolClass.weekly_capacity,
  );
  const approvedAvailability = Object.values(
    context.data?.availability ?? {},
  ).filter((info) => info.submission?.status === "approved").length;
  const environments = (context.data?.environments ?? []).filter(
    (environment) => environment.status === "active",
  );
  const hasClasses = classes.some(
    (schoolClass) => schoolClass.disciplines.length > 0,
  );

  return (
    <>
      <PageHeader
        title="Montagem de horários"
        description="O motor calcula a grade respeitando carga, disponibilidade, ambientes e planejamento. Cada resultado vira um rascunho revisável antes da aprovação."
        badge={
          approved.data ? (
            <Badge variant="success">
              Aprovada: {approved.data.name}
            </Badge>
          ) : (
            <Badge variant="neutral">Nenhuma versão aprovada</Badge>
          )
        }
        actions={
          <Link
            href="/schedule/history"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" aria-hidden />
            Histórico de versões
          </Link>
        }
      />

      {paramsValue.created === "1" ? (
        <Alert tone="success" title="Montagem concluída">
          A grade gerada já aparece na visão abaixo. Revise antes de aprovar.
        </Alert>
      ) : null}

      {context.error ? (
        <Alert tone="danger" title="Não foi possível carregar os dados da montagem">
          {context.error}
        </Alert>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Professores ativos"
          value={formatNumber(teachers.length)}
          hint="Com carga em períodos"
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="Turmas com grade fechada"
          value={`${closedClasses.length}/${classes.length}`}
          hint="Soma igual à capacidade"
          icon={GraduationCap}
          tone="emerald"
        />
        <StatCard
          label="Disponibilidades aprovadas"
          value={formatNumber(approvedAvailability)}
          hint="Restrições liberadas para o motor"
          icon={CalendarCheck}
          tone="amber"
        />
        <StatCard
          label="Ambientes ativos"
          value={formatNumber(environments.length)}
          hint="Laboratórios e biblioteca"
          icon={DoorOpen}
          tone="slate"
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <GenerateForm
            hasApprovedVersion={Boolean(approved.data)}
            hasClasses={hasClasses}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Prontidão</CardTitle>
            <CardDescription>
              O motor avisa quando algo impede a grade, mas estes itens evitam
              tentativas vazias.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100">
              <ChecklistItem
                done={teachers.length > 0}
                label="Professores cadastrados"
                hint={`${teachers.length} ativo(s) com carga de regência.`}
                href="/teachers"
              />
              <ChecklistItem
                done={classes.length > 0 && closedClasses.length === classes.length}
                label="Grades das turmas fechadas"
                hint={`${closedClasses.length} de ${classes.length} turma(s) com a semana completa.`}
                href="/classes"
              />
              <ChecklistItem
                done={approvedAvailability > 0}
                label="Disponibilidades aprovadas"
                hint={`${approvedAvailability} aprovada(s). Indisponibilidades valem mesmo sem aprovação.`}
                href="/availability"
              />
              <ChecklistItem
                done={Boolean(approved.data)}
                label="Versão aprovada de referência"
                hint={
                  approved.data
                    ? approved.data.name
                    : "Necessária para a modalidade parcial."
                }
                href={approved.data ? `/schedule/${approved.data.id}` : "/schedule"}
              />
            </ul>
          </CardContent>
        </Card>
      </div>

      {preview ? (
        <SchedulePreview
          detail={preview}
          versions={versions.data ?? []}
          view={view}
          selectedClassId={selectedClassId}
          selectedTeacherId={selectedTeacherId}
          weekdays={weekdays}
          periodsPerDay={periodsPerDay}
        />
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <Eye className="h-7 w-7 text-slate-300" aria-hidden />
            <p className="text-sm font-medium text-slate-700">
              Nenhuma versão para visualizar
            </p>
            <p className="max-w-sm text-xs text-slate-500">
              Monte os horários acima: a grade aparece aqui assim que o motor
              terminar.
            </p>
          </CardContent>
        </Card>
      )}

      <section className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Sparkles className="h-4 w-4 text-brand-500" aria-hidden />
              Assistente da montagem
            </h2>
            <p className="text-xs text-slate-500">
              Peça análise de conflitos, ajustes ou uma nova montagem sem sair
              desta aba. Ele usa o contexto da versão selecionada.
            </p>
          </div>
          <Link
            href="/assistant"
            className="text-xs font-medium text-brand-700 hover:text-brand-800"
          >
            Abrir assistente completo
          </Link>
        </div>
        <AssistantChat
          configured={isAiConfigured()}
          contextVersion={
            preview
              ? { id: preview.version.id, name: preview.version.name }
              : undefined
          }
          suggestions={[
            "Quais são os conflitos desta versão?",
            "Otimize esta versão resolvendo os conflitos.",
            "Explique a carga horária dos professores.",
          ]}
          heightClassName="h-[24rem]"
        />
      </section>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Versões de horário</CardTitle>
            <CardDescription>
              Cada montagem é um rascunho. A aprovação substitui a versão
              anterior e fica registrada na auditoria.
            </CardDescription>
          </div>
          <Table2 className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {versions.error ? (
            <div className="px-5 pb-4">
              <Alert tone="danger">{versions.error}</Alert>
            </div>
          ) : null}

          {(versions.data ?? []).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Versão</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-3 py-2 font-medium">Modalidade</th>
                    <th className="px-3 py-2 font-medium">Motor</th>
                    <th className="px-3 py-2 text-center font-medium">Aulas</th>
                    <th className="px-3 py-2 text-center font-medium">Preenchimento</th>
                    <th className="px-3 py-2 font-medium">Criada em</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(versions.data ?? []).map((version) => (
                    <tr key={version.id} className="align-middle">
                      <td className="px-5 py-3">
                        <p className="max-w-[260px] truncate font-medium text-slate-800">
                          {version.name}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={SCHEDULE_STATUS_BADGE[version.status]}
                        >
                          {SCHEDULE_STATUS_LABELS[version.status]}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {SCHEDULE_MODE_LABELS[version.mode] ?? version.mode}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {version.engine_status
                          ? (ENGINE_STATUS_LABELS[version.engine_status] ??
                            version.engine_status)
                          : "Manual"}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {statNumber(version.stats, "lessons_assigned")}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {statNumber(version.stats, "fill_percentage")}%
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500">
                        {formatDateTime(version.created_at)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end">
                          <Link
                            href={`/schedule/${version.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden />
                            Abrir
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
              <Sparkles className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma montagem ainda
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Preencha a grade das turmas e use o formulário acima para gerar a
                primeira versão.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
