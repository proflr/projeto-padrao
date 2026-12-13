/**
 * Paleta de identificação visual das disciplinas.
 *
 * As classes são escritas por extenso para que o Tailwind as gere no build —
 * nunca monte nomes de classe dinamicamente.
 */
export const DISCIPLINE_COLOR_KEYS = [
  "brand",
  "violet",
  "sky",
  "emerald",
  "amber",
  "rose",
  "teal",
  "orange",
  "slate",
  "fuchsia",
] as const;

export type DisciplineColorKey = (typeof DISCIPLINE_COLOR_KEYS)[number];

interface DisciplineColor {
  label: string;
  dot: string;
  chip: string;
  swatch: string;
}

export const DISCIPLINE_COLORS: Record<DisciplineColorKey, DisciplineColor> = {
  brand: {
    label: "Índigo",
    dot: "bg-brand-500",
    chip: "bg-brand-50 text-brand-700 ring-brand-200",
    swatch: "bg-brand-500",
  },
  violet: {
    label: "Violeta",
    dot: "bg-violet-500",
    chip: "bg-violet-50 text-violet-700 ring-violet-200",
    swatch: "bg-violet-500",
  },
  sky: {
    label: "Azul",
    dot: "bg-sky-500",
    chip: "bg-sky-50 text-sky-700 ring-sky-200",
    swatch: "bg-sky-500",
  },
  emerald: {
    label: "Verde",
    dot: "bg-emerald-500",
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    swatch: "bg-emerald-500",
  },
  amber: {
    label: "Âmbar",
    dot: "bg-amber-500",
    chip: "bg-amber-50 text-amber-800 ring-amber-200",
    swatch: "bg-amber-500",
  },
  rose: {
    label: "Rosa",
    dot: "bg-rose-500",
    chip: "bg-rose-50 text-rose-700 ring-rose-200",
    swatch: "bg-rose-500",
  },
  teal: {
    label: "Turquesa",
    dot: "bg-teal-500",
    chip: "bg-teal-50 text-teal-700 ring-teal-200",
    swatch: "bg-teal-500",
  },
  orange: {
    label: "Laranja",
    dot: "bg-orange-500",
    chip: "bg-orange-50 text-orange-700 ring-orange-200",
    swatch: "bg-orange-500",
  },
  slate: {
    label: "Cinza",
    dot: "bg-slate-500",
    chip: "bg-slate-100 text-slate-700 ring-slate-200",
    swatch: "bg-slate-500",
  },
  fuchsia: {
    label: "Fúcsia",
    dot: "bg-fuchsia-500",
    chip: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200",
    swatch: "bg-fuchsia-500",
  },
};

export function isDisciplineColorKey(value: string): value is DisciplineColorKey {
  return (DISCIPLINE_COLOR_KEYS as readonly string[]).includes(value);
}

export function disciplineColor(value: string): DisciplineColor {
  return isDisciplineColorKey(value) ? DISCIPLINE_COLORS[value] : DISCIPLINE_COLORS.brand;
}
