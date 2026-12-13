import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";
import { LoaderCircle } from "lucide-react";

const variants = {
  primary:
    "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-700 focus-visible:outline-brand-600 disabled:bg-brand-300 disabled:text-slate-400 disabled:cursor-not-allowed",
  secondary:
    "border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-slate-400 disabled:text-slate-400 disabled:cursor-not-allowed disabled:border-slate-200",
  ghost:
    "text-slate-600 hover:bg-slate-100 active:bg-slate-200 hover:text-slate-900 focus-visible:outline-slate-400 disabled:text-slate-400 disabled:cursor-not-allowed",
  danger:
    "bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-700 focus-visible:outline-rose-600 disabled:bg-rose-300 disabled:text-slate-400 disabled:cursor-not-allowed",
  outline:
    "border border-slate-200 bg-transparent text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-100 hover:border-slate-300 focus-visible:outline-slate-400 disabled:text-slate-400 disabled:cursor-not-allowed disabled:border-slate-200",
} as const;

const sizes = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
  icon: "h-9 w-9",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        loading && "opacity-70 cursor-not-allowed",
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          <span className="sr-only">Carregando...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
