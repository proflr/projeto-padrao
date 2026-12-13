import { redirect } from "next/navigation";
import Link from "next/link";

import { AccessDenied } from "@/components/ui/access-denied";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  CalendarDays,
  Clock,
  DoorOpen,
  FileText,
  LayoutGrid,
  Settings,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { can } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getTeacherDashboard } from "@/lib/data/teacher-dashboard";
import { STATUS_LABELS } from "@/lib/utils";

export const metadata = {
  title: "Meu painel — Professor",
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof User;
  tone?: "brand" | "emerald" | "amber" | "sky" | "purple";
}) {
  const tones: Record<string, { bg: string; icon: string; text: string }> = {
    brand: { bg: "bg-blue-50", icon: "text-blue-600", text: "text-blue-600" },
    emerald: {
      bg: "bg-emerald-50",
      icon: "text-emerald-600",
      text: "text-emerald-600",
    },
    amber: { bg: "bg-amber-50", icon: "text-amber-600", text: "text-amber-600" },
    sky: { bg: "bg-sky-50", icon: "text-sky-600", text: "text-sky-600" },
    purple: {
      bg: "bg-purple-50",
      icon: "text-purple-600",
      text: "text-purple-600",
    },
  };

  const t = tones[tone];

  return (
    <Card
      className={cn(
        "relative overflow-hidden border-slate-100 transition-all duration-300 hover:border-blue-200/50 hover:shadow-md hover:-translate-y-1",
      )}
    >
      <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:opacity-40 transition-opacity">
        <div className="w-16 h-16 rounded-full {t.bg} blur-xl"></div>
      </div>
      <CardContent className="pt-6 pb-6 relative z-10 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl {t.bg} shadow-sm transition-transform duration-300 group-hover:scale-105">
          <Icon className={cn("h-5 w-5", t.icon)} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-[11px] {t.text} font-medium">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ProgressCard({
  label,
  value,
  max,
  hint,
}: {
  label: string;
  value: number;
  max: number;
  hint: string;
}) {
  const percentage = max > 0 ? Math.round((value / max) * 100) : 0;
  const isOver = value > max;

  return (
    <Card className="border-slate-100 shadow-sm">
      <CardContent className="pt-5 pb-5 px-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {label}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {value} / {max}
            </p>
          </div>
          <span className={cn(
            "text-xs font-medium",
            isOver ? "text-rose-600" : "text-emerald-600",
          )}>
            {percentage}%
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2">
          <div
            className={cn(
              "h-2 rounded-full transition-all duration-500",
              isOver
                ? "bg-rose-600"
                : percentage >= 100
                ? "bg-emerald-600"
                : "bg-brand-600",
            )}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">{hint}</p>
      </CardContent>
    </Card>
  );
}

export default async function TeacherPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  if (!can(session.profile.role, "dashboard.view")) {
    return <AccessDenied />;
  }

  const dashboard = await getTeacherDashboard(session.id);

  if (dashboard.error) {
    return (
      <>
        <PageHeader title="Meu painel" />
        <Alert tone="danger" title="Não foi possível carregar seus dados">
          {dashboard.error}
        </Alert>
      </>
    );
  }

  const data = dashboard.data;

  if (!data) {
    return (
      <>
        <PageHeader title="Meu painel" />
        <Alert tone="danger" title="Não foi possível carregar seus dados">
          Dados indisponíveis.
        </Alert>
      </>
    );
  }

  const { teacher: t, profile: p } = data;

  const statusVariant = (status?: string | null) =>
    status === "active" ? ("success" as const) : ("danger" as const);

  const firstName = p?.full_name.split(" ")[0] ?? "";

  const weeklyTeaching = Number(t?.weekly_teaching_periods) || 0;
  const weeklyPlanning = Number(t?.weekly_planning_periods) || 0;

  const actionCards = [
    {
      title: "Minhas reservas",
      description: "Ambientes reservados por você",
      icon: CalendarDays,
      href: "/reservations",
      tone: "brand" as const,
    },
    {
      title: "Meus planejamentos",
      description: "Planejamento docente por categoria",
      icon: FileText,
      href: "/planning",
      tone: "emerald" as const,
    },
    {
      title: "Meu horário",
      description: "Disponibilidade e aulas da semana",
      icon: Clock,
      href: "/availability",
      tone: "sky" as const,
    },
    {
      title: "Ambientes",
      description: "Salas e laboratórios da escola",
      icon: DoorOpen,
      href: "/environments",
      tone: "purple" as const,
    },
    {
      title: "Horário geral",
      description: "Grade completa da escola",
      icon: LayoutGrid,
      href: "/schedule",
      tone: "amber" as const,
      disabled: true,
    },
    {
      title: "Minhas configurações",
      description: "Dados da sua conta de acesso",
      icon: Settings,
      href: "/settings",
      tone: "brand" as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <div className="relative rounded-2xl border border-slate-100 bg-white p-6 md:p-8 overflow-hidden shadow-sm">
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-blue-50 rounded-full blur-3xl opacity-60"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-600 uppercase tracking-wider mb-1">
              Portal do professor
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              Olá, {firstName}
            </h1>
            <p className="mt-1 text-slate-600">
              Suas informações, reservas e horários em um só lugar.
            </p>
          </div>
          <Badge variant="neutral" className="px-3 py-1.5 text-sm font-medium border-slate-200 bg-slate-50 text-slate-700">
            Professor
          </Badge>
        </div>
      </div>

      {/* Estatísticas rápidas */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Matrícula funcional"
          value={t?.functional_id ?? "—"}
          hint="Seu registro docente"
          icon={User}
          tone="brand"
        />
        <StatCard
          label="Regência"
          value={weeklyTeaching}
          hint="Períodos de aula por semana"
          icon={CalendarDays}
          tone="emerald"
        />
        <StatCard
          label="Planejamento"
          value={weeklyPlanning}
          hint="Períodos de planejamento por semana"
          icon={FileText}
          tone="sky"
        />
        <StatCard
          label="Carga contratual"
          value={t?.contract_hours ?? "—"}
          hint="Horas contratuais"
          icon={Clock}
          tone="amber"
        />
      </section>

      {/* Progresso de carga horária */}
      {t && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ProgressCard
            label="Regência utilizada"
            value={weeklyTeaching}
            max={45}
            hint="Limite semanal de períodos de regência"
          />
          <ProgressCard
            label="Planejamento utilizado"
            value={weeklyPlanning}
            max={13}
            hint="Limite semanal de períodos de planejamento"
          />
          <ProgressCard
            label="Total de períodos"
            value={weeklyTeaching + weeklyPlanning}
            max={58}
            hint="Regência + planejamento semanal"
          />
        </div>
      )}

      {/* Cards de ação rápida */}
      <div className="grid gap-4 lg:grid-cols-3">
        {actionCards.map((card) => (
          <Card
            key={card.title}
            className={cn(
              "relative overflow-hidden border-slate-100 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer",
              card.disabled ? "opacity-70 pointer-events-none" : "",
            )}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-4">
              <div>
                <CardTitle className="text-slate-900 font-semibold">
                  {card.title}
                </CardTitle>
                <CardDescription className="mt-0.5 text-slate-600">
                  {card.description}
                </CardDescription>
              </div>
              <card.icon className="h-5 w-5 text-slate-300" aria-hidden />
            </CardHeader>
            <CardContent className="pt-2">
              {card.disabled ? (
                <Button
                  className="w-full"
                  variant="secondary"
                  disabled
                >
                  <Link href={card.href} className="w-full text-left text-slate-600" aria-disabled="true">
                    Ver {card.title.toLowerCase()}
                  </Link>
                </Button>
              ) : (
                <Button className="w-full" variant="secondary">
                  <Link href={card.href} className="w-full text-left text-slate-600">
                    Ver {card.title.toLowerCase()}
                  </Link>
                </Button>
              )}
              {card.disabled && (
                <p className="mt-3 text-xs text-slate-500">
                  Disponível após a coordenação montar e aprovar a grade.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Cadastro docente */}
      {t ? (
        <Card>
          <CardHeader>
            <CardTitle>Meu cadastro docente</CardTitle>
            <CardDescription>
              Informações cadastradas pela coordenação.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <dt className="text-slate-500">Nome</dt>
              <dd className="font-medium text-slate-900">
                {t.full_name}
              </dd>
              <dt className="text-slate-500">Matrícula funcional</dt>
              <dd className="font-medium text-slate-900">
                {t.functional_id ?? "—"}
              </dd>
              <dt className="text-slate-500">E-mail</dt>
              <dd className="font-medium text-slate-900">
                {t.email ?? "—"}
              </dd>
              <dt className="text-slate-500">Telefone</dt>
              <dd className="font-medium text-slate-900">
                {t.phone ?? "—"}
              </dd>
              <dt className="text-slate-500">Carga contratual</dt>
              <dd className="font-medium text-slate-900">
                {t.contract_hours ?? "—"} horas
              </dd>
              <dt className="text-slate-500">Períodos de regência</dt>
              <dd className="font-medium text-slate-900">
                {t.weekly_teaching_periods ?? "—"} por semana
              </dd>
              <dt className="text-slate-500">Períodos de planejamento</dt>
              <dd className="font-medium text-slate-900">
                {t.weekly_planning_periods ?? "—"} por semana
              </dd>
              <dt className="text-slate-500">Situação</dt>
              <dd>
                <Badge variant={statusVariant(t.status)}>
                  {STATUS_LABELS[t.status as keyof typeof STATUS_LABELS]}
                </Badge>
              </dd>
            </dl>
            {t.notes && (
              <div className="mt-3 pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500">Observações</p>
                <p className="text-sm text-slate-700">{t.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Alert tone="warning" title="Cadastro docente não vinculado">
          Seu perfil de acesso ainda não está vinculado a um cadastro de
          professor. Peça à coordenação para vincular sua conta ao cadastro
          docente para ver reservas, planejamentos e horário.
        </Alert>
      )}
    </div>
  );
}
