"use client";

/**
 * The one motion module: scroll reveals for public pages, a page fade for
 * client navigation and list presence for app screens. Durations and easing
 * come from lib/motion.ts (mirrored as CSS variables in globals.css).
 *
 * Reveals never hide content in server HTML: elements are hidden only after
 * hydration, and only when they start below the fold, so on-screen content
 * never flickers and no-JS visitors see everything. With reduced motion
 * nothing is hidden or moved.
 */

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { animate, inView } from "motion";
import { AnimatePresence, MotionConfig, motion, useIsPresent, useReducedMotion } from "motion/react";
import { DURATION, EASE_OUT, RISE, revealAmount, staggerDelay } from "@/lib/motion";

const TRANSITION = { duration: DURATION.base, ease: EASE_OUT };

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function hideBelowFold(el: HTMLElement) {
  if (el.getBoundingClientRect().top < window.innerHeight) return false;
  el.style.opacity = "0";
  el.style.transform = `translateY(${RISE}px)`;
  return true;
}

function show(el: HTMLElement, delay = 0) {
  const done = () => {
    el.style.removeProperty("opacity");
    el.style.removeProperty("transform");
  };
  animate(
    el,
    { opacity: [0, 1], transform: [`translateY(${RISE}px)`, "translateY(0px)"] },
    { duration: DURATION.slow, ease: EASE_OUT, delay },
  ).then(done, done);
}

/** Reveal elements once as they scroll into view; items entering together stagger. */
function useReveal(getTargets: () => HTMLElement[]) {
  const getRef = useRef(getTargets);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const targets = getRef.current().filter(hideBelowFold);
    if (targets.length === 0) return;

    let batch: HTMLElement[] = [];
    let frame = 0;
    const flush = () => {
      batch.forEach((el, i) => show(el, staggerDelay(i)));
      batch = [];
      frame = 0;
    };
    const stops = targets.map((el) =>
      inView(
        el,
        () => {
          batch.push(el);
          if (!frame) frame = requestAnimationFrame(flush);
        },
        { amount: revealAmount(el.offsetHeight, window.innerHeight) },
      ),
    );
    return () => {
      stops.forEach((stop) => stop());
      if (frame) cancelAnimationFrame(frame);
      // Never leave anything hidden behind (e.g. on unmount mid-scroll).
      targets.forEach((el) => {
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
      });
    };
  }, []);
}

/** A section that rises into view once when scrolled to (public pages only). */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(() => (ref.current ? [ref.current] : []));
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

const STAGGER_TAGS = { div: "div", ul: "ul", ol: "ol" } as const;

/**
 * A list whose direct children reveal as they scroll into view, staggered
 * (capped at about six steps). Mount it once the items are loaded.
 */
export function Stagger({
  as = "div",
  children,
  className,
}: {
  as?: keyof typeof STAGGER_TAGS;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useReveal(() => (ref.current ? (Array.from(ref.current.children) as HTMLElement[]) : []));
  const Tag = STAGGER_TAGS[as];
  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}

let hydrated = false;

/** Set by an outer PageTransition that is fading in right now. */
const FadingIn = createContext(false);

/**
 * Fades a page in on client navigation. The first page of a visit renders as
 * is (no opacity in server HTML), and a nested template that mounts together
 * with a fading outer one does not fade twice. Opacity only: a transform
 * would make fixed and sticky children position against this wrapper.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const outerFading = useContext(FadingIn);
  const [fade] = useState(() => hydrated && !outerFading);
  const [fading, setFading] = useState(fade);
  useEffect(() => {
    hydrated = true;
  }, []);
  return (
    <FadingIn.Provider value={fading || outerFading}>
      <motion.div
        initial={fade && !reduce ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={TRANSITION}
        onAnimationComplete={() => setFading(false)}
      >
        {children}
      </motion.div>
    </FadingIn.Provider>
  );
}

/** App-wide motion settings: reduced motion drops transforms, keeps fades. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={TRANSITION}>
      {children}
    </MotionConfig>
  );
}

/**
 * A list (cards, rows) whose items fade in when added and out when removed.
 * Items present on first render just show.
 */
export function PresenceList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
  );
}

/** One item of a PresenceList. Leaving items stop catching taps at once. */
export function PresenceItem({ children, className }: { children: ReactNode; className?: string }) {
  const present = useIsPresent();
  return (
    <motion.div
      layout="position"
      className={className}
      style={{ pointerEvents: present ? undefined : "none" }}
      initial={{ opacity: 0, y: RISE }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: DURATION.fast } }}
    >
      {children}
    </motion.div>
  );
}
