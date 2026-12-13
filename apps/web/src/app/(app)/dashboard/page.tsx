import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  DoorOpen,
  GraduationCap,
  LayoutGrid,
  Settings,
  TriangleAlert,
  Users,
  TrendingUp,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Dashboard",
};

const ICON_STYLES: Record<string, string> = {
  brand: "bg-blue-100 text-blue-600",
  emerald: "bg-emerald-100 text-emerald-600",
  amber: "bg-amber-100 text-amber-600",
  sky: "bg-sky-100 text-sky-600",
  purple: "bg-purple-100 text-purple-600",
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  trend,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Users;
  tone?: keyof typeof ICON_STYLES;
  trend?: { label: string; value: string; positive: boolean };
}) {
  const style = ICON_STYLES[tone] ?? ICON_STYLES.brand;
  const trendColor = trend?.positive ? "text-emerald-600" : "text-rose-600";
  const TrendIcon = trend?.positive ? TrendingUp : TrendingUp;

  return (
    <Card
      className={cn(
        "border-slate-100 shadow-sm hover:shadow-md transition-all duration-200 group",
      )}
    >
      <CardContent className="pt-6 pb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl {style} shadow-sm group-hover:scale-105 transition-transform duration-200">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{hint}</p>
          {trend && (
            <p className="mt-2 flex items-center gap-1 text-xs font-medium {trendColor}">
              <TrendIcon className="h-3 w-3" aria-hidden />
              {trend.label} {trend.value}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function FeatureCard({
  title,
  description,
  icon: Icon,
  href,
  canAccess,
  tone = "brand",
  badgeText,
}: {
  title: string;
  description: string;
  icon: typeof Users;
  href: string;
  canAccess: boolean;
  tone?: keyof typeof ICON_STYLES;
  badgeText?: string;
}) {
  const style = ICON_STYLES[tone] ?? ICON_STYLES.brand;

  return (
    <Card
      className={cn(
        "relative overflow-hidden border-slate-100 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer group",
        canAccess ? "" : "opacity-60 pointer-events-none",
      )}
    >
      {canAccess ? (
        <Link href={href} className="block h-full">
          <CardContent className="pt-8 pb-6 px-6 relative z-10">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-15 transition-opacity">
              <div className={cn("w-20 h-20 rounded-full blur-2xl", style.split(" ")[0])}></div>
            </div>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-slate-900 font-semibold text-lg">
                  {title}
                </CardTitle>
                <CardDescription className="mt-1 text-slate-600 max-w-xs">
                  {description}
                </CardDescription>
              </div>
              {badgeText && (
                <Badge variant="neutral" className="bg-slate-100 border-slate-200 text-slate-700 text-xs">
                  {badgeText}
                </Badge>
              )}
            </div>
            <div className="mt-8 flex items-center gap-2 text-slate-600 text-xs font-medium group-hover:text-brand-700 transition-colors">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              Acessar
            </div>
            <div className="h-12 w-12 rounded-xl flex items-center justify-center {style} group-hover:scale-110 transition-transform duration-200">
              <Icon className="h-6 w-6" aria-hidden />
            </div>
          </CardContent>
        </Link>
      ) : (
        <CardContent className="p-6">
          <div className="flex items-start justify-between opacity-60">
            <div>
              <CardTitle className="text-slate-700">{title}</CardTitle>
              <CardDescription className="mt-1 text-slate-500">
                {description}
              </CardDescription>
            </div>
            <div className="h-12 w-12 rounded-xl bg-slate-200 flex items-center justify-center">
              <Icon className="h-6 w-6 text-slate-400" aria-hidden />
            </div>
          </div>
          <div className="mt-6 text-xs font-medium text-slate-400">
            Acesso restrito
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export default async function DashboardPage() {
  const session = await getSessionUser();

  if (!session?.profile) {
    redirect("/login");
  }

  const profile = session.profile;
  const isStaff = profile.role === "admin" || profile.role === "coordination";
  const canManageSettings = can(profile.role, "settings.manage");

  const firstName = profile.full_name.split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <div className="relative rounded-2xl border border-slate-100 bg-white p-6 md:p-8 overflow-hidden shadow-sm">
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-blue-50 rounded-full blur-3xl opacity-60"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-600 uppercase tracking-wider mb-1">
              Boas-vindas de volta
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              Olá, {firstName}
            </h1>
            <p className="mt-1 text-slate-600">
              Aqui você acompanha a escola e acessa rapidamente cada módulo.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="neutral" className="px-3 py-1.5 text-sm font-medium border-slate-200 bg-slate-50 text-slate-700">
              {profile.role === "admin" ? "Administrador" : profile.role === "coordination" ? "Coordenação" : profile.role === "teacher" ? "Professor" : "Gestão"}
            </Badge>
            {canManageSettings ? (
              <Link
                href="/settings"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:border-blue-200 transition-all"
              >
                <Settings className="h-4 w-4" aria-hidden />
                Configurações
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {isStaff ? (
        <>
          {/* Estatísticas com tendência */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Professores"
              value="—"
              hint="Cadastros docentes ativos"
              icon={Users}
              tone="brand"
              trend={{ label: "vs. mês passado", value: "+0%", positive: true }}
            />
            <StatCard
              label="Turmas"
              value="—"
              hint="Turmas cadastradas"
              icon={GraduationCap}
              tone="emerald"
              trend={{ label: "capacidade total", value: "—", positive: true }}
            />
            <StatCard
              label="Ambientes"
              value="—"
              hint="Salas e laboratórios"
              icon={DoorOpen}
              tone="sky"
              trend={{ label: "disponíveis hoje", value: "—", positive: true }}
            />
            <StatCard
              label="Períodos/semana"
              value="—"
              hint="Capacidade por turma"
              icon={Clock}
              tone="amber"
              trend={{ label: "dias letivos configurados", value: "5", positive: true }}
            />
          </section>

          {/* Ações rápidas */}
          <div className="grid gap-4 lg:grid-cols-3">
            <FeatureCard
              title="Professores"
              description="Cadastro, carga horária e vínculos docentes."
              icon={Users}
              href="/teachers"
              canAccess={isStaff}
              tone="brand"
              badgeText="Coordenação"
            />
            <FeatureCard
              title="Turmas"
              description="Capacidade semanal e grade por disciplina."
              icon={GraduationCap}
              href="/classes"
              canAccess={isStaff}
              tone="emerald"
              badgeText="Coordenação"
            />
            <FeatureCard
              title="Ambientes"
              description="Laboratórios, biblioteca e reservas."
              icon={DoorOpen}
              href="/environments"
              canAccess={isStaff}
              tone="sky"
              badgeText="Coordenação"
            />
            <FeatureCard
              title="Disponibilidades"
              description="Análise e aprovação de disponibilidades docentes."
              icon={CalendarDays}
              href="/availability"
              canAccess={isStaff}
              tone="purple"
              badgeText="Coordenação"
            />
            <FeatureCard
              title="Montagem de horários"
              description="Motor CP-SAT, grades e aprovação de versões."
              icon={LayoutGrid}
              href="/schedule"
              canAccess={isStaff}
              tone="brand"
              badgeText="Coordenação"
            />
            <FeatureCard
              title="Conflitos"
              description="Detector de conflitos de carga e ambiente."
              icon={TriangleAlert}
              href="/conflicts"
              canAccess={isStaff}
              tone="amber"
              badgeText="Coordenação"
            />
          </div>

          {/* Configuração e atividade */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Configuração institucional</CardTitle>
                  <CardDescription>
                    Base para o cálculo de períodos de todas as turmas.
                  </CardDescription>
                </div>
                {canManageSettings ? (
                  <Link
                    href="/settings"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    Editar <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                ) : null}
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-2">
                    Escola
                  </p>
                  <p className="text-sm font-medium text-slate-900">
                    Configure em Configurações
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Meu acesso</CardTitle>
                <CardDescription>Perfil autenticado nesta sessão.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Nome</span>
                  <span className="truncate font-medium text-slate-900">
                    {profile.full_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">E-mail</span>
                  <span className="truncate text-slate-700">{profile.email}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Papel</span>
                  <Badge variant="neutral" className="border-slate-200 bg-slate-50 text-slate-700">
                    {profile.role === "admin" ? "Administrador" : profile.role === "coordination" ? "Coordenação" : profile.role === "teacher" ? "Professor" : "Gestão"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Situação</span>
                  <Badge variant={profile.status === "active" ? "success" : "danger"}>
                    {profile.status === "active" ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}

      {!isStaff ? (
        <Alert tone="info" title="Painel do professor">
          Como professor, acesse o <Link href="/teacher" className="font-medium text-blue-600 hover:text-blue-700">Meu painel</Link> para ver seu horário, planejamentos e reservas.
        </Alert>
      ) : null}
    </div>
  );
}
