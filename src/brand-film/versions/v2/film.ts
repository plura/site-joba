/*
 * Version 2, frozen: do not edit.
 *
 * JOBA brand film (BrandFilm.astro), landscape, composed for the screen it plays on (reference: 1440 x 900), about 32 s. One clock drives everything: render(t) sets every
 * element for the instant t (seconds), so the film can be played, scrubbed, frozen or recorded frame by frame.
 *
 * The same twelve cells carry the whole story:
 * 1. Sectors: each name stretches for as long as its season lasts, over a line of twelve months.
 * 2. Seasons: the line folds into the 4 x 3 calendar and the year plays, month by month, lighting each season.
 * 3. The year: the calendar unfolds into one long line, which curls into a ring (summer at the top) and turns once.
 * 4. The O: the months leave the ring for the inside of the O, the ring is drawn behind them and becomes
 *    the brand's O; the bars sweep in.
 * 5. The logo: the camera pulls back, J, B and A land around the O, the months step aside.
 * 6. The ending: the logo rises, the closing line and the sign-off.
 *
 * Stage units are the viewport's own pixels: layout() works out every position and size from its width and height,
 * so the film is composed for each desktop or laptop screen instead of scaled from a fixed canvas.
 * Wide screens get wide compositions (a timeline across the screen, the calendar beside the names);
 * a vertical version would be a separate layout of the same scenes.
 */
import {
  clamp, easeCellOut, easeLand, easePop, easeSweep, inCubic, inOut, inOutQuint, lerp, liquid, mixPath, outCubic,
  outExpo, parsePath, polar, prog, ringPath, settle, track, turnTo, bezier, type Line, type Step
} from './kit';
import { LOGO, ROUND_O, type BrandMotion } from './brand';

interface FilmData {
  brand: BrandMotion;
  sectors: { name: string; from: number; to: number }[];
  groups: { from: number; to: number }[];
}

const PAPER = [251, 251, 250];
const ORANGE = [255, 91, 46];
const INK = [14, 17, 22];

/** Cue sheet, in seconds. */
const T = {
  // 1. sectors
  pills: 0.25,
  beats: [1.0, 2.45, 3.75, 4.85, 6.05],
  sectorsOut: 7.55,
  // 2. seasons
  fold: 7.75,
  play: 9.05,
  month: 0.36,
  // 3. the year
  year: 14.05,
  unfold: 14.2,
  drift: 15.0,
  curl: 16.0,
  spin: 17.75,
  // 4. the O: drawn inside the ring of the year, then the months fly into it
  trace: 19.6,
  morph: 20.95,
  depart: 21.75,
  bars: 23.25,
  // 5. the logo
  pull: 24.45,
  letters: [24.8, 24.97, 25.14],
  cellsOut: 25.55,
  // 6. the ending
  rise: 26.15,
  closing: 26.55,
  signoff: 27.3,
  end: 32.5
};
export const FILM_END = T.end;

// each sector's entrance and exit; sectors with the same season as the one before roll in over it,
// the last two (same season) arrive together from opposite sides
const MOVES = [
  { beat: 0, enter: 'rise', exit: 'down', line: 0 },
  { beat: 1, enter: 'drop', exit: 'up', line: 0 },
  { beat: 2, enter: 'roll', exit: 'shrink', line: 0 },
  { beat: 3, enter: 'zoom', exit: 'squeeze', line: 0 },
  { beat: 4, enter: 'right', exit: 'lift', line: -1 },
  { beat: 4, enter: 'left', exit: 'lift', line: 1 }
] as const;

/** Width of a sector's name: as wide as its season is long (2 months: 80%, 5 months: 125%). */
const stretchFor = (s: { from: number; to: number }) => 80 + ((s.to - s.from + 1 - 2) / 3) * 45;
const mix = (a: number[], b: number[], p: number) => a.map((v, i) => Math.round(lerp(v, b[i], p)));
const rgb = (c: number[]) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

export function createBrandFilm(root: HTMLElement) {
  const data: FilmData = JSON.parse(root.dataset.film!);
  const { brand, sectors, groups } = data;
  const morph = brand.morph.map(parsePath);
  const morphEase = brand.keySplines.map(s => bezier(s[0], s[1], s[2], s[3]));
  const q = <E extends Element>(selector: string) => Array.from(root.querySelectorAll<E>(selector));
  const one = <E extends Element>(selector: string) => root.querySelector<E>(selector)!;

  const words = q<SVGTextElement>('[data-word]');
  const wordClips = q<SVGRectElement>('[data-word-clip]');
  const cells = q<SVGRectElement>('[data-cell]');
  const months = q<SVGTextElement>('[data-month]');
  const bars = q<SVGLineElement>('[data-bar]');
  const groupTexts = q<SVGTextElement>('[data-group]');
  const groupClips = q<SVGRectElement>('[data-group-clip]');
  const trace = one<SVGCircleElement>('[data-trace]');
  const roundO = one<SVGPathElement>('[data-round-o]');
  const symbol = one<SVGGElement>('[data-symbol]');
  const frame = one<SVGPathElement>('[data-frame]');
  const logoCells = q<SVGRectElement>('[data-logo-cell]');
  const logoBars = q<SVGLineElement>('[data-logo-bar]');
  const lettersGroup = one<SVGGElement>('[data-letters]');
  const letters = q<SVGPathElement>('[data-letter]');
  const closing = q<SVGTextElement>('[data-closing]');
  const closingClips = q<SVGRectElement>('[data-closing-clip]');
  const signoff = one<SVGTextElement>('[data-signoff]');
  const letterCentres = letters.map(letter => {
    const box = letter.getBBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  });

  /* ---------- layout: every position and size, from the screen (set by layout()) ---------- */

  let W = 1440;
  let H = 900;
  let CX = 720;
  let CY = 450;
  let LEFT = 96; // the margin, and where the type starts
  let WIDTH = 1248; // the width between the margins
  let PITCH = 0;
  let PILL = { w: 0, h: 0, y: 0 };
  let UNIT = 0;
  let GRID = { top: 0, cell: 0, column: 0, row: 0 };
  let GROUP = { x: 0, y: 0, size: 0, gap: 0 };
  const GROUP_Y = (k: number) => GROUP.y + k * GROUP.gap;
  let LINE = { length: 0 };
  let RING = { radius: 0 };
  let ringSlot = 0;
  let K = 1; // logo units to stage units while the O is alone (the O stays inside the ring of the year)
  let LOGO_ALONE = { x: 0, y: 0, k: 1 };
  let LOGO_END = { x: 0, y: 0, k: 1 };
  let WORD_Y = 0;
  let MONTH_SIZE = 16;
  let SIGNOFF_Y = 0;

  const unionMonths = new Set<number>();
  for (const s of sectors) for (let m = s.from; m <= s.to; m++) unionMonths.add(m - 1);
  // lit runs of the calendar, row by row
  const runs: { row: number; from: number; to: number }[] = [];
  for (let row = 0; row < 3; row++) {
    let start = -1;
    for (let c = 0; c <= 4; c++) {
      const lit = c < 4 && unionMonths.has(row * 4 + c);
      if (lit && start < 0) start = c;
      if (!lit && start >= 0) {
        runs.push({ row, from: start, to: c - 1 });
        start = -1;
      }
    }
  }

  let sizes: number[] = []; // sector type sizes: each name, at the width of its season
  let closingSize = 90;
  const svg = one<SVGSVGElement>('svg');
  function layout() {
    W = root.clientWidth;
    H = root.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    CX = W / 2;
    CY = H / 2;
    LEFT = Math.round(Math.min(Math.max(W * 0.065, 40), 140));
    WIDTH = W - 2 * LEFT;

    // 1. the line of twelve months runs across the screen, below the names
    PITCH = WIDTH / (11 + 0.84);
    PILL = { w: PITCH * 0.84, h: Math.min((PITCH * 0.84 * 30) / 63, H * 0.05), y: H * 0.72 };
    MONTH_SIZE = Math.max(13, Math.min(PILL.h * 0.62, 24));
    WORD_Y = H * 0.44;
    words.forEach((word, i) => {
      word.style.display = '';
      word.setAttribute('x', String(LEFT));
      Object.assign(word.style, { fontSize: '100px', fontStretch: `${stretchFor(sectors[i])}%`, fontWeight: '800' });
    });
    sizes = words.map(word => Math.min((WIDTH * 0.92 * 100) / word.getComputedTextLength(), H * 0.25));
    // names that arrive together share one size, and two lines must fit above the months
    MOVES.forEach((move, i) => {
      if (move.line) sizes[i] = Math.min(...MOVES.map((m, j) => (m.beat === move.beat ? sizes[j] : Infinity)), (PILL.y - PILL.h - H * 0.2) / 2.2);
    });
    words.forEach((word, i) => (word.style.fontSize = `${sizes[i]}px`));
    wordClips.forEach(clip => clip.setAttribute('width', String(W)));

    // 2. the calendar on the left, the names of the sectors in a column on the right
    const gridWidth = Math.min(WIDTH * 0.5, (H * 0.6 * (3 * 3.28 + 2.54)) / (2 * 2.08 + 1));
    UNIT = gridWidth / (3 * 3.28 + 2.54);
    const gridHeight = UNIT * (2 * 2.08 + 1);
    GRID = { top: CY - gridHeight / 2, cell: 2.54 * UNIT, column: 3.28 * UNIT, row: 2.08 * UNIT };
    GROUP.size = Math.max(22, Math.min(H * 0.052, WIDTH * 0.035, 60));
    GROUP.gap = GROUP.size * 1.5;
    GROUP.x = LEFT + gridWidth + Math.max(WIDTH * 0.08, 48);
    GROUP.y = CY - (GROUP.gap * (groupTexts.length - 1)) / 2;
    groupTexts.forEach((text, k) => {
      text.style.fontSize = `${GROUP.size}px`;
      text.setAttribute('x', String(GROUP.x));
      text.setAttribute('y', String(GROUP_Y(k)));
      groupClips[k].setAttribute('y', String(GROUP_Y(k) - GROUP.size * 0.8));
      groupClips[k].setAttribute('height', String(GROUP.size * 1.6));
      groupClips[k].setAttribute('width', String(W));
    });

    // 3. the year: a line wider than the screen, then a ring sized from the height
    LINE = { length: W * 1.18 };
    RING = { radius: Math.min(H * 0.34, W * 0.3) };
    ringSlot = (2 * Math.PI * RING.radius) / 12;

    // 4-6. the O inside the ring, the logo, the ending
    K = (RING.radius * 0.7) / 50;
    const logoWidth = Math.min(WIDTH * 0.6, H * 0.5 * (LOGO.width / LOGO.height));
    LOGO_ALONE = { x: CX, y: CY, k: logoWidth / LOGO.width };
    const endK = LOGO_ALONE.k * 0.72;
    for (const line of closing) line.style.fontSize = '100px';
    closingSize = Math.min((WIDTH * 0.72 * 100) / Math.max(...closing.map(l => l.getComputedTextLength())), H * 0.085);
    const closingHeight = closingSize * 2.1;
    const stack = LOGO.height * endK + closingSize * 1.1 + closingHeight;
    const top = (H - stack) / 2 - H * 0.03;
    LOGO_END = { x: CX, y: top + (LOGO.height * endK) / 2, k: endK };
    closing.forEach((line, i) => {
      line.style.fontSize = `${closingSize}px`;
      const y = top + LOGO.height * endK + closingSize * 1.1 + closingSize * 0.5 + i * closingSize * 1.08;
      line.setAttribute('x', String(CX));
      line.setAttribute('y', String(y));
      closingClips[i].setAttribute('y', String(y - closingSize * 0.75));
      closingClips[i].setAttribute('height', String(closingSize * 1.5));
      closingClips[i].setAttribute('width', String(W));
    });
    signoff.style.fontSize = `${Math.max(14, Math.min(H * 0.024, 26))}px`;
    signoff.setAttribute('x', String(CX));
    SIGNOFF_Y = H * 0.88;
  }

  /* ---------- the twelve cells, through every act ---------- */

  type Cell = { x: number; y: number; w: number; h: number; rot: number };
  const pill = (i: number): Cell => ({ x: LEFT + i * PITCH + PILL.w / 2, y: PILL.y, w: PILL.w, h: PILL.h, rot: 0 });
  const gridBox = (i: number) => {
    const c = i % 4;
    const r = Math.floor(i / 4);
    return { x: LEFT + c * GRID.column, y: GRID.top + r * GRID.row, w: GRID.cell, h: UNIT };
  };
  const grid = (i: number): Cell => {
    const b = gridBox(i);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, rot: 0 };
  };
  /** The line of the year, curling into a ring as `curl` goes from 0 to 1, then turning by `spin` degrees. */
  const year = (i: number, curl: number, drift: number, spin: number): Cell => {
    const length = lerp(LINE.length, 2 * Math.PI * RING.radius, curl);
    const slot = length / 12;
    const along = (i - 5.5) * slot;
    const w = slot * lerp(0.8, 0.72, curl);
    const h = lerp((LINE.length * 0.8) / 12 / 2.54, Math.min(ringSlot * 0.26, UNIT), curl);
    if (curl < 0.001) return { x: CX + along + drift, y: CY, w, h, rot: 0 };
    const rho = length / (2 * Math.PI * curl);
    const top = CY - RING.radius * curl;
    const phi = -90 + (along / rho) * (180 / Math.PI);
    let [x, y] = polar(CX + drift, top + rho, rho, phi);
    if (spin) [x, y] = polar(CX, CY, Math.hypot(x - CX, y - CY), (Math.atan2(y - CY, x - CX) * 180) / Math.PI + spin);
    return { x, y, w, h, rot: phi + 90 + spin };
  };
  /** Where a month sits inside the big O, in stage units. */
  const inside = (i: number, place: { x: number; y: number; k: number }): Cell => {
    const c = brand.cells[i];
    return { x: place.x + (c.x + c.w / 2 - LOGO.oCx) * place.k, y: place.y + (c.y + c.h / 2 - LOGO.oCy) * place.k, w: c.w * place.k, h: c.h * place.k, rot: 0 };
  };
  const mixCell = (a: Cell, b: Cell, p: number): Cell => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), rot: lerp(a.rot, b.rot, p) });
  // the months leave the ring for the O clockwise, from the top
  const departOrder = Array.from({ length: 12 }, (_, i) => (i + 6) % 12);

  /* ---------- the frame ---------- */

  function render(t: number) {
    renderSectors(t);
    renderCells(t);
    renderBars(t);
    renderGroups(t);
    renderLogo(t);
    renderEnding(t);
    root.classList.add('is-ready');
  }

  /* 1. sectors */
  // entrances: how long they take and how late they start after the beat; exits: how long they take
  const ENTER = { rise: [0.75, 0], drop: [0.55, 0], roll: [0.55, 0], zoom: [0.6, 0.15], right: [0.8, 0.3], left: [0.8, 0.36] } as const;
  const EXIT = { down: 0.55, up: 0.55, shrink: 0.25, squeeze: 0.3, lift: 0.45 } as const;
  function renderSectors(t: number) {
    words.forEach((word, i) => {
      const move = MOVES[i];
      const F = sizes[i];
      const [enterDur, delay] = ENTER[move.enter];
      const at = T.beats[move.beat] + delay;
      const next = move.beat + 1 < T.beats.length ? T.beats[move.beat + 1] : T.sectorsOut;
      // two names that arrive together sit on two lines, clear of the months below
      const lineY = move.line ? WORD_Y - F * 0.3 + move.line * F * 0.52 : WORD_Y;
      const enter = prog(t, at, enterDur);
      const exit = prog(t, next, EXIT[move.exit]);
      const visible = t >= at && exit < 1;
      word.style.display = visible ? '' : 'none';
      wordClips[i].setAttribute('y', String(lineY - F * 0.74));
      wordClips[i].setAttribute('height', String(F * 1.48));
      if (!visible) return;
      const target = stretchFor(sectors[i]);
      const steps: Step[] = move.enter === 'roll' ? [] : [[at + 0.05, 0.95, target, outCubic]];
      if (move.exit === 'squeeze') steps.push([next, EXIT.squeeze, 75, inCubic]);
      const stretch = track(t, move.enter === 'roll' ? target : 75, steps);
      let dx = 0;
      let dy = 0;
      let scale = 1;
      let opacity = 1;
      const e = outExpo(enter);
      // drop and roll travel with the word they replace, like one reel
      if (move.enter === 'rise') dy += (1 - e) * F * 1.15;
      if (move.enter === 'drop') dy -= (1 - inOut(enter)) * F * 1.15;
      if (move.enter === 'roll') dy += (1 - inOut(enter)) * F * 1.15;
      if (move.enter === 'zoom') {
        scale *= lerp(1.5, 1, e);
        opacity *= clamp(enter * 3);
      }
      if (move.enter === 'right' || move.enter === 'left') {
        dx += (move.enter === 'right' ? 1 : -1) * (1 - e) * W * 0.75;
        opacity *= clamp(enter * 2.5);
      }
      const x = inOut(exit);
      if (move.exit === 'down') dy += x * F * 1.15;
      if (move.exit === 'up') dy -= x * F * 1.15;
      if (move.exit === 'shrink') {
        scale *= lerp(1, 0.8, inCubic(exit));
        opacity *= 1 - exit;
      }
      if (move.exit === 'squeeze') opacity *= 1 - inCubic(exit);
      if (move.exit === 'lift') {
        dy -= inCubic(exit) * F * 0.4;
        scale *= lerp(1, 0.94, x);
        opacity *= 1 - inCubic(exit);
      }
      word.setAttribute('y', String(lineY));
      word.style.fontStretch = `${stretch}%`;
      word.style.fontWeight = String(Math.round(lerp(560, 800, target > 75 ? clamp((stretch - 75) / (target - 75)) : 1)));
      word.setAttribute('opacity', String(opacity));
      word.setAttribute('transform', `translate(${dx} ${dy}) translate(${LEFT} ${lineY}) scale(${scale}) translate(${-LEFT} ${-lineY})`);
    });
  }

  /* the twelve cells: line of months, calendar, line of the year, ring, inside the O */
  function renderCells(t: number) {
    const foldStart = T.fold;
    const curl = inOut(prog(t, T.curl, 1.8));
    const drift = -W * 0.06 * inOut(prog(t, T.drift, 1.3)) * (1 - curl);
    const spin = 360 * inOutQuint(prog(t, T.spin, 1.7));
    const p = (t - T.play) / T.month; // months played
    const orange = prog(t, T.year + 0.05, 0.3);
    const o = { x: CX, y: CY, k: K };
    cells.forEach((cell, i) => {
      const row = Math.floor(i / 4);
      const pop = prog(t, T.pills + i * 0.05, 0.38);
      const fold = inOut(prog(t, foldStart + row * 0.07, 1.0));
      const unfold = inOut(prog(t, T.unfold + row * 0.07, 1.05));
      const depart = inOut(prog(t, T.depart + departOrder.indexOf(i) * 0.06, 0.95));
      let g: Cell = pill(i);
      if (t >= foldStart) g = mixCell(g, grid(i), fold);
      if (t >= T.unfold) g = mixCell(g, year(i, curl, drift, spin), unfold);
      if (t >= T.depart) {
        // from the ring to the inside of the O, turning round the centre
        const from = year(i, 1, 0, 360);
        const to = inside(i, o);
        const a0 = (Math.atan2(from.y - CY, from.x - CX) * 180) / Math.PI;
        const a1 = (Math.atan2(to.y - CY, to.x - CX) * 180) / Math.PI;
        const r = lerp(Math.hypot(from.x - CX, from.y - CY), Math.hypot(to.x - CX, to.y - CY), depart);
        const [x, y] = polar(CX, CY, r, a0 + turnTo(a0, a1) * depart);
        const flat = ((((from.rot % 180) + 270) % 180) - 90) * (1 - depart);
        g = { x, y, w: lerp(from.w, to.w, depart), h: lerp(from.h, to.h, depart), rot: flat };
      }
      const scale = pop === 0 ? 0 : easePop(pop);
      // the month being played flashes; seasons turn the cells orange once the bars leave them
      const flash = t >= T.play && p >= i && p < 14 ? Math.exp(-(p - i) * 2.4) : 0;
      const isSeason = unionMonths.has(i);
      const warm = isSeason ? orange * (1 - depart) : 0;
      cell.setAttribute('x', String(-g.w / 2));
      cell.setAttribute('y', String(-g.h / 2));
      cell.setAttribute('width', String(g.w));
      cell.setAttribute('height', String(g.h));
      cell.setAttribute('rx', String(g.h / 2));
      cell.setAttribute('fill', rgb(mix(PAPER, ORANGE, warm)));
      cell.setAttribute('fill-opacity', String(lerp(0.16 + flash * 0.55, 1, warm)));
      cell.setAttribute('transform', `translate(${g.x} ${g.y}) rotate(${g.rot}) scale(${scale})`);
      cell.style.display = depart >= 1 ? 'none' : '';

      // month names: under the line of months, then inside the calendar
      const label = months[i];
      const under = { x: g.x, y: g.y + PILL.h / 2 + MONTH_SIZE * 1.2 };
      const at = { x: g.x, y: g.y };
      const into = t >= foldStart ? fold : 0;
      label.setAttribute('x', String(lerp(under.x, at.x, into)));
      label.setAttribute('y', String(lerp(under.y, at.y, into)));
      label.style.fontSize = `${lerp(MONTH_SIZE, UNIT * 0.36, into)}px`;
      const ink = covered(i, t);
      label.setAttribute('fill', rgb(mix(PAPER, INK, ink)));
      label.setAttribute('fill-opacity', String(lerp(0.5, 1, ink)));
      label.setAttribute('opacity', String(clamp(pop * 2) * (1 - prog(t, T.unfold - 0.05, 0.25))));
    });
  }

  /** The lit runs of the calendar as the year plays, as lines with round caps. */
  function runLine(run: { row: number; from: number; to: number }, t: number): (Line & { width: number }) | null {
    const p = (t - T.play) / T.month;
    const startMonth = run.row * 4 + run.from;
    if (p <= startMonth) return null;
    const first = gridBox(startMonth);
    const last = gridBox(run.row * 4 + run.to);
    const reach = Math.min(first.x + (p - startMonth) * GRID.column, last.x + last.w);
    const x1 = first.x + UNIT / 2;
    return { x1, x2: Math.max(x1, reach - UNIT / 2), y: first.y + UNIT / 2, width: UNIT * clamp((p - startMonth) / 0.25) };
  }

  /** The line of months: one bar, moving from season to season. */
  function sectorBar(t: number) {
    const span = (s: { from: number; to: number }): Line => ({
      x1: LEFT + (s.from - 1) * PITCH + PILL.h / 2,
      x2: LEFT + (s.to - 1) * PITCH + PILL.w - PILL.h / 2,
      y: PILL.y
    });
    let k = -1;
    while (k + 1 < T.beats.length && t >= T.beats[k + 1] + 0.05) k++;
    if (k < 0) return null;
    const sectorOf = (beat: number) => sectors[MOVES.findIndex(m => m.beat === beat)];
    const from = k === 0 ? null : span(sectorOf(k - 1));
    return liquid(from, span(sectorOf(k)), prog(t, T.beats[k] + 0.05, 0.7), PILL.h);
  }

  function renderBars(t: number) {
    const lines: ((Line & { width: number }) | null)[] = [null, null, null];
    let opacity = 1;
    if (t < T.play) {
      lines[0] = sectorBar(t);
      opacity = 1 - prog(t, T.fold, 0.3);
    } else {
      runs.forEach((run, k) => (lines[k] = runLine(run, t)));
      opacity = 1 - prog(t, T.year + 0.15, 0.25);
    }
    bars.forEach((bar, k) => {
      const line = lines[k];
      bar.style.display = line && line.width > 0.1 && opacity > 0 ? '' : 'none';
      if (!line) return;
      bar.setAttribute('x1', String(line.x1));
      bar.setAttribute('x2', String(line.x2));
      bar.setAttribute('y1', String(line.y));
      bar.setAttribute('y2', String(line.y));
      bar.setAttribute('stroke-width', String(line.width));
      bar.setAttribute('opacity', String(opacity));
    });
  }

  /** How much of a month's name sits on a bar (0 to 1), to switch it to dark type. */
  function covered(i: number, t: number) {
    let best = 0;
    for (const bar of bars) {
      if (bar.style.display === 'none') continue;
      const width = Number(bar.getAttribute('stroke-width'));
      const y = Number(bar.getAttribute('y1'));
      const label = months[i];
      const lx = Number(label.getAttribute('x'));
      const ly = Number(label.getAttribute('y'));
      if (Math.abs(ly - y) > width / 2) continue;
      const from = Number(bar.getAttribute('x1')) - width / 2;
      const to = Number(bar.getAttribute('x2')) + width / 2;
      const half = 22;
      best = Math.max(best, clamp((Math.min(to, lx + half) - Math.max(from, lx - half)) / (2 * half)) * Number(bar.getAttribute('opacity')));
    }
    return t < T.year + 0.4 ? best : 0;
  }

  /* 2. names of the sectors as their seasons begin */
  function renderGroups(t: number) {
    const p = (t - T.play) / T.month;
    groupTexts.forEach((text, k) => {
      const start = groups[k].from - 1;
      const rise = t >= T.play && p >= start ? outExpo(clamp((p - start) * T.month / 0.6)) : 0;
      const leave = inCubic(prog(t, T.year + k * 0.04, 0.4));
      text.setAttribute('transform', `translate(0 ${(1 - rise - leave) * GROUP.size * 1.5})`);
      text.style.display = rise > 0 && leave < 1 ? '' : 'none';
    });
  }

  /* 4-5. the O and the logo */
  function logoPlace(t: number) {
    const m = inOut(prog(t, T.rise, 0.95));
    return { x: lerp(LOGO_ALONE.x, LOGO_END.x, m), y: lerp(LOGO_ALONE.y, LOGO_END.y, m), k: lerp(LOGO_ALONE.k, LOGO_END.k, m) };
  }

  function renderLogo(t: number) {
    // the ring of white drawn behind the departing months, at the size of the brand's round O
    const traceP = inOut(prog(t, T.trace, 1.45));
    const rMid = ((ROUND_O.outer[0] + ROUND_O.inner[0]) / 2) * K;
    const circumference = 2 * Math.PI * rMid;
    trace.setAttribute('cx', String(CX));
    trace.setAttribute('cy', String(CY));
    trace.setAttribute('r', String(rMid));
    trace.setAttribute('stroke-width', String((ROUND_O.outer[0] - ROUND_O.inner[0]) * K));
    trace.setAttribute('stroke-dasharray', String(circumference));
    trace.setAttribute('stroke-dashoffset', String(circumference * (1 - traceP)));
    trace.setAttribute('transform', `rotate(-90 ${CX} ${CY})`);
    trace.style.display = traceP > 0 && t < T.morph - 0.08 ? '' : 'none';
    roundO.setAttribute('d', ringPath(CX, CY, [ROUND_O.outer[0] * K, ROUND_O.outer[1] * K], [ROUND_O.inner[0] * K, ROUND_O.inner[1] * K]));
    roundO.style.display = t >= T.morph - 0.08 && t < T.morph ? '' : 'none';

    // the symbol: alone and big, then pulled back into the logo
    const place = logoPlace(t);
    const oInLogo = { x: place.x + (LOGO.oCx - LOGO.cx) * place.k, y: place.y + (LOGO.oCy - LOGO.cy) * place.k, k: place.k };
    const pull = inOutQuint(prog(t, T.pull, 1.0));
    const s = { x: lerp(CX, oInLogo.x, pull), y: lerp(CY, oInLogo.y, pull), k: lerp(K, oInLogo.k, pull) };
    // the O answers each letter landing, and settles after the bars
    const lastBar = T.bars + 0.25 * 2 + 0.55;
    let bump = settle(t, lastBar, 0.035);
    T.letters.forEach(at => (bump *= settle(t, at + 0.32, 0.03, 2.6, 9)));
    symbol.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${s.k * bump}) translate(${-LOGO.oCx} ${-LOGO.oCy})`);

    const u = clamp((t - T.morph) / brand.morphDur);
    const split = brand.keyTimes[1];
    frame.setAttribute('d', u < split ? mixPath(morph[0], morph[1], morphEase[0](u / split)) : mixPath(morph[1], morph[2], morphEase[1]((u - split) / (1 - split))));
    frame.style.display = t >= T.morph ? '' : 'none';

    // the months, landed inside the O: a short pulse when the frame closes, then out with the brand's timing
    const firstOut = Math.min(...brand.cells.map(c => c.out));
    logoCells.forEach((cell, i) => {
      const landed = t >= T.depart + departOrder.indexOf(i) * 0.06 + 0.95;
      const pulse = 1 + 0.1 * Math.sin(Math.PI * prog(t, T.depart + departOrder.indexOf(i) * 0.06 + 0.9, 0.3));
      const out = easeCellOut(prog(t, T.cellsOut + brand.cells[i].out - firstOut, 0.3));
      const k = pulse * (1 - out);
      const c = brand.cells[i];
      cell.setAttribute('transform', `translate(${c.x + c.w / 2} ${c.y + c.h / 2}) scale(${Math.max(0, k)}) translate(${-c.x - c.w / 2} ${-c.y - c.h / 2})`);
      cell.style.display = landed && k > 0.001 ? '' : 'none';
    });
    // the bars sweep in once the O is formed, a quarter of a second apart
    logoBars.forEach((bar, i) => {
      const b = brand.bars[i];
      const at = T.bars + i * 0.25;
      bar.setAttribute('x2', String(lerp(b.x1, b.x2, easeSweep(prog(t, at, b.dur)))));
      bar.style.display = t >= at ? '' : 'none';
    });

    // J, B and A land around the O, on the beat
    lettersGroup.setAttribute('transform', `translate(${place.x} ${place.y}) scale(${place.k}) translate(${-LOGO.cx} ${-LOGO.cy})`);
    letters.forEach((letter, i) => {
      const p = prog(t, T.letters[i], 0.7);
      const e = easeLand(p);
      const away = (i === 0 ? -1 : 1) * ((W * 0.3) / place.k) * (1 - e);
      const [cx, cy] = letterCentres[i];
      letter.setAttribute('transform', `translate(${away} 0) translate(${cx} ${cy}) scale(${lerp(2.4, 1, e)}) translate(${-cx} ${-cy})`);
      letter.setAttribute('opacity', String(clamp(p * 4)));
      letter.style.display = p > 0 ? '' : 'none';
    });
  }

  /* 6. the ending */
  function renderEnding(t: number) {
    closing.forEach((line, i) => {
      const rise = outExpo(prog(t, T.closing + i * 0.14, 0.95));
      line.setAttribute('transform', `translate(0 ${(1 - rise) * closingSize * 1.2})`);
      line.style.display = rise > 0 ? '' : 'none';
    });
    const s = outCubic(prog(t, T.signoff, 0.8));
    signoff.setAttribute('y', String(SIGNOFF_Y + (1 - s) * 16));
    signoff.setAttribute('opacity', String(s));
    signoff.style.display = s > 0 ? '' : 'none';
  }

  /* ---------- clock ---------- */

  let start = 0;
  let speed = 1;
  let frozen: number | null = null;
  let request = 0;
  let last = 0;

  const now = () => frozen ?? ((performance.now() - start) / 1000) * speed;
  function tick() {
    const t = now();
    last = Math.min(t, FILM_END);
    render(last);
    root.dispatchEvent(new CustomEvent('film:time', { detail: last }));
    if (t >= FILM_END) {
      root.dispatchEvent(new CustomEvent('film:done', { bubbles: true }));
      return;
    }
    if (frozen === null) request = requestAnimationFrame(tick);
  }
  function play(from = 0) {
    cancelAnimationFrame(request);
    frozen = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      render(FILM_END);
      return;
    }
    start = performance.now() - (from * 1000) / speed;
    tick();
  }
  function seek(t: number) {
    cancelAnimationFrame(request);
    frozen = t;
    last = t;
    render(t);
    root.dispatchEvent(new CustomEvent('film:time', { detail: t }));
  }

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
  root.addEventListener('film:play', () => play(0));

  addEventListener('resize', () => {
    layout();
    render(last);
  });
  document.fonts.ready.then(() => {
    layout();
    const at = new URLSearchParams(location.search).get('t');
    if (at !== null) seek(Number(at));
    else play(0);
  });
  return api;
}
