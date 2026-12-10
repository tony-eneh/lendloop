/**
 * Small empty-state illustrations, drawn inline so they ship with the code,
 * need no licensing and follow the brand colours.
 */
const INK = "#047857"; // brand-700
const MID = "#059669"; // brand-600
const SOFT = "#d1fae5"; // brand-100
const PALE = "#ecfdf5"; // brand-50
const LINE = "#d6d3d1"; // stone-300

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 160 120" role="img" aria-label={label} className="mx-auto h-28 w-auto">
      <ellipse cx="80" cy="64" rx="66" ry="48" fill={PALE} />
      <ellipse cx="80" cy="106" rx="46" ry="5" fill={SOFT} />
      {children}
    </svg>
  );
}

const Sparkle = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z"
    fill={MID}
  />
);

/** An open toolbox: "you have not listed anything yet". */
export function ToolboxArt() {
  return (
    <Frame label="An empty toolbox">
      <path d="M62 50 v-8 a4 4 0 0 1 4 -4 h28 a4 4 0 0 1 4 4 v8" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <rect x="36" y="50" width="88" height="52" rx="6" fill="white" stroke={INK} strokeWidth="3" />
      <rect x="36" y="50" width="88" height="16" rx="6" fill={SOFT} stroke={INK} strokeWidth="3" />
      <rect x="72" y="60" width="16" height="10" rx="2" fill="white" stroke={INK} strokeWidth="3" />
      <path d="M50 82 h22 M50 90 h14" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <Sparkle x={128} y={34} />
      <Sparkle x={30} y={40} s={0.7} />
    </Frame>
  );
}

/** A magnifier over an empty shelf: "nothing in this category". */
export function SearchArt() {
  return (
    <Frame label="A magnifying glass over an empty shelf">
      <path d="M30 92 h100" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M38 92 v8 M122 92 v8" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <rect x="40" y="70" width="14" height="22" rx="2" fill={SOFT} stroke={INK} strokeWidth="2.5" />
      <rect x="106" y="76" width="12" height="16" rx="2" fill={SOFT} stroke={INK} strokeWidth="2.5" />
      <circle cx="80" cy="54" r="20" fill="white" stroke={INK} strokeWidth="4" />
      <path d="M94 68 l14 14" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M72 48 a10 10 0 0 1 10 -6" fill="none" stroke={MID} strokeWidth="3" strokeLinecap="round" />
      <Sparkle x={126} y={36} s={0.8} />
    </Frame>
  );
}

/** A paper plane with a dashed trail: "you have not asked to borrow anything". */
export function PlaneArt() {
  return (
    <Frame label="A paper plane">
      <path d="M26 92 q24 -4 34 -22 t30 -16" fill="none" stroke={LINE} strokeWidth="3" strokeDasharray="5 6" strokeLinecap="round" />
      <path d="M86 52 L134 30 L112 84 L100 64 Z" fill="white" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M100 64 L134 30 L94 70 Z" fill={SOFT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <Sparkle x={42} y={42} s={0.8} />
    </Frame>
  );
}

/** An empty inbox tray: "nobody has asked to borrow your tools yet". */
export function InboxArt() {
  return (
    <Frame label="An empty inbox tray">
      <path d="M40 64 l12 -28 h56 l12 28" fill="white" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 64 v30 a6 6 0 0 0 6 6 h68 a6 6 0 0 0 6 -6 v-30 h-26 a14 14 0 0 1 -28 0 Z" fill={SOFT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 46 h36 M66 54 h28" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <Sparkle x={130} y={30} />
    </Frame>
  );
}

/** Two linked loops: neutral art for admin lists with nothing in them. */
export function LoopArt() {
  return (
    <Frame label="Two linked loops">
      <circle cx="66" cy="62" r="22" fill="none" stroke={INK} strokeWidth="5" />
      <circle cx="94" cy="62" r="22" fill="none" stroke={MID} strokeWidth="5" />
      <Sparkle x={126} y={32} s={0.8} />
    </Frame>
  );
}
