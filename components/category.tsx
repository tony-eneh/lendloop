import { ChefHat, Drill, Hammer, Package, SprayCan, Sprout, Tent, type LucideIcon } from "lucide-react";
import type { Category } from "@/convex/lib/constants";

/** One icon and colour per category, used for filter chips, badges and photo placeholders. */
export const CATEGORY_STYLE: Record<Category, { Icon: LucideIcon; tile: string; ink: string }> = {
  power_tools: { Icon: Drill, tile: "bg-amber-50", ink: "text-amber-600" },
  hand_tools: { Icon: Hammer, tile: "bg-orange-50", ink: "text-orange-600" },
  garden: { Icon: Sprout, tile: "bg-emerald-50", ink: "text-emerald-600" },
  kitchen: { Icon: ChefHat, tile: "bg-rose-50", ink: "text-rose-500" },
  camping: { Icon: Tent, tile: "bg-sky-50", ink: "text-sky-600" },
  cleaning: { Icon: SprayCan, tile: "bg-violet-50", ink: "text-violet-500" },
  other: { Icon: Package, tile: "bg-stone-100", ink: "text-stone-500" },
};

export function CategoryIcon({ category, className = "h-4 w-4" }: { category: Category; className?: string }) {
  const { Icon, ink } = CATEGORY_STYLE[category];
  return <Icon aria-hidden className={`${ink} ${className}`} />;
}
