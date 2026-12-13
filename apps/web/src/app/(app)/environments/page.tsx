import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  DoorOpen,
  Pencil,
  Plus,
  SlidersHorizontal,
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
import { listEnvironments } from "@/lib/data/environments";
import { cn, formatNumber } from "@/lib/utils";

export const metadata = {
  title: "Ambientes escolares",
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

export default async function EnvironmentsPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "school.manage")) {
    return <AccessDenied />;
  }

  const environments = await listEnvironments();
  const items = environments.data ?? [];

  const active = items.filter((item) => item.status === "active").length;
  const withDisciplines = items.filter(
    (item) => item.discipline_ids.length > 0,
  ).length;
  const blockedPeriods = items.reduce(
    (total, item) => total + item.blocks.length,
    0,
  );

  return (
    <>
      <PageHeader
        title="Ambientes escolares"
        description="Laboratórios, biblioteca e demais espaços. Cada ambiente tem elegibilidade por disciplina, autorizações e bloqueios na semana."
        badge={
          items.length > 0 ? (
            <Badge variant="neutral">{formatNumber(items.length)} ambientes</Badge>
          ) : null
        }
        actions={
          <Link
            href="/environments/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Novo ambiente
          </Link>
        }
      />

      {environments.error ? (
        <Alert tone="danger" title="Não foi possível carregar os ambientes">
          {environments.error}
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Ambientes"
            value={formatNumber(items.length)}
            hint={`${active} ativo(s)`}
            icon={DoorOpen}
            tone="brand"
          />
          <StatCard
            label="Com disciplinas"
            value={formatNumber(withDisciplines)}
            hint="Elegibilidade definida"
            icon={SlidersHorizontal}
            tone="emerald"
          />
          <StatCard
            label="Períodos bloqueados"
            value={formatNumber(blockedPeriods)}
            hint="Somados na semana"
            icon={Users}
            tone="amber"
          />
        </section>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Espaços cadastrados</CardTitle>
            <CardDescription>
              Ambientes inativos permanecem no histórico e não entram em novas
              montagens.
            </CardDescription>
          </div>
          <DoorOpen className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
        </CardHeader>
        <CardContent className="px-0">
          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2 font-medium">Ambiente</th>
                    <th className="px-3 py-2 text-center font-medium">Capacidade</th>
                    <th className="px-3 py-2 text-center font-medium">Disciplinas</th>
                    <th className="px-3 py-2 text-center font-medium">Professores</th>
                    <th className="px-3 py-2 text-center font-medium">Turmas</th>
                    <th className="px-3 py-2 text-center font-medium">Bloqueios</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                    <th className="px-5 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((environment) => (
                    <tr key={environment.id} className="align-middle">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800">
                          {environment.name}
                        </p>
                        <p className="max-w-[280px] truncate text-xs text-slate-500">
                          {environment.description ?? "Sem descrição"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {environment.capacity ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {environment.discipline_ids.length}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {environment.teacher_ids.length}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {environment.class_ids.length}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700">
                        {environment.blocks.length}
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={
                            environment.status === "active"
                              ? "success"
                              : "danger"
                          }
                        >
                          {environment.status === "active"
                            ? "Ativo"
                            : "Inativo"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <Link
                            href={`/reservations?environment=${environment.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                            Reservas
                          </Link>
                          <Link
                            href={`/environments/${environment.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            Editar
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
              <DoorOpen className="h-7 w-7 text-slate-300" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                Nenhum ambiente cadastrado
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Cadastre os laboratórios e a biblioteca para controlar o uso dos
                espaços na montagem.
              </p>
              <Link
                href="/environments/new"
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-medium text-white transition hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Novo ambiente
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
