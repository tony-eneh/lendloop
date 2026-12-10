import { cn } from "@/lib/utils";

/** Wordmark with two linked loops. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 20" aria-hidden className="h-5 w-8">
        <circle cx="11" cy="10" r="7" fill="none" stroke="#047857" strokeWidth="3" />
        <circle cx="21" cy="10" r="7" fill="none" stroke="#059669" strokeWidth="3" />
      </svg>
      <span>
        Lend<span className="text-primary">Loop</span>
      </span>
    </span>
  );
}
