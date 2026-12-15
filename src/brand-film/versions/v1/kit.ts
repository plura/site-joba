/*
 * Shared tools for the JOBA films: timing, easing, shapes.
 * Kept apart from any one film, so the brand film and the future website intro can use the same motion.
 */

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Progress (0 to 1) of an interval that starts at `start` and lasts `duration` seconds. */
export const prog = (t: number, start: number, duration: number) => clamp((t - start) / duration);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const outCubic = (p: number) => 1 - (1 - p) ** 3;
export const inCubic = (p: number) => p ** 3;
export const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const inOutQuint = (p: number) => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2);
export const outExpo = (p: number) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));

/** CSS cubic-bezier as a function of progress. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (at(x1, x2, mid) < x) low = mid;
      else high = mid;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

// brand tokens and the brand logo intro (brand-joba)
export const easePop = bezier(0.34, 1.7, 0.64, 1);
export const easeCellOut = bezier(0.6, -0.28, 0.735, 0.045);
export const easeSweep = bezier(0.65, 0, 0.35, 1);
export const easeOut = bezier(0.22, 1, 0.36, 1);
/** A landing with a small overshoot: confident, not bouncy. */
export const easeLand = bezier(0.2, 1.25, 0.4, 1);

export type Step = [start: number, duration: number, to: number, ease: (p: number) => number];
/** A value moved by a list of steps, applied in order. */
export function track(t: number, from: number, steps: Step[]) {
  let value = from;
  for (const [start, duration, to, ease] of steps) {
    if (t < start) break;
    value = lerp(value, to, ease(prog(t, start, duration)));
  }
  return value;
}

/** A damped wobble around 1, for a short settle after an impact. */
export const settle = (t: number, at: number, amount = 0.04, frequency = 2.2, damping = 7) =>
  t <= at ? 1 : 1 + amount * Math.exp(-damping * (t - at)) * Math.sin(2 * Math.PI * frequency * (t - at));

/* ---------- shapes ---------- */

const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
export type ParsedPath = { parts: string[]; numbers: number[] };
export const parsePath = (d: string): ParsedPath => ({ parts: d.split(NUMBER), numbers: (d.match(NUMBER) ?? []).map(Number) });
/** Mixes two paths with the same commands. */
export function mixPath(a: ParsedPath, b: ParsedPath, p: number) {
  let out = a.parts[0];
  for (let i = 0; i < a.numbers.length; i++) out += (a.numbers[i] + (b.numbers[i] - a.numbers[i]) * p).toFixed(2) + a.parts[i + 1];
  return out;
}

/** A ring as two ellipses (even-odd fill). */
export function ringPath(cx: number, cy: number, [ox, oy]: number[], [ix, iy]: number[]) {
  const ellipse = (rx: number, ry: number) => `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  return ellipse(ox, oy) + (ix > 0.01 ? ellipse(ix, iy) : '');
}

export const polar = (cx: number, cy: number, r: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

/** Shortest turn from one angle to another, in degrees. */
export const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

export type Line = { x1: number; x2: number; y: number };
/**
 * A bar changing from one span to another like a liquid: the edge moving outward leads, the other follows.
 * A bar that appears sweeps in from its start; one that goes retracts towards its end (time moves forward).
 */
export function liquid(from: Line | null, to: Line | null, p: number, width: number) {
  if (!from && !to) return null;
  if (!from && to) return { x1: to.x1, x2: lerp(to.x1, to.x2, easeSweep(p)), y: to.y, width: width * clamp(p / 0.2) };
  if (from && !to) return { x1: lerp(from.x1, from.x2, inOut(p)), x2: from.x2, y: from.y, width: width * (1 - clamp((p - 0.75) / 0.25)) };
  const a = from!;
  const b = to!;
  const right = b.x1 + b.x2 >= a.x1 + a.x2;
  const lead = inOut(clamp(p / 0.8));
  const lag = inOut(clamp((p - 0.2) / 0.8));
  return { x1: lerp(a.x1, b.x1, right ? lag : lead), x2: lerp(a.x2, b.x2, right ? lead : lag), y: lerp(a.y, b.y, inOut(p)), width };
}
