"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Clock,
  DoorOpen,
  Download,
  FileBarChart,
  GitCompareArrows,
  GraduationCap,
  History,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  ShieldCheck,
  Sparkles,
  Table2,
  TriangleAlert,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { can, type Capability } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/types/database";
import { cn, ROLE_LABELS } from "@/lib/utils";

interface NavItem {
  label: string;
  href?: string;
  icon: LucideIcon;
  capability: Capability;
  soon?: boolean;
  roles?: UserRole[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Visão geral",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        capability: "dashboard.view",
      },
      {
        label: "Módulos e roadmap",
        href: "/modules",
        icon: LayoutGrid,
        capability: "dashboard.view",
      },
    ],
  },
  {
    label: "Cadastros",
    items: [
      {
        label: "Professores",
        href: "/teachers",
        icon: Users,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Turmas",
        href: "/classes",
        icon: GraduationCap,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Disciplinas",
        href: "/disciplines",
        icon: BookOpen,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Cargas horárias",
        href: "/workloads",
        icon: Clock,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Disponibilidades",
        href: "/availability",
        icon: CalendarCheck,
        capability: "availability.review",
        roles: ["admin", "coordination"],
      },
      {
        label: "Ambientes",
        href: "/environments",
        icon: DoorOpen,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Reservas de ambientes",
        href: "/reservations",
        icon: CalendarDays,
        capability: "environment.reserve",
        roles: ["admin", "coordination"],
      },
      {
        label: "Planejamentos",
        href: "/planning",
        icon: ClipboardList,
        capability: "school.manage",
        roles: ["admin", "coordination"],
      },
    ],
  },
  {
    label: "Horários",
    items: [
      {
        label: "Montagem",
        href: "/schedule",
        icon: Sparkles,
        capability: "schedule.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Grade por turma",
        href: "/schedule/current?view=classes",
        icon: Table2,
        capability: "schedule.view",
        roles: ["admin", "coordination", "management"],
      },
      {
        label: "Grade por professor",
        href: "/schedule/current?view=teachers",
        icon: CalendarRange,
        capability: "schedule.view",
        roles: ["admin", "coordination", "management"],
      },
      {
        label: "Conflitos",
        href: "/conflicts",
        icon: TriangleAlert,
        capability: "schedule.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Simulação",
        href: "/schedule",
        icon: GitCompareArrows,
        capability: "simulation.manage",
        roles: ["admin", "coordination"],
      },
    ],
  },
  {
    label: "Portal do professor",
    items: [
      {
        label: "Meu painel",
        href: "/teacher",
        icon: LayoutDashboard,
        capability: "dashboard.view",
        roles: ["teacher"],
      },
      {
        label: "Minha disponibilidade",
        href: "/availability",
        icon: CalendarClock,
        capability: "availability.submit",
        roles: ["teacher"],
      },
      {
        label: "Reservar ambiente",
        href: "/reservations",
        icon: CalendarDays,
        capability: "environment.reserve",
        roles: ["teacher"],
      },
      {
        label: "Meu horário",
        icon: CalendarDays,
        capability: "schedule.view.own",
        soon: true,
        roles: ["teacher"],
      },
      {
        label: "Meus planejamentos",
        icon: NotebookPen,
        capability: "schedule.view.own",
        soon: true,
        roles: ["teacher"],
      },
    ],
  },
  {
    label: "Inteligência e dados",
    items: [
      {
        label: "Assistente de IA",
        href: "/assistant",
        icon: Bot,
        capability: "ai.use",
        roles: ["admin", "coordination"],
      },
      {
        label: "Importar dados",
        href: "/import",
        icon: Upload,
        capability: "import.manage",
        roles: ["admin", "coordination"],
      },
      {
        label: "Exportar horários",
        href: "/exports",
        icon: Download,
        capability: "export.manage",
        roles: ["admin", "coordination", "management"],
      },
      {
        label: "Relatórios",
        href: "/reports",
        icon: FileBarChart,
        capability: "reports.view",
        roles: ["admin", "coordination", "management"],
      },
      {
        label: "Histórico de versões",
        href: "/schedule/history",
        icon: History,
        capability: "history.view",
        roles: ["admin", "coordination"],
      },
    ],
  },
  {
    label: "Administração",
    items: [
      {
        label: "Usuários e permissões",
        href: "/users",
        icon: ShieldCheck,
        capability: "users.view",
        roles: ["admin", "coordination"],
      },
      {
        label: "Configurações",
        href: "/settings",
        icon: Settings,
        capability: "settings.manage",
        roles: ["admin", "coordination"],
      },
    ],
  },
];

export interface ShellUser {
  fullName: string;
  email: string;
  role: UserRole;
}

function visibleGroups(role: UserRole): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.roles && !item.roles.includes(role)) return false;
      return can(role, item.capability);
    }),
  })).filter((group) => group.items.length > 0);
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  const base =
    "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-all duration-200";

  if (item.soon || !item.href) {
    return (
      <span
        aria-disabled="true"
        title="Disponível em uma próxima etapa"
        className={cn(base, "cursor-not-allowed text-slate-400")}
      >
        <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
        <span className="flex-1 truncate text-slate-500">{item.label}</span>
        <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-amber-600">
          breve
        </span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        base,
        active
          ? "bg-brand-100 border border-brand-200 text-brand-700 font-medium shadow-sm"
          : "text-slate-600 hover:bg-slate-50 hover:text-brand-700",
      )}
    >
      <Icon
        className={cn(
          "h-4 w-4 shrink-0",
          active ? "text-brand-600" : "text-slate-400 group-hover:text-brand-500",
        )}
        aria-hidden
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function Sidebar({
  user,
  schoolName,
  open,
  onClose,
}: {
  user: ShellUser;
  schoolName: string;
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const groups = visibleGroups(user.role);

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pb-3 pt-6">
          <Logo tone="light" />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden transition-colors"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mx-4 mb-4 mt-2 flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-2.5 py-2 text-xs text-slate-500 shadow-sm">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
          <span className="truncate font-medium text-slate-700">{schoolName}</span>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.label}
                    item={item}
                    active={Boolean(item.href && pathname.startsWith(item.href))}
                    onNavigate={onClose}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4 bg-white shadow-sm">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar name={user.fullName} tone="slate" className="h-9 w-9 bg-slate-100 text-slate-600 shadow-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.fullName}
              </p>
              <p className="truncate text-[10px] text-slate-500">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                title="Sair"
                aria-label="Sair da conta"
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden />
              </button>
            </form>
          </div>
          <p className="mt-3 px-2 text-[10px] text-slate-400">
            v0.2 · Etapa 2 — Gestão escolar
          </p>
        </div>
      </aside>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden transition-colors"
      aria-label="Abrir menu"
    >
      <Menu className="h-5 w-5" aria-hidden />
    </button>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const variant =
    role === "admin"
      ? "danger"
      : role === "coordination"
        ? "brand"
        : role === "teacher"
          ? "info"
          : "neutral";

  return <Badge variant={variant}>{ROLE_LABELS[role]}</Badge>;
}
