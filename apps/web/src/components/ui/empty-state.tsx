"use client";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  action?: {
    label: string;
    href: string;
  };
  tone?: "brand" | "emerald" | "amber" | "sky" | "purple";
}

const TONE_BG: Record<string, string> = {
  brand: "bg-blue-50 text-blue-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  purple: "bg-purple-50 text-purple-600",
};

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
  tone = "brand",
}: EmptyStateProps) {
  const style = TONE_BG[tone] ?? TONE_BG.brand;

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl {style} shadow-sm mb-4">
        <Icon className="h-8 w-8" aria-hidden />
      </div>
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      {description ? (
        <p className="mt-2 max-w-md text-slate-600">{description}</p>
      ) : null}
      {action ? (
        <a
          href={action.href}
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-blue-600 shadow-sm hover:bg-blue-50 hover:border-blue-200 transition-all"
        >
          {action.label}
        </a>
      ) : null}
    </div>
  );
}
