/**
 * Motion tokens. Mirrored as CSS variables in app/globals.css
 * (--duration-fast/base/slow, --ease-out); keep both in sync.
 */
export const DURATION = { fast: 0.15, base: 0.25, slow: 0.4 } as const;

/** The one ease-out curve used for every enter. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Reveal distance in px. */
export const RISE = 12;

/** Delay between staggered items, capped so long lists never crawl. */
export const STAGGER_STEP = 0.05;
export const STAGGER_MAX_STEPS = 6;

/** Fraction of an element that must be visible before it reveals. */
export const REVEAL_AMOUNT = 0.2;

export function staggerDelay(index: number) {
  return Math.min(index, STAGGER_MAX_STEPS) * STAGGER_STEP;
}

/**
 * The visible fraction to wait for, capped at half a screen so a block taller
 * than the viewport still reaches its threshold.
 */
export function revealAmount(height: number, viewport: number) {
  if (height <= 0) return REVEAL_AMOUNT;
  return Math.min(REVEAL_AMOUNT, (viewport * 0.5) / height);
}
