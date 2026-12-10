import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CircleCheck, Clock, Undo2, X, type LucideIcon } from "lucide-react";

type Variant = "primary" | "secondary" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-100",
  danger: "bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition [&_svg]:h-4 [&_svg]:w-4 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

const tones = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  gray: "bg-stone-100 text-stone-600 ring-stone-200",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}>
      {children}
    </span>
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
    <Badge tone={tone}>
      <Icon aria-hidden className="mr-1 h-3 w-3" />
      {status}
    </Badge>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-lg border border-stone-200 bg-white p-4 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
    </div>
  );
}

/** Empty state: optional illustration, a short title and a hint. */
export function Empty({ art, title, children }: { art?: ReactNode; title?: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-stone-300 bg-white/60 px-6 py-8 text-center">
      {art}
      {title && <p className={`font-medium text-stone-800 ${art ? "mt-3" : ""}`}>{title}</p>}
      <p className={`text-sm text-stone-500 ${art || title ? "mt-1" : ""}`}>{children}</p>
    </div>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="text-sm text-red-700">{message}</p>;
}

export function Loading() {
  return <p className="text-sm text-stone-500">Loading...</p>;
}

export const inputClass =
  "w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600";
