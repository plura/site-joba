/*
 * The long website intro (WebsiteIntroLong.astro). One clock drives everything: render(t) sets every element for the instant t
 * (seconds), so the film can be played, scrubbed or frozen on any frame.
 *
 * 1. Sectors: a reel of sector names, the active one wide and bright.
 * 2. Seasons: the reel becomes the label of a large 12-month grid; each group of sectors lights its months.
 * 3. The year: the grid unwinds into a ring of months, every season lands on it as an arc, and the ring closes.
 * 4. The ring is the first word of a sentence ("O"). The sentence leaves, the O becomes the logo's O
 *    and J, B and A grow around it.
 * 5. The logo's own motion, read from the brand file: cells, bars, cells out.
 * 6. The headline, then a fade to the page.
 *
 * Seasons follow the presentation and the site (hotelaria e restauração jun-set, eventos mai-set,
 * vindima ago-set, comércio e logística nov-dez).
 */

interface Brand {
  morph: string[];
  keyTimes: number[];
  keySplines: number[][];
  morphDur: number;
  shift: { left: number[]; right: number[] };
  cells: { in: number; out: number }[];
  bars: { at: number; x1: number; x2: number; dur: number }[];
}

type Segment = [number, number] | null; // first and last column lit in a row
type Box = { x: number; y: number; w: number; h: number };

/* ---------- timing ---------- */

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const prog = (t: number, start: number, duration: number) => clamp((t - start) / duration);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const outCubic = (p: number) => 1 - (1 - p) ** 3;
const inCubic = (p: number) => p ** 3;
const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const outExpo = (p: number) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));

/** CSS cubic-bezier as a function of progress. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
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
const easePop = bezier(0.34, 1.7, 0.64, 1); // brand tokens: --ease-pop
const easeCellOut = bezier(0.6, -0.28, 0.735, 0.045); // brand logo intro: cells leaving
const easeSweep = bezier(0.65, 0, 0.35, 1); // brand logo intro: bars

/** A value moved by a list of steps [start, duration, target, easing], applied in order. */
function track(t: number, from: number, steps: [number, number, number, (p: number) => number][]) {
  let value = from;
  for (const [start, duration, to, ease] of steps) {
    if (t < start) break;
    value = lerp(value, to, ease(prog(t, start, duration)));
  }
  return value;
}

/** Cue sheet, in seconds. */
const T = {
  // 1. sectors
  reelIn: 0.2,
  step: (k: number) => 1.0 + (k - 1) * 0.3, // k = 1..5, 0.26 s each
  land: 2.5,
  // 2. seasons
  toLabel: 3.05,
  grid: 3.45,
  pattern: [4.1, 4.95, 5.75, 6.55],
  // 3. the year
  year: 7.35,
  unfold: 7.45,
  curl: 8.1,
  arcs: 9.0,
  close: 9.75,
  shrink: 10.45,
  // 4. the sentence and the logo
  words: 11.0,
  leave: 12.2,
  travel: 12.7,
  morph: 13.25,
  // 6. headline and fade
  headline: 16.2,
  end: 18.2,
  fade: 1.1
};
export const FILM_END = T.end + T.fade;

/* ---------- data ---------- */

// rows of the 4 x 3 grid: jan-abr, mai-ago, set-dez
const PATTERNS: Segment[][] = [
  [null, [1, 3], [0, 0]], // hotelaria e restauração: jun-set
  [null, [0, 3], [0, 0]], // eventos: mai-set
  [null, [3, 3], [0, 0]], // vindima: ago-set
  [null, null, [2, 3]] // comércio e logística: nov-dez
];
// reel position (centre of the lit words) and how many words are lit, for each pattern
const LABELS = [
  { p: 6.5, w: 2 },
  { p: 8, w: 1 },
  { p: 9, w: 1 },
  { p: 10.5, w: 2 }
];
// the seasons as arcs on the ring of the year: [ring, first month, last month]
const ARCS: [number, number, number][] = [
  [0, 6, 9],
  [1, 5, 9],
  [2, 8, 9],
  [0, 11, 12]
];
// the signature grid, in units of its cell height (brand tokens: ratio 2.54, gaps 0.74 and 1.08)
const SIG = { cell: 2.54, column: 2.54 + 0.74, row: 1 + 1.08 };
const GRID = { width: 3 * SIG.column + SIG.cell, height: 2 * SIG.row + 1 }; // in cell heights
// the logo: viewBox centre and the O, in logo units; the round O is the first keyframe of the brand morph
const LOGO = { cx: 185.55, cy: 50, width: 375.1, height: 100 };
const O = { cx: 136.46, cy: 50, outer: [32.62, 29.03], inner: [19.81, 17.85] };

/* ---------- shapes ---------- */

const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const parsePath = (d: string) => ({ parts: d.split(NUMBER), numbers: (d.match(NUMBER) ?? []).map(Number) });
function mixPath(a: ReturnType<typeof parsePath>, b: ReturnType<typeof parsePath>, p: number) {
  let out = a.parts[0];
  for (let i = 0; i < a.numbers.length; i++) out += (a.numbers[i] + (b.numbers[i] - a.numbers[i]) * p).toFixed(2) + a.parts[i + 1];
  return out;
}

/** A ring as two ellipses (even-odd fill), so its thickness can differ across and along. */
function ringPath(cx: number, cy: number, [ox, oy]: number[], [ix, iy]: number[]) {
  const ellipse = (rx: number, ry: number) =>
    `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  return ellipse(ox, oy) + (ix > 0.01 ? ellipse(ix, iy) : '');
}

const polar = (cx: number, cy: number, r: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
function arcPath(cx: number, cy: number, r: number, from: number, to: number) {
  const [x0, y0] = polar(cx, cy, r, from);
  const [x1, y1] = polar(cx, cy, r, Math.max(to, from + 0.01));
  return `M${x0} ${y0}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}
/** Months run clockwise from the bottom (january) round to the top (summer); each one is centred in its 30° slot. */
const monthAngle = (index: number) => 105 + index * 30;

/* ---------- the film ---------- */

export function createFilm(root: HTMLElement) {
  const brand: Brand = JSON.parse(root.dataset.brand!);
  const morph = brand.morph.map(parsePath);
  const morphSplines = brand.keySplines.map(s => bezier(s[0], s[1], s[2], s[3]));
  const svg = root.querySelector<SVGSVGElement>('.film__stage')!;
  const q = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector));
  const words = q<HTMLElement>('[data-word]');
  const months = q<SVGTextElement>('[data-months] text');
  const cells = q<SVGGElement>('[data-cell]').map((group, i) => ({ group, rect: group.querySelector('rect')!, label: months[i] }));
  const bars = q<SVGLineElement>('[data-bars] line');
  const arcs = q<SVGPathElement>('[data-arcs] path');
  const ring = root.querySelector<SVGPathElement>('[data-ring]')!;
  const logo = root.querySelector<SVGGElement>('[data-logo]')!;
  const symbol = root.querySelector<SVGGElement>('[data-symbol]')!;
  const frame = root.querySelector<SVGPathElement>('[data-frame]')!;
  const logoCells = q<SVGRectElement>('[data-logo-cell]');
  const logoBars = q<SVGLineElement>('[data-logo-bar]');
  const letters = q<SVGPathElement>('[data-letter]');
  const statement = root.querySelector<HTMLElement>('.film__statement')!;
  const statementWords = q<HTMLElement>('[data-statement-word]');
  const headline = root.querySelector<HTMLElement>('.film__headline')!;
  const headlineLines = q<HTMLElement>('[data-headline-line]');
  const letterCentres = letters.map(letter => {
    const box = letter.getBBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  });

  // the baseline of the O, for placing the drawn O on the line
  const baseline = document.createElement('i');
  baseline.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  root.querySelector('[data-o]')!.append(baseline);

  let L: ReturnType<typeof layout>;

  /** Every size and position that depends on the screen. */
  function layout() {
    const W = root.clientWidth;
    const H = root.clientHeight;
    const narrow = W < 720 || W / H < 0.8;
    root.classList.toggle('is-narrow', narrow);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    // 1. reel: the longest sector, lit, fills most of the width
    const wide = narrow ? 100 : 125; // on phones the lit word stays at normal width, so it can be bigger
    for (const word of words) Object.assign(word.style, { fontSize: '100px', fontStretch: `${wide}%`, fontWeight: '750' });
    const widest = Math.max(...words.map(word => word.offsetWidth));
    const reelSize = Math.min((W * (narrow ? 0.9 : 0.8) * 100) / widest, H * 0.19, 190);
    for (const word of words) word.style.fontSize = `${reelSize}px`;

    // 2. grid, with the label above it
    const gridWidth = Math.min(W * (narrow ? 0.88 : 0.7), (H * 0.5 * GRID.width) / GRID.height, 920);
    const unit = gridWidth / GRID.width; // one cell height
    const labelScale = narrow ? 0.62 : 0.56;
    const labelHeight = 2 * reelSize * labelScale;
    const gap = unit * (narrow ? 2.2 : 1.8);
    const top = (H - labelHeight - gap - unit * GRID.height) / 2;
    const grid = { x: (W - gridWidth) / 2, y: top + labelHeight + gap, unit };

    // 3. ring of the year
    const radius = Math.min(W, H) * 0.27;
    const slot = (2 * Math.PI * radius) / 12;

    // 4. sentence: fitted to the screen, centred
    statement.style.fontSize = '100px';
    const fit = Math.min((W * (narrow ? 0.88 : 0.82) * 100) / statement.offsetWidth, (H * 0.5 * 100) / statement.offsetHeight, 150);
    statement.style.fontSize = `${fit}px`;
    const sentence = { x: (W - statement.offsetWidth) / 2, y: (H - statement.offsetHeight) / 2 };
    statement.style.translate = `${sentence.x}px ${sentence.y}px`;
    const oBox = root.querySelector<HTMLElement>('[data-o]')!.getBoundingClientRect();
    const rootBox = root.getBoundingClientRect();
    const cap = capHeight(fit);
    const oHeight = cap * 1.06;
    const oScale = oHeight / (2 * O.outer[1]);
    const oCentre = { x: oBox.left - rootBox.left + oBox.width / 2, y: baseline.getBoundingClientRect().top - rootBox.top - cap / 2 };

    // 5-6. logo, alone and then above the headline
    const logoAlone = Math.min(W * (narrow ? 0.8 : 0.48), 600) / LOGO.width;
    headline.style.fontSize = '100px';
    const headlineSize = Math.min((W * (narrow ? 0.9 : 0.8) * 100) / headline.offsetWidth, H * 0.12, 120);
    headline.style.fontSize = `${headlineSize}px`;
    const logoWithHeadline = logoAlone * (narrow ? 0.8 : 0.72);
    const stack = LOGO.height * logoWithHeadline + headlineSize * 0.8 + headline.offsetHeight;
    const stackTop = (H - stack) / 2;
    headline.style.translate = `${(W - headline.offsetWidth) / 2}px ${stackTop + stack - headline.offsetHeight}px`;

    return {
      W,
      H,
      narrow,
      wide,
      reelSize,
      label: { y: top + labelHeight / 2, scale: labelScale },
      grid,
      ring: { x: W / 2, y: H / 2, radius, slot, length: slot * 0.72, thickness: Math.min(slot * 0.26, unit) },
      line: { length: W * (narrow ? 0.94 : 0.9), thickness: (W * (narrow ? 0.94 : 0.9) * 0.8) / 12 / SIG.cell },
      oCentre,
      oScale,
      logoAlone: { x: W / 2, y: H / 2, k: logoAlone },
      logoWithHeadline: { x: W / 2, y: stackTop + (LOGO.height * logoWithHeadline) / 2, k: logoWithHeadline }
    };
  }

  /** Height of a capital letter in the sentence's type, from the font itself. */
  function capHeight(size: number) {
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = `700 ${size}px "Mona Sans"`;
    (context as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = 'expanded';
    const metrics = context.measureText('H');
    return metrics.actualBoundingBoxAscent || size * 0.72;
  }

  /** Column and row of a cell on the grid, in pixels (its box). */
  function gridCell(index: number): Box {
    const { x, y, unit } = L.grid;
    return { x: x + (index % 4) * SIG.column * unit, y: y + Math.floor(index / 4) * SIG.row * unit, w: SIG.cell * unit, h: unit };
  }

  /** The lit part of one row, as the ends of a line with round caps (in pixels). */
  function segmentLine(row: number, segment: Segment) {
    if (!segment) return null;
    const first = gridCell(row * 4 + segment[0]);
    const last = gridCell(row * 4 + segment[1]);
    return { x1: first.x + first.h / 2, x2: last.x + last.w - last.h / 2, y: first.y + first.h / 2 };
  }

  /** Bars of the grid at time t: each change of pattern moves the edges like a liquid, the leading edge first. */
  function drawBars(t: number) {
    const unit = L.grid.unit;
    const times = [...T.pattern, T.year];
    const states = [...PATTERNS, [null, null, null] as Segment[]];
    let k = -1;
    while (k + 1 < times.length && t >= times[k + 1]) k++;
    bars.forEach((bar, row) => {
      let x1 = 0;
      let x2 = 0;
      let width = 0;
      if (k >= 0) {
        const p = prog(t, times[k], 0.55);
        const from = k === 0 ? null : segmentLine(row, states[k - 1][row]);
        const to = segmentLine(row, states[k][row]);
        if (!from && to) {
          x1 = to.x1;
          x2 = lerp(to.x1, to.x2, easeSweep(p));
          width = unit * clamp(p / 0.2);
        } else if (from && !to) {
          x1 = lerp(from.x1, from.x2, inOut(p));
          x2 = from.x2;
          width = unit * (1 - clamp((p - 0.75) / 0.25));
        } else if (from && to) {
          const right = to.x2 + to.x1 >= from.x2 + from.x1;
          const lead = inOut(clamp(p / 0.8));
          const lag = inOut(clamp((p - 0.2) / 0.8));
          x1 = lerp(from.x1, to.x1, right ? lag : lead);
          x2 = lerp(from.x2, to.x2, right ? lead : lag);
          width = unit;
        }
        const y = (from ?? to)?.y ?? 0;
        bar.setAttribute('y1', String(y));
        bar.setAttribute('y2', String(y));
      }
      bar.setAttribute('x1', String(x1));
      bar.setAttribute('x2', String(x2));
      bar.setAttribute('stroke-width', String(width));
      bar.style.display = width > 0.1 && t < T.year + 0.6 ? '' : 'none';
    });
  }

  /** How much of a grid cell a bar covers (0 to 1), to switch its month to dark type. */
  function covered(index: number) {
    const bar = bars[Math.floor(index / 4)];
    const width = Number(bar.getAttribute('stroke-width'));
    if (bar.style.display === 'none' || width < 1) return 0;
    const box = gridCell(index);
    const from = Number(bar.getAttribute('x1')) - width / 2;
    const to = Number(bar.getAttribute('x2')) + width / 2;
    return clamp((Math.min(to, box.x + box.w) - Math.max(from, box.x)) / box.w) * (width / L.grid.unit);
  }

  /* ---------- the frame ---------- */

  function render(t: number) {
    const { W, H } = L;

    /* 1-2. reel and label */
    const reelSteps: [number, number, number, (p: number) => number][] = [[T.reelIn, 0.8, 0, outCubic]];
    for (let k = 1; k <= 5; k++) reelSteps.push([T.step(k), 0.26, k, inOut]);
    reelSteps.push([T.land, 0.6, 6, outCubic], [T.toLabel, 0.7, LABELS[0].p, inOut]);
    const windowSteps: [number, number, number, (p: number) => number][] = [[T.toLabel, 0.7, LABELS[0].w, inOut]];
    LABELS.slice(1).forEach((label, i) => {
      reelSteps.push([T.pattern[i + 1] - 0.1, 0.5, label.p, inOut]);
      windowSteps.push([T.pattern[i + 1] - 0.1, 0.5, label.w, inOut]);
    });
    const p = track(t, -1.6, reelSteps);
    const lit = track(t, 1, windowSteps);
    const toLabel = inOut(prog(t, T.toLabel, 0.75));
    const labelOut = inCubic(prog(t, T.year, 0.4));
    const scale = lerp(1, L.label.scale, toLabel);
    const centreY = lerp(H / 2, L.label.y, toLabel) - labelOut * L.reelSize * 0.4;
    const pitch = L.reelSize * 1.02 * scale;
    words.forEach((word, i) => {
      const d = i - p;
      const outside = Math.max(0, Math.abs(d) - (lit - 1) / 2); // distance from the lit words
      const light = clamp(1 - outside);
      let opacity = outside <= 1 ? lerp(1, 0.16, outside) : outside <= 2 ? lerp(0.16, 0.05, outside - 1) : Math.max(0, 0.05 * (1 - (outside - 2) / 0.6));
      opacity = lerp(opacity, light ** 2, toLabel); // in the label, only the lit words stay
      opacity *= 1 - labelOut;
      const shrink = 1 - 0.18 * Math.min(outside, 1.5);
      word.style.opacity = String(opacity);
      word.style.display = opacity < 0.005 ? 'none' : '';
      word.style.fontStretch = `${lerp(75, L.wide, light ** 1.4)}%`;
      word.style.fontWeight = String(Math.round(lerp(380, 750, light)));
      word.style.transform = `translate(${W / 2}px, ${centreY + d * pitch}px) translate(-50%, -50%) scale(${scale * shrink})`;
    });

    /* 2-3. grid cells, then the ring of the year */
    drawBars(t);
    const R = L.ring;
    const turn = 10 * inOut(prog(t, T.curl + 0.6, T.shrink - T.curl)); // the year turns slowly once it is round
    const close = inOut(prog(t, T.close + 0.3, 0.6));
    // the grid unfolds into one line of 12 months, then the line curls into the ring of the year:
    // its middle (summer) goes to the top and its ends (january, december) meet at the bottom
    const curl = inOut(prog(t, T.curl, 0.95));
    const lineLength = lerp(L.line.length, 2 * Math.PI * R.radius, curl);
    const slot = lineLength / 12;
    const rho = curl > 0.001 ? lineLength / (2 * Math.PI * curl) : 0;
    const top = R.y - R.radius * curl; // the middle of the line
    cells.forEach((cell, i) => {
      const box = gridCell(i);
      const pop = prog(t, T.grid + i * 0.04, 0.38);
      const unfold = inOut(prog(t, T.unfold + Math.floor(i / 4) * 0.07, 0.75));
      const along = (i - 5.5) * slot;
      let lineX = R.x + along;
      let lineY = R.y;
      let angle = 0;
      if (rho > 0) {
        const phi = -90 + (along / rho) * (180 / Math.PI);
        [lineX, lineY] = polar(R.x, top + rho, rho, phi);
        angle = phi + 90;
      }
      if (turn) {
        const around = (Math.atan2(lineY - R.y, lineX - R.x) * 180) / Math.PI + turn;
        [lineX, lineY] = polar(R.x, R.y, Math.hypot(lineX - R.x, lineY - R.y), around);
        angle += turn;
      }
      const x = lerp(box.x + box.w / 2, lineX, unfold);
      const y = lerp(box.y + box.h / 2, lineY, unfold);
      const length = lerp(lerp(box.w, slot * lerp(0.8, 0.72, curl), unfold), R.slot * 1.04, close);
      const height = lerp(box.h, lerp(L.line.thickness, R.thickness, curl), unfold);
      const grow = pop === 0 ? 0 : easePop(pop);
      cell.group.setAttribute('transform', `translate(${x} ${y}) rotate(${angle * unfold}) scale(${Math.max(0, grow)})`);
      cell.rect.setAttribute('x', String(-length / 2));
      cell.rect.setAttribute('y', String(-height / 2));
      cell.rect.setAttribute('width', String(length));
      cell.rect.setAttribute('height', String(height));
      cell.rect.setAttribute('rx', String(height / 2));
      cell.rect.setAttribute('fill-opacity', String(lerp(0.16, 1, close)));
      const ink = covered(i);
      // only the lit months are named, in ink on the bar
      cell.label.setAttribute('x', String(box.x + box.w / 2));
      cell.label.setAttribute('y', String(box.y + box.h / 2));
      cell.label.setAttribute('font-size', String(box.h * 0.42));
      cell.label.setAttribute('opacity', String(clamp((ink - 0.55) / 0.35) * (1 - prog(t, T.year + 0.05, 0.25))));
      cell.group.style.display = t > T.shrink + 0.05 ? 'none' : '';
    });

    /* 3. the seasons as arcs, gathering on the ring */
    const gather = inOut(prog(t, T.close, 0.5));
    const capAngle = (R.thickness / 2 / R.radius) * (180 / Math.PI);
    const halfMonth = (R.length / 2 / R.radius) * (180 / Math.PI);
    arcs.forEach((arc, k) => {
      const [band, first, last] = ARCS[k];
      const sweep = outCubic(prog(t, T.arcs + k * 0.1, 0.55));
      const radius = R.radius + band * R.thickness * 1.9 * (1 - gather);
      const from = monthAngle(first - 1) + turn - halfMonth + capAngle;
      const to = monthAngle(last - 1) + turn + halfMonth - capAngle;
      arc.setAttribute('d', arcPath(R.x, R.y, radius, from, lerp(from, to, sweep)));
      arc.setAttribute('stroke-width', String(R.thickness));
      arc.setAttribute('opacity', String((sweep > 0 ? 1 : 0) * (1 - inOut(prog(t, T.close + 0.35, 0.45)))));
      arc.style.display = sweep > 0 && t < T.close + 0.85 ? '' : 'none';
    });

    /* 3-4. the closed ring becomes the O of the sentence, then the O of the logo */
    const solid = t >= T.close + 0.85;
    const shrink = inOut(prog(t, T.shrink, 0.75));
    const travel = inOut(prog(t, T.travel, 0.7));
    const logoNow = placeLogo(t);
    const oLogo = { x: logoNow.x + (O.cx - LOGO.cx) * logoNow.k, y: logoNow.y + (O.cy - LOGO.cy) * logoNow.k };
    const yearOuter = R.radius + R.thickness / 2;
    const yearInner = R.radius - R.thickness / 2;
    const atSentence = (axis: 0 | 1) => [O.outer[axis] * L.oScale, O.inner[axis] * L.oScale];
    const atLogo = (axis: 0 | 1) => [O.outer[axis] * logoNow.k, O.inner[axis] * logoNow.k];
    const size = (axis: 0 | 1) => {
      const [so, si] = atSentence(axis);
      const [lo, li] = atLogo(axis);
      return [lerp(lerp(yearOuter, so, shrink), lo, travel), lerp(lerp(yearInner, si, shrink), li, travel)];
    };
    const [ox, ix] = size(0);
    const [oy, iy] = size(1);
    const ringX = lerp(lerp(R.x, L.oCentre.x, shrink), oLogo.x, travel);
    const ringY = lerp(lerp(R.y, L.oCentre.y, shrink), oLogo.y, travel);
    ring.setAttribute('d', ringPath(ringX, ringY, [ox, oy], [ix, iy]));
    ring.style.display = solid && t < T.morph + 0.06 ? '' : 'none';

    /* 4. the sentence */
    const statementOn = t >= T.words - 0.05 && t < T.leave + 0.75;
    statement.style.visibility = statementOn ? 'visible' : 'hidden';
    statementWords.forEach((word, j) => {
      if (j === 0) return;
      const rise = outExpo(prog(t, T.words + (j - 1) * 0.08, 0.75));
      const leave = inCubic(prog(t, T.leave + (j - 1) * 0.04, 0.4));
      word.style.transform = `translateY(${(1 - rise) * 110 - leave * 130}%)`;
    });

    /* 4-5. the logo */
    logo.setAttribute('transform', `translate(${logoNow.x} ${logoNow.y}) scale(${logoNow.k}) translate(${-LOGO.cx} ${-LOGO.cy})`);
    const u = clamp((t - T.morph) / brand.morphDur);
    const split = brand.keyTimes[1];
    frame.setAttribute('d', u < split ? mixPath(morph[0], morph[1], morphSplines[0](u / split)) : mixPath(morph[1], morph[2], morphSplines[1]((u - split) / (1 - split))));
    frame.style.display = t >= T.morph ? '' : 'none';
    const shiftAt = (values: number[]) =>
      u < split ? lerp(values[0], values[1], morphSplines[0](u / split)) : lerp(values[1], values[2], morphSplines[1]((u - split) / (1 - split)));
    letters.forEach((letter, i) => {
      const grow = outExpo(prog(t, T.morph - 0.12 + i * 0.07, 0.75));
      const side = i === 0 ? brand.shift.left : brand.shift.right;
      const inward = (i === 0 ? 1 : -1) * 34 * (1 - grow); // starts close to the O
      const [cx, cy] = letterCentres[i];
      letter.setAttribute('transform', `translate(${shiftAt(side) + inward} 0) translate(${cx} ${cy}) scale(${lerp(0.25, 1, grow)}) translate(${-cx} ${-cy})`);
      letter.setAttribute('opacity', String(clamp(grow * 1.8)));
      letter.style.display = t >= T.morph - 0.12 ? '' : 'none';
    });

    /* 5. the O's own moment: cells, bars, cells out (brand timings), then a short settle */
    logoCells.forEach((cell, i) => {
      const timing = brand.cells[i];
      const inP = prog(t, T.morph + timing.in, 0.38);
      const outP = prog(t, T.morph + timing.out, 0.3);
      const s = inP === 0 ? 0 : easePop(inP) * (1 - easeCellOut(outP));
      const box = { x: Number(cell.getAttribute('x')), y: Number(cell.getAttribute('y')), w: Number(cell.getAttribute('width')), h: Number(cell.getAttribute('height')) };
      cell.setAttribute('transform', `translate(${box.x + box.w / 2} ${box.y + box.h / 2}) scale(${Math.max(0, s)}) translate(${-box.x - box.w / 2} ${-box.y - box.h / 2})`);
      cell.style.display = s > 0.001 ? '' : 'none';
    });
    logoBars.forEach((bar, i) => {
      const timing = brand.bars[i];
      const sweep = easeSweep(prog(t, T.morph + timing.at, timing.dur));
      bar.setAttribute('x2', String(lerp(timing.x1, timing.x2, sweep)));
      bar.style.display = t >= T.morph + timing.at ? '' : 'none';
    });
    const lastBar = brand.bars[brand.bars.length - 1];
    const settleAt = T.morph + lastBar.at + lastBar.dur;
    const tau = Math.max(0, t - settleAt);
    const settle = t > settleAt ? 1 + 0.045 * Math.exp(-7 * tau) * Math.sin(2 * Math.PI * 2.2 * tau) : 1;
    symbol.setAttribute('transform', `translate(${O.cx} ${O.cy}) scale(${settle}) translate(${-O.cx} ${-O.cy})`);

    /* 6. headline */
    const headlineOn = t >= T.headline;
    headline.style.visibility = headlineOn ? 'visible' : 'hidden';
    headlineLines.forEach((line, i) => {
      const rise = outExpo(prog(t, T.headline + 0.3 + i * 0.12, 0.9));
      line.style.transform = `translateY(${(1 - rise) * 110}%)`;
    });

    /* the end: everything fades to the page */
    // the end: the logo and headline go first, then the ink, so the page appears without double type
    const contentOut = inOut(prog(t, T.end, T.fade * 0.5));
    svg.style.opacity = headline.style.opacity = String(1 - contentOut);
    root.style.opacity = String(1 - inOut(prog(t, T.end + T.fade * 0.4, T.fade * 0.6)));
    root.classList.add('is-ready');
  }

  /** Where the logo is: alone in the middle, then moving up above the headline. */
  function placeLogo(t: number) {
    const move = inOut(prog(t, T.headline, 0.9));
    const a = L.logoAlone;
    const b = L.logoWithHeadline;
    return { x: lerp(a.x, b.x, move), y: lerp(a.y, b.y, move), k: lerp(a.k, b.k, move) };
  }

  /* ---------- clock ---------- */

  let start = 0;
  let speed = 1;
  let frozen: number | null = null;
  let request = 0;
  let skippedAt: number | null = null;
  let last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function now() {
    return frozen ?? ((performance.now() - start) / 1000) * speed;
  }

  function finish() {
    root.dataset.state = 'done';
    root.dispatchEvent(new CustomEvent('intro:done', { bubbles: true }));
  }

  function tick() {
    const t = now();
    last = Math.min(t, FILM_END);
    render(last);
    root.dispatchEvent(new CustomEvent('film:time', { detail: last }));
    // skipping fades out the frame on screen in half a second
    const skipped = skippedAt === null ? 0 : prog(performance.now() / 1000, skippedAt, 0.5);
    if (skippedAt !== null) root.style.opacity = String(Number(root.style.opacity) * (1 - inOut(skipped)));
    if (t >= FILM_END || skipped >= 1) return finish();
    if (frozen === null) request = requestAnimationFrame(tick);
  }

  function play(from = 0) {
    cancelAnimationFrame(request);
    frozen = null;
    skippedAt = null;
    root.dataset.state = 'playing';
    if (still.matches) {
      // no motion: no film, straight to the page
      render(FILM_END);
      return finish();
    }
    start = performance.now() - (from * 1000) / speed;
    tick();
  }

  function seek(t: number) {
    cancelAnimationFrame(request);
    frozen = t;
    last = t;
    render(t);
  }

  const relayout = () => {
    L = layout();
    render(last);
  };

  root.querySelector('[data-skip]')!.addEventListener('click', () => {
    if (frozen === null && root.dataset.state === 'playing') skippedAt ??= performance.now() / 1000;
  });
  root.addEventListener('intro:play', () => {
    root.style.display = '';
    play(0);
  });
  addEventListener('resize', relayout);

  const api = {
    play,
    seek,
    pause: () => seek(now()),
    resume: () => play(last),
    setSpeed(value: number) {
      const t = now();
      speed = value;
      if (frozen === null) start = performance.now() - (t * 1000) / speed;
    },
    duration: FILM_END,
    cues: T
  };
  (root as HTMLElement & { film?: typeof api }).film = api;

  document.fonts.ready.then(() => {
    L = layout();
    const at = new URLSearchParams(location.search).get('t');
    if (at !== null) seek(Number(at));
    else play(0);
  });
  return api;
}
