"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, Clock, ShieldCheck, Undo2, X, type LucideIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** App-level building blocks on top of shadcn/ui. */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Empty state: optional illustration, a short title and a hint. */
export function Empty({ art, title, children }: { art?: ReactNode; title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card/60 px-6 py-8 text-center">
      {art}
      {title && <p className={cn("font-medium", art && "mt-3")}>{title}</p>}
      <p className={cn("text-sm text-muted-foreground", (art || title) && "mt-1")}>{children}</p>
    </div>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

/** Skeleton rows while a Convex query loads. */
export function Loading({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}

const tones = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  red: "border-red-200 bg-red-50 text-red-700",
  blue: "border-sky-200 bg-sky-50 text-sky-700",
  gray: "border-stone-200 bg-stone-100 text-stone-600",
};
export type Tone = keyof typeof tones;

/** A soft coloured badge for states (shadcn Badge, outline variant). */
export function ToneBadge({ tone = "gray", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <Badge variant="outline" className={cn(tones[tone], className)}>
      {children}
    </Badge>
  );
}

const statusStyle: Record<string, { tone: Tone; Icon: LucideIcon }> = {
  requested: { tone: "blue", Icon: Clock },
  approved: { tone: "green", Icon: CircleCheck },
  declined: { tone: "gray", Icon: X },
  cancelled: { tone: "gray", Icon: X },
  returned: { tone: "gray", Icon: Undo2 },
};

export function StatusBadge({ status }: { status: string }) {
  const { tone, Icon } = statusStyle[status] ?? { tone: "gray" as Tone, Icon: Clock };
  return (
    <ToneBadge tone={tone}>
      <Icon aria-hidden />
      {status}
    </ToneBadge>
  );
}

export function TrustedBadge() {
  return (
    <ToneBadge tone="green">
      <ShieldCheck aria-hidden />
      Trusted Lender
    </ToneBadge>
  );
}

/**
 * Wraps a trigger button in a confirm dialog (replaces window.confirm).
 * onConfirm may throw; the dialog closes either way and the caller shows errors.
 */
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = true,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={cn(destructive && "bg-destructive text-white hover:bg-destructive/90")}
            onClick={() => {
              setOpen(false);
              void onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
