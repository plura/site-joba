/*
 * The logo motion as the brand defines it (brand-joba, assets/motion/logo-intro-dark.svg), read from the file
 * as it is: the morph of the O, the shift of the letters, the cells and the bars, with their timings.
 * readBrandMotion runs at build time (in a component's frontmatter); the result goes to the page as JSON.
 */

export interface BrandMotion {
  /** The three shapes of the O: round, overshoot, rounded square. */
  morph: string[];
  keyTimes: number[];
  keySplines: number[][];
  morphDur: number;
  /** translateX of J and of B-A at the start, the overshoot and the end, in logo units. */
  shift: { left: number[]; right: number[] };
  /** Times are relative to the start of the morph. */
  cells: { in: number; out: number; x: number; y: number; w: number; h: number; rx: number }[];
  bars: { at: number; x1: number; x2: number; y: number; width: number; dur: number }[];
  letters: { j: string; b: string; a: string };
}

/** The O and the logo, in logo units. */
export const LOGO = { cx: 185.55, cy: 50, width: 375.1, height: 100, oCx: 136.46, oCy: 50 };
/** The round O (first keyframe of the morph), as an ellipse ring: outer and inner radii. */
export const ROUND_O = { outer: [32.62, 29.03], inner: [19.81, 17.85] };

export function readBrandMotion(svg: string): BrandMotion {
  const pick = (pattern: RegExp) => svg.match(pattern)?.[1] ?? '';
  const morphBegin = parseFloat(pick(/attributeName="d"[^>]*begin="([^"]+)"/));
  const shiftOf = (name: string) =>
    Array.from(svg.match(new RegExp(`${name} \\{[^}]*?\\}[^}]*?\\}[^}]*?\\}`))?.[0].matchAll(/translateX\((-?[\d.]+)(?:px)?\)/g) ?? [], m => Number(m[1]));
  const letter = (name: string) => pick(new RegExp(`letter-${name}[^>]*? d="([^"]+)"`));
  return {
    morph: pick(/attributeName="d" values="([^"]+)"/).split(';'),
    keyTimes: pick(/attributeName="d"[^>]*keyTimes="([^"]+)"/).split(';').map(Number),
    keySplines: pick(/attributeName="d"[^>]*keySplines="([^"]+)"/).split(';').map(s => s.trim().split(/\s+/).map(Number)),
    morphDur: parseFloat(pick(/attributeName="d"[^>]*dur="([^"]+)"/)),
    shift: { left: shiftOf('shiftL'), right: shiftOf('shiftR') },
    cells: Array.from(
      svg.matchAll(/class="[^"]*-cell" style="animation-delay:([\d.]+)s,([\d.]+)s" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"/g),
      m => ({ in: +m[1] - morphBegin, out: +m[2] - morphBegin, x: +m[3], y: +m[4], w: +m[5], h: +m[6], rx: +m[7] })
    ),
    bars: Array.from(
      svg.matchAll(/class="[^"]*-sweep" style="animation-delay:([\d.]+)s" x1="([\d.]+)" y1="([\d.]+)"[^>]*stroke-width="([\d.]+)"[^>]*><animate attributeName="x2" values="[\d.]+;([\d.]+)"[^>]*dur="([\d.]+)s"/g),
      m => ({ at: +m[1] - morphBegin, x1: +m[2], y: +m[3], width: +m[4], x2: +m[5], dur: +m[6] })
    ),
    letters: { j: letter('j'), b: letter('b'), a: letter('a') }
  };
}
