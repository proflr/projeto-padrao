import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Download, History, Table2 } from "lucide-react";

import { RestoreButton } from "@/app/(app)/schedule/history/restore-button";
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
import { listProfiles } from "@/lib/data/profiles";
import { listScheduleVersions } from "@/lib/data/schedule";
import {
  ENGINE_STATUS_LABELS,
  SCHEDULE_MODE_LABELS,
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import type { Json } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils";

export const metadata = {
  title: "Histórico de versões",
};

function statNumber(stats: Json, key: string): number {
  if (stats && typeof stats === "object" && !Array.isArray(stats)) {
    const value = (stats as Record<string, Json>)[key];
    return typeof value === "number" ? value : 0;
  }

  return 0;
}

export default async function ScheduleHistoryPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "history.view")) {
    return <AccessDenied />;
  }

  const [versions, profiles] = await Promise.all([
    listScheduleVersions(100),
    listProfiles(),
  ]);

  const profilesById = new Map(
    (profiles.data ?? []).map((profile) => [profile.id, profile]),
  );
  const versionsById = new Map(
    (versions.data ?? []).map((version) => [version.id, version]),
  );

  return (
    <>
      <Link
        href="/schedule"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para montagem
      </Link>

      <PageHeader
        title="Histórico de versões"
        description="Toda montagem, simulação, otimização e restauração fica registrada. Restaurar cria um novo rascunho: nada substitui a grade aprovada sem nova aprovação."
        badge={
          <Badge variant="neutral">
            {(versions.data ?? []).length} versão(ões)
          </Badge>
        }
      />

      {versions.error ? (
        <Alert tone="danger" title="Não foi possível carregar o histórico">
          {versions.error}
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Linha do tempo</CardTitle>
            <CardDescription>
              Da mais recente para a mais antiga, com autor, situação e
              resultados do motor.
            </CardDescription>
          </div>
          <History className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {(versions.data ?? []).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Versão</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-3 py-2 font-medium">Modalidade</th>
                    <th className="px-3 py-2 font-medium">Motor</th>
                    <th className="px-3 py-2 text-center font-medium">Aulas</th>
                    <th className="px-3 py-2 text-center font-medium">%</th>
                    <th className="px-3 py-2 font-medium">Criada por</th>
                    <th className="px-3 py-2 font-medium">Aprovação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(versions.data ?? []).map((version) => {
                    const creator = version.created_by
                      ? profilesById.get(version.created_by)
                      : undefined;
                    const approver = version.approved_by
                      ? profilesById.get(version.approved_by)
                      : undefined;
                    const base = version.base_version_id
                      ? versionsById.get(version.base_version_id)
                      : undefined;

                    return (
                      <tr key={version.id} className="align-middle">
                        <td className="px-5 py-3">
                          <Link
                            href={`/schedule/${version.id}`}
                            className="block max-w-[260px] truncate font-medium text-slate-800 hover:text-brand-700"
                          >
                            {version.name}
                          </Link>
                          {base ? (
                            <p className="max-w-[260px] truncate text-[11px] text-slate-400">
                              Baseada em {base.name}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={SCHEDULE_STATUS_BADGE[version.status]}>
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
                          {statNumber(version.stats, "fill_percentage")}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500">
                          <span className="block text-slate-700">
                            {creator?.full_name ?? "Sistema"}
                          </span>
                          {formatDateTime(version.created_at)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500">
                          {version.approved_at ? (
                            <>
                              <span className="block text-slate-700">
                                {approver?.full_name ?? "Coordenação"}
                              </span>
                              {formatDateTime(version.approved_at)}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/schedule/${version.id}`}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
                            >
                              <Table2 className="h-3 w-3" aria-hidden />
                              Abrir
                            </Link>
                            <a
                              href={`/api/export?format=xlsx&version=${version.id}&scope=all`}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
                            >
                              <Download className="h-3 w-3" aria-hidden />
                              XLSX
                            </a>
                            {version.status !== "draft" ? (
                              <RestoreButton
                                versionId={version.id}
                                versionName={version.name}
                              />
                            ) : null}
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
              <History className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma versão registrada
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Monte os horários para começar a linha do tempo.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
