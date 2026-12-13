import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ClipboardList,
  Pencil,
  Plus,
  Timer,
  Users,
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
import { listPlanningCategories } from "@/lib/data/planning";
import { disciplineColor } from "@/lib/discipline-colors";
import { cn, formatNumber, WEEKDAY_SHORT_LABELS } from "@/lib/utils";

export const metadata = {
  title: "Planejamentos",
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

export default async function PlanningPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const categories = await listPlanningCategories();
  const items = categories.data ?? [];

  const active = items.filter((item) => item.status === "active").length;
  const inPerson = items.filter((item) => item.requires_presence).length;
  const withDefault = items.filter(
    (item) => item.default_weekly_periods !== null,
  ).length;

  return (
    <>
      <PageHeader
        title="Planejamentos"
        description="Categorias de planejamento docente com identificação visual, presença e dias/períodos permitidos. Planejamento nunca entra na grade da turma."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">
              {formatNumber(items.length)} categorias
            </Badge>
          ) : null
        }
        actions={
          <Link
            href="/planning/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Nova categoria
          </Link>
        }
      />

      {categories.error ? (
        <Alert tone="danger" title="Não foi possível carregar as categorias">
          {categories.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Categorias"
            value={formatNumber(items.length)}
            hint={`${active} ativa(s)`}
            icon={ClipboardList}
            tone="brand"
          />
          <StatCard
            label="Com presença"
            value={formatNumber(inPerson)}
            hint="Exigem o professor na escola"
            icon={Users}
            tone="emerald"
          />
          <StatCard
            label="Com referência"
            value={formatNumber(withDefault)}
            hint="Períodos semanais sugeridos"
            icon={Timer}
            tone="amber"
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Categorias institucionais</CardTitle>
            <CardDescription>
              A grade individual do professor usa estas cores e regras. A
              exclusão é lógica: categorias são desativadas.
            </CardDescription>
          </div>
          <ClipboardList
            className="h-5 w-5 shrink-0 text-slate-300"
            aria-hidden
          />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Categoria</th>
                    <th className="px-3 py-2 font-medium">Chave</th>
                    <th className="px-3 py-2 text-center font-medium">Presença</th>
                    <th className="px-3 py-2 font-medium">Dias</th>
                    <th className="px-3 py-2 font-medium">Períodos</th>
                    <th className="px-3 py-2 text-center font-medium">Referência</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((category) => {
                    const color = disciplineColor(category.color_key);

                    return (
                      <tr key={category.id} className="align-middle">
                        <td className="px-5 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                "h-2.5 w-2.5 shrink-0 rounded-full",
                                color.dot,
                              )}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {category.name}
                              </p>
                              <p className="max-w-[260px] truncate text-xs text-slate-500">
                                {category.description ?? "Sem descrição"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {category.key}
                          </code>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Badge
                            variant={
                              category.requires_presence ? "warning" : "neutral"
                            }
                          >
                            {category.requires_presence ? "Sim" : "Não"}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600">
                          {category.allowed_weekdays
                            .map((day) => WEEKDAY_SHORT_LABELS[day] ?? day)
                            .join(", ")}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600">
                          {category.allowed_periods.length === 9 &&
                          category.allowed_periods.every(
                            (period, index) => period === index + 1,
                          )
                            ? "Todos"
                            : category.allowed_periods
                                .map((period) => `${period}º`)
                                .join(", ")}
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                          {category.default_weekly_periods ?? "—"}
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={
                              category.status === "active"
                                ? "success"
                                : "danger"
                            }
                          >
                            {category.status === "active"
                              ? "Ativa"
                              : "Inativa"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end">
                            <Link
                              href={`/planning/${category.id}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              Editar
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
              <ClipboardList className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhuma categoria cadastrada
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Crie as categorias de planejamento para organizar a grade
                individual dos professores.
              </p>
              <Link
                href="/planning/new"
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Nova categoria
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
