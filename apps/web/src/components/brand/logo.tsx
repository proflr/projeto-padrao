import { CalendarDays } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({
  className,
  tone = "dark",
  showText = true,
}: {
  className?: string;
  tone?: "dark" | "light";
  showText?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-sm">
        <CalendarDays className="h-5 w-5" aria-hidden />
      </span>
      {showText ? (
        <span className="leading-none">
          <span
            className={cn(
              "block text-base font-semibold tracking-tight",
              tone === "dark" ? "text-slate-900" : "text-white",
            )}
          >
            Horaria
          </span>
          <span
            className={cn(
              "mt-1 block text-[10px] font-medium uppercase tracking-[0.18em]",
              tone === "dark" ? "text-slate-400" : "text-white/50",
            )}
          >
            Horários escolares
          </span>
        </span>
      ) : null}
    </span>
  );
}
