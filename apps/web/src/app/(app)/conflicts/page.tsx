import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Info,
  TriangleAlert,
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
  getScheduleContext,
  getScheduleVersion,
  listScheduleVersions,
} from "@/lib/data/schedule";
import {
  detectContextConflicts,
  detectVersionConflicts,
  SEVERITY_LABELS,
  SEVERITY_ORDER,
  type ConflictSeverity,
} from "@/lib/schedule/conflicts";
import { SCHEDULE_STATUS_LABELS } from "@/lib/schedule-status";
import { cn, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export const metadata = {
  title: "Conflitos",
};

const SEVERITY_BADGE: Record<
  ConflictSeverity,
  "danger" | "warning" | "info"
> = {
  critical: "danger",
  warning: "warning",
  info: "info",
};

function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: "danger" | "warning" | "info" | "success";
}) {
  const tones = {
    danger: "bg-rose-50 text-rose-600",
    warning: "bg-amber-50 text-amber-600",
    info: "bg-sky-50 text-sky-600",
    success: "bg-emerald-50 text-emerald-600",
  } as const;

  const Icon =
    tone === "danger"
      ? CircleAlert
      : tone === "warning"
        ? TriangleAlert
        : tone === "info"
          ? Info
          : CheckCircle2;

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

export default async function ConflictsPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string }>;
}) {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "schedule.manage")) {
    return <AccessDenied />;
  }

  const { version: versionParam } = await searchParams;

  const [context, versions] = await Promise.all([
    getScheduleContext(),
    listScheduleVersions(50),
  ]);

  if (!context.data) {
    return (
      <>
        <PageHeader title="Conflitos" />
        <Alert tone="danger" title="Não foi possível carregar os dados">
          {context.error}
        </Alert>
      </>
    );
  }

  const versionList = versions.data ?? [];
  const approved = versionList.find((item) => item.status === "approved");
  const selectedVersion =
    versionList.find((item) => item.id === versionParam) ??
    approved ??
    versionList[0] ??
    null;

  const detail = selectedVersion
    ? await getScheduleVersion(selectedVersion.id)
    : null;

  const conflicts = [
    ...detectContextConflicts(context.data),
    ...(detail?.data
      ? detectVersionConflicts({
          version: detail.data.version,
          entries: detail.data.entries,
          context: context.data,
        })
      : []),
  ].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.type.localeCompare(b.type, "pt-BR"),
  );

  const counts = {
    critical: conflicts.filter((item) => item.severity === "critical").length,
    warning: conflicts.filter((item) => item.severity === "warning").length,
    info: conflicts.filter((item) => item.severity === "info").length,
  };

  return (
    <>
      <PageHeader
        title="Conflitos"
        description="Problemas dos cadastros e da versão de horário selecionada: carga, disponibilidade, ambientes, planejamento e aulas obrigatórias."
        badge={
          conflicts.length > 0 ? (
            <Badge variant="warning">{conflicts.length} ocorrência(s)</Badge>
          ) : (
            <Badge variant="success">Sem conflitos</Badge>
          )
        }
        actions={
          <Link
            href="/schedule"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden />
            Ir para montagem
          </Link>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Críticos"
          value={String(counts.critical)}
          hint="Impedem uma grade válida"
          tone={counts.critical > 0 ? "danger" : "success"}
        />
        <StatCard
          label="Avisos"
          value={String(counts.warning)}
          hint="Requerem conferência"
          tone={counts.warning > 0 ? "warning" : "success"}
        />
        <StatCard
          label="Informativos"
          value={String(counts.info)}
          hint="Pendências de cadastro"
          tone="info"
        />
        <StatCard
          label="Versão analisada"
          value={selectedVersion ? "1" : "0"}
          hint={
            selectedVersion
              ? `${selectedVersion.name} · ${SCHEDULE_STATUS_LABELS[selectedVersion.status]}`
              : "Nenhuma versão de horário"
          }
          tone="success"
        />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Versão analisada</CardTitle>
          <CardDescription>
            Sem versão selecionada, a análise usa a aprovada em vigor (ou a mais
            recente). Os conflitos de cadastro aparecem sempre.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {versionList.length > 0 ? (
            <form method="get" className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <label
                  htmlFor="version"
                  className="text-xs font-medium text-slate-500"
                >
                  Versão de horário
                </label>
                <select
                  id="version"
                  name="version"
                  defaultValue={selectedVersion?.id ?? ""}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  {versionList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {SCHEDULE_STATUS_LABELS[item.status]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Analisar
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-500">
              Nenhuma versão de horário foi montada ainda. Os conflitos de
              cadastro continuam listados abaixo.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Ocorrências</CardTitle>
            <CardDescription>
              Cada item traz gravidade, entidades envolvidas, período e sugestão
              de correção.
            </CardDescription>
          </div>
          <TriangleAlert
            className="h-5 w-5 shrink-0 text-slate-300"
            aria-hidden
          />
        </CardHeader>
        <CardContent>
          {conflicts.length > 0 ? (
            <ul className="space-y-2">
              {conflicts.map((conflict) => (
                <li
                  key={conflict.id}
                  className="rounded-lg border border-slate-100 bg-white p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Badge variant={SEVERITY_BADGE[conflict.severity]}>
                      {SEVERITY_LABELS[conflict.severity]}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">
                        {conflict.type}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {conflict.description}
                      </p>

                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                        {conflict.className ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            Turma: {conflict.className}
                          </span>
                        ) : null}
                        {conflict.teacher ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            Professor: {conflict.teacher}
                          </span>
                        ) : null}
                        {conflict.discipline ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            Disciplina: {conflict.discipline}
                          </span>
                        ) : null}
                        {conflict.environment ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            Ambiente: {conflict.environment}
                          </span>
                        ) : null}
                        {conflict.weekday && conflict.period ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            {WEEKDAY_SHORT_LABELS[conflict.weekday] ??
                              conflict.weekday}{" "}
                            {conflict.period}º
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1.5 text-[11px] text-brand-700">
                        Sugestão: {conflict.suggestion}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <CheckCircle2
                className="h-7 w-7 text-emerald-400"
                aria-hidden
              />
              <p className="text-sm font-medium text-slate-700">
                Nenhum conflito identificado
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Cadastros e versão selecionada estão coerentes entre si.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
