import { CATEGORY_LABELS, type Category } from "@/convex/lib/constants";

export const categoryLabel = (category: Category) => CATEGORY_LABELS[category];

/** "good" -> "Good condition". */
export const conditionLabel = (condition: string) =>
  `${condition.charAt(0).toUpperCase()}${condition.slice(1)} condition`;

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export const formatRange = (start: string, end: string) =>
  start === end ? formatDate(start) : `${formatDate(start)} to ${formatDate(end)}`;

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "2 days ago", "5 minutes ago", "just now". */
export function timeAgo(timestamp: number, now = Date.now()): string {
  const diff = now - timestamp;
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, ms] of UNITS) {
    if (diff >= ms) return rtf.format(-Math.floor(diff / ms), unit);
  }
  return "just now";
}

type ActivityKind = "request_notification" | "overdue_reminder" | "failure";

export function activityLabel(kind: ActivityKind, status: "sent" | "failed"): string {
  if (kind === "overdue_reminder") return status === "sent" ? "Reminder sent" : "Reminder failed";
  if (kind === "request_notification") {
    return status === "sent" ? "Notification sent" : "Notification failed";
  }
  return "Automation failed";
}
