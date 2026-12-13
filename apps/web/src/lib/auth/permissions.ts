import type { UserRole } from "@/lib/types/database";

export const USER_ROLES: readonly UserRole[] = [
  "admin",
  "coordination",
  "teacher",
  "management",
] as const;

export type Capability =
  | "dashboard.view"
  | "users.view"
  | "users.manage"
  | "settings.manage"
  | "school.manage"
  | "availability.submit"
  | "availability.review"
  | "environment.reserve"
  | "schedule.manage"
  | "schedule.view"
  | "schedule.view.own"
  | "simulation.manage"
  | "reports.view"
  | "import.manage"
  | "export.manage"
  | "ai.use"
  | "history.view";

const ADMIN_CAPABILITIES: readonly Capability[] = [
  "dashboard.view",
  "users.view",
  "users.manage",
  "settings.manage",
  "school.manage",
  "availability.submit",
  "availability.review",
  "environment.reserve",
  "schedule.manage",
  "schedule.view",
  "schedule.view.own",
  "simulation.manage",
  "reports.view",
  "import.manage",
  "export.manage",
  "ai.use",
  "history.view",
];

/**
 * Matriz de capacidades por papel. É a fonte de verdade da aplicação; o banco
 * reforça o mesmo modelo por meio de RLS.
 */
export const ROLE_CAPABILITIES: Record<UserRole, readonly Capability[]> = {
  admin: ADMIN_CAPABILITIES,
  coordination: [
    "dashboard.view",
    "users.view",
    "settings.manage",
    "school.manage",
    "availability.submit",
    "availability.review",
    "environment.reserve",
    "schedule.manage",
    "schedule.view",
    "schedule.view.own",
    "simulation.manage",
    "reports.view",
    "import.manage",
    "export.manage",
    "ai.use",
    "history.view",
  ],
  teacher: [
    "dashboard.view",
    "availability.submit",
    "environment.reserve",
    "schedule.view.own",
  ],
  management: [
    "dashboard.view",
    "schedule.view",
    "schedule.view.own",
    "reports.view",
    "export.manage",
  ],
};

export function can(role: UserRole, capability: Capability): boolean {
  return ROLE_CAPABILITIES[role].includes(capability);
}

export function canAny(role: UserRole, capabilities: readonly Capability[]): boolean {
  return capabilities.some((capability) => can(role, capability));
}
