import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, FileSpreadsheet, Printer, Table2 } from "lucide-react";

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
  listScheduleVersions,
} from "@/lib/data/schedule";
import {
  SCHEDULE_STATUS_BADGE,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/schedule-status";
import type { Json } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils";

export const metadata = {
  title: "Exportar horários",
};

function statNumber(stats: Json, key: string): number {
  if (stats && typeof stats === "object" && !Array.isArray(stats)) {
    const value = (stats as Record<string, Json>)[key];
    return typeof value === "number" ? value : 0;
  }

  return 0;
}

export default async function ExportsPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "export.manage")) {
    return <AccessDenied />;
  }

  const [approved, versions] = await Promise.all([
    getApprovedScheduleVersion(),
    listScheduleVersions(20),
  ]);

  const current = approved.data;

  return (
    <>
      <PageHeader
        title="Exportar horários"
        description="Gere arquivos reais em Excel e PDF, ou abra a visualização de impressão. A exportação usa exatamente os dados da versão escolhida."
        badge={
          current ? (
            <Badge variant="success">Em vigor: {current.name}</Badge>
          ) : (
            <Badge variant="neutral">Sem grade aprovada</Badge>
          )
        }
      />

      {approved.error ? (
        <Alert tone="danger" title="Não foi possível carregar a grade">
          {approved.error}
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Excel completo",
            description: "Turmas, professores, carga, planejamento e resumo.",
            href: current
              ? `/api/export?format=xlsx&version=${current.id}&scope=all`
              : null,
            icon: FileSpreadsheet,
          },
          {
            title: "PDF completo",
            description: "Grades prontas para impressão em A4 paisagem.",
            href: current
              ? `/api/export?format=pdf&version=${current.id}&scope=all`
              : null,
            icon: Download,
          },
          {
            title: "Impressão",
            description: "Visualização por turma ou professor.",
            href: current ? `/print/${current.id}` : null,
            icon: Printer,
          },
          {
            title: "Grade em tela",
            description: "Abra a versão aprovada no navegador.",
            href: current ? `/schedule/${current.id}` : null,
            icon: Table2,
          },
        ].map((item) => {
          const Icon = item.icon;
          const content = (
            <>
              <Icon className="h-5 w-5 text-slate-400" aria-hidden />
              <p className="mt-2 text-sm font-medium text-slate-800">
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
            </>
          );

          return item.href ? (
            <Link
              key={item.title}
              href={item.href}
              className="rounded-lg border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/40"
            >
              {content}
            </Link>
          ) : (
            <div
              key={item.title}
              className="cursor-not-allowed rounded-lg border border-dashed border-slate-200 p-4 opacity-60"
            >
              {content}
            </div>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Versões disponíveis</CardTitle>
          <CardDescription>
            A exportação identifica a versão; rascunhos não são a grade oficial.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {(versions.data ?? []).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Versão</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-3 py-2 text-center font-medium">Aulas</th>
                    <th className="px-3 py-2 font-medium">Criada em</th>
                    <th className="px-5 py-2 text-right font-medium">Exportar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(versions.data ?? []).map((version) => (
                    <tr key={version.id}>
                      <td className="px-5 py-2.5">
                        <Link
                          href={`/schedule/${version.id}`}
                          className="font-medium text-slate-800 hover:text-brand-700"
                        >
                          {version.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={SCHEDULE_STATUS_BADGE[version.status]}>
                          {SCHEDULE_STATUS_LABELS[version.status]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                        {statNumber(version.stats, "lessons_assigned")}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {formatDateTime(version.created_at)}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex justify-end gap-2 text-[11px] font-medium">
                          <a
                            href={`/api/export?format=xlsx&version=${version.id}&scope=all`}
                            className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                          >
                            XLSX
                          </a>
                          <a
                            href={`/api/export?format=pdf&version=${version.id}&scope=all`}
                            className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                          >
                            PDF
                          </a>
                          <Link
                            href={`/print/${version.id}`}
                            target="_blank"
                            className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                          >
                            Imprimir
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Nenhuma versão montada ainda.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
