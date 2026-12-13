import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarClock, ClipboardList, Info } from "lucide-react";

import { PlanningForm } from "@/app/(app)/planning/planning-form";
import { PlanningStatusButton } from "@/app/(app)/planning/planning-status-button";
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
import { getPlanningCategory } from "@/lib/data/planning";
import { getSchoolSettings } from "@/lib/data/settings";
import { disciplineColor } from "@/lib/discipline-colors";
import { cn, formatDateTime } from "@/lib/utils";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Editar categoria de planejamento",
};

export default async function EditPlanningCategoryPage({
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

  const [categoryResult, settings] = await Promise.all([
    getPlanningCategory(id),
    getSchoolSettings(),
  ]);

  if (categoryResult.error) {
    return (
      <>
        <Link
          href="/planning"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar para planejamentos
        </Link>
        <Alert tone="danger" title="Não foi possível carregar a categoria">
          {categoryResult.error}
        </Alert>
      </>
    );
  }

  if (!categoryResult.data) {
    notFound();
  }

  const category = categoryResult.data;
  const { created } = await searchParams;
  const color = disciplineColor(category.color_key);

  return (
    <>
      <Link
        href="/planning"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Voltar para planejamentos
      </Link>

      <PageHeader
        title={category.name}
        description={category.description ?? "Regras da categoria de planejamento."}
        badge={
          <>
            <span
              className={cn("h-2.5 w-2.5 rounded-full", color.dot)}
              aria-hidden
            />
            <Badge
              variant={category.status === "active" ? "success" : "danger"}
            >
              {category.status === "active" ? "Ativa" : "Inativa"}
            </Badge>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {created === "1" ? (
            <div className="mb-5">
              <Alert tone="success" title="Categoria cadastrada">
                As regras de dias e períodos já estão gravadas.
              </Alert>
            </div>
          ) : null}
          <PlanningForm
            category={category}
            weekdays={settings.data?.active_weekdays ?? [1, 2, 3, 4, 5]}
            periodsPerDay={settings.data?.periods_per_day ?? 9}
          />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Categorias não são excluídas: são desativadas para preservar o
                histórico de planejamentos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <PlanningStatusButton
                id={category.id}
                status={category.status}
                size="md"
              />
              <p className="text-xs text-slate-500">
                Uma categoria inativa não é usada em novos planejamentos, mas
                permanece nos registros já existentes.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Regras atuais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Chave</span>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                  {category.key}
                </code>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Presença</span>
                <span className="text-slate-700">
                  {category.requires_presence ? "Obrigatória" : "À distância"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Dias</span>
                <span className="tabular-nums text-slate-700">
                  {category.allowed_weekdays.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Períodos</span>
                <span className="tabular-nums text-slate-700">
                  {category.allowed_periods.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-500">Referência semanal</span>
                <span className="tabular-nums text-slate-700">
                  {category.default_weekly_periods ?? "—"}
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
                <span className="text-slate-500">Criada em</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarClock
                    className="h-3.5 w-3.5 text-slate-400"
                    aria-hidden
                  />
                  {formatDateTime(category.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Última alteração</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(category.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              <ClipboardList
                className="mr-1 inline h-3 w-3 align-[-1px]"
                aria-hidden
              />
              Planejamento aparece somente na grade individual do professor,
              nunca na grade da turma.
            </span>
          </p>
        </div>
      </div>
    </>
  );
}
