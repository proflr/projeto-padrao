import { cn, getInitials } from "@/lib/utils";

export function Avatar({
  name,
  className,
  tone = "brand",
}: {
  name: string;
  className?: string;
  tone?: "brand" | "slate";
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        tone === "brand"
          ? "bg-brand-100 text-brand-700"
          : "bg-slate-200 text-slate-700",
        className ?? "h-9 w-9",
      )}
    >
      {getInitials(name)}
    </span>
  );
}
