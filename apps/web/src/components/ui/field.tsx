import type { LabelHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Label({
  className,
  required,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn(
        "text-sm font-medium text-slate-700 flex items-baseline gap-1",
        className,
      )}
      {...props}
    >
      {required && <span className="text-rose-500">*</span>}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} required={required}>
        {label}
      </Label>
      {children}
      {hint && !error ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
      {error ? (
        <div className="flex items-start gap-1 text-xs font-medium text-rose-600">
          <span className="mt-0.5">⚠</span>
          {error}
        </div>
      ) : null}
    </div>
  );
}
