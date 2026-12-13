/**
 * Horaria — Design System
 * Tokens centralizados de cores, tipografia, espaçamento e componentes.
 * Única fonte de verdade para consistência visual em toda a aplicação.
 */

export const BRAND = {
  // Cores primárias da marca (azul profissional)
  50: "bg-brand-50 border-brand-100 text-brand-700",
  100: "bg-brand-100 border-brand-200 text-brand-600",
  500: "bg-brand-500 text-white",
  600: "bg-brand-600 text-white hover:bg-brand-700",
  700: "bg-brand-700 text-white",
  text: "text-brand-600",
  textDark: "text-brand-900",
  bg: "bg-brand-50",
  border: "border-brand-200",
} as const;

export const SEMANTIC = {
  success: {
    bg: "bg-emerald-50",
    border: "border-emerald-100",
    text: "text-emerald-600",
    icon: "bg-emerald-100 text-emerald-600",
    button: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
  warning: {
    bg: "bg-amber-50",
    border: "border-amber-100",
    text: "text-amber-600",
    icon: "bg-amber-100 text-amber-600",
    button: "bg-amber-600 text-white hover:bg-amber-700",
  },
  danger: {
    bg: "bg-rose-50",
    border: "border-rose-100",
    text: "text-rose-600",
    icon: "bg-rose-100 text-rose-600",
    button: "bg-rose-600 text-white hover:bg-rose-700",
  },
  info: {
    bg: "bg-blue-50",
    border: "border-blue-100",
    text: "text-blue-600",
    icon: "bg-blue-100 text-blue-600",
    button: "bg-blue-600 text-white hover:bg-blue-700",
  },
  neutral: {
    bg: "bg-slate-50",
    border: "border-slate-100",
    text: "text-slate-600",
    icon: "bg-slate-100 text-slate-600",
    button: "bg-slate-600 text-white hover:bg-slate-700",
  },
} as const;

export const SPACING = {
  section: "space-y-6",
  card: "p-6 sm:p-8",
  cardCompact: "p-4 sm:p-5",
  grid: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  gridCompact: "grid gap-3 sm:grid-cols-2 lg:grid-cols-3",
} as const;

export const TYPOGRAPHY = {
  heading: "text-slate-900 font-bold tracking-tight",
  subheading: "text-slate-800 font-semibold",
  label: "text-xs font-medium text-slate-500 uppercase tracking-wider",
  body: "text-sm text-slate-600",
  bodyDark: "text-sm text-slate-900",
  caption: "text-[11px] text-slate-400",
  small: "text-xs text-slate-500",
} as const;

export const BORDER = {
  base: "border border-slate-100",
  focus: "focus:border-brand-500 focus:ring-4 focus:ring-brand-50/10",
  hover: "hover:border-brand-200",
  rounded: "rounded-xl",
  roundedLg: "rounded-2xl",
} as const;

export const SHADOW = {
  base: "shadow-sm",
  hover: "hover:shadow-md",
  strong: "hover:shadow-lg",
} as const;

/**
 * Retorna as classes de estilo semântico para um tom (success, warning, danger, info, neutral).
 */
export function semantic(tone: keyof typeof SEMANTIC) {
  return SEMANTIC[tone] ?? SEMANTIC.neutral;
}
