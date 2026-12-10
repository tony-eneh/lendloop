import type { Category } from "@/convex/lib/constants";
import { CATEGORY_STYLE } from "./category";

/**
 * A tool's photo, or a tinted panel with its category icon when it has none,
 * so cards never look empty. Size it with className (height/width, rounding).
 */
export function ToolVisual({
  category,
  name,
  imageUrl,
  className = "",
}: {
  category: Category;
  name: string;
  imageUrl?: string | null;
  className?: string;
}) {
  if (imageUrl) {
    // Plain <img>: Convex storage URLs are already sized by the upload limit.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={name} loading="lazy" className={`object-cover ${className}`} />;
  }
  const { Icon, tile, ink } = CATEGORY_STYLE[category];
  return (
    <div role="img" aria-label={`${name}, no photo`} className={`flex items-center justify-center ${tile} ${className}`}>
      <Icon aria-hidden strokeWidth={1.5} className={`h-1/3 max-h-14 w-1/3 max-w-14 ${ink}`} />
    </div>
  );
}
