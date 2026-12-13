/*
 * The 12-month calendar that fills up and turns into the O.
 * One clock drives the whole stage: render(t) sets every shape for the instant t (seconds).
 * Geometry is in logo units. The calendar has the proportions of the brand signature;
 * the inside of the O has the same rows, so turning one into the other only narrows the columns.
 */
const O = { x: 136.46, y: 50 }; // centre of the O
const LOGO = { x: 185.55, width: 375.1 }; // viewBox centre and width
const CELL_HEIGHT = 10.23;
const ROWS = [23.56, 44.88, 66.2];
const CALENDAR = { width: 26, pitch: 33.6 }; // signature columns
const INSIDE = { width: 11.66, pitch: 15.26 }; // columns inside the O
const BARS_IN_O = [[111.06, 131.34], [126.32, 146.6], [141.58, 161.86]];

/** Seconds: [start, duration]. */
const CUE = {
  cell: (i: number) => [0.15 + i * 0.1, 0.38],
  labelsOut: [1.75, 0.3],
  bar: (i: number) => [1.95 + i * 0.25, 0.42],
  morph: [3.0, 0.8],
  frame: [3.35, 0.55],
  letter: (i: number) => [3.6 + i * 0.09, 0.45],
  cellOut: (i: number) => [3.95 + (i % 4) * 0.04, 0.3]
} as const;
export const STAGE_END = 4.4;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const progress = (t: number, [start, duration]: readonly number[]) => clamp((t - start) / duration);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const easePop = (p: number) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
/** Scales around a point. */
const around = (x: number, y: number, s: number) => `translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`;

export function createStage(section: HTMLElement) {
  const svg = section.querySelector<SVGSVGElement>('.intro__logo')!;
  const all = <T extends SVGElement>(selector: string) => Array.from(svg.querySelectorAll<T>(selector));
  const grid = svg.querySelector<SVGGElement>('[data-grid]')!;
  const cells = all<SVGRectElement>('[data-cell] rect');
  const labels = all<SVGTextElement>('[data-cell] text');
  const bars = all<SVGLineElement>('[data-bar]');
  const frame = svg.querySelector<SVGPathElement>('[data-frame]')!;
  const letters = all<SVGPathElement>('[data-letter]');
  let request = 0;

  function render(t: number) {
    const box = svg.getBoundingClientRect();
    const outer = section.getBoundingClientRect();
    const unit = box.width / LOGO.width; // pixels per logo unit
    const morph = easeInOut(progress(t, CUE.morph));

    // the calendar starts big, in the middle of the screen, and lands inside the O
    const big = Math.min(outer.width * 0.86, 640) / (126.8 * unit);
    const middle = outer.top + Math.min(outer.height, innerHeight) / 2;
    const dx = lerp(LOGO.x - O.x, 0, morph);
    const dy = lerp((middle - (box.top + box.height / 2)) / unit, 0, morph);
    grid.setAttribute('transform', `translate(${dx} ${dy}) ${around(O.x, O.y, lerp(big, 1, morph))}`);

    const width = lerp(CALENDAR.width, INSIDE.width, morph);
    const pitch = lerp(CALENDAR.pitch, INSIDE.pitch, morph);
    const left = O.x - (3 * pitch + width) / 2;

    cells.forEach((cell, i) => {
      const x = left + (i % 4) * pitch;
      const y = ROWS[Math.floor(i / 4)];
      const pop = progress(t, CUE.cell(i));
      const out = progress(t, CUE.cellOut(i));
      const scale = (pop === 0 ? 0 : easePop(pop)) * (1 - out ** 2);
      cell.setAttribute('x', String(x));
      cell.setAttribute('width', String(width));
      cell.parentElement!.setAttribute('transform', around(x + width / 2, y + CELL_HEIGHT / 2, Math.max(0, scale)));
      labels[i].setAttribute('x', String(x + width / 2));
      labels[i].setAttribute('opacity', String(1 - progress(t, CUE.labelsOut)));
    });

    bars.forEach((bar, i) => {
      // row i starts one column further right: jan-fev, jun-jul, nov-dez
      const from = left + i * pitch + CELL_HEIGHT / 2;
      const to = left + i * pitch + pitch + width - CELL_HEIGHT / 2;
      const x1 = lerp(from, BARS_IN_O[i][0], morph);
      const x2 = lerp(to, BARS_IN_O[i][1], morph);
      const sweep = easeOut(progress(t, CUE.bar(i)));
      bar.setAttribute('x1', String(x1));
      bar.setAttribute('x2', String(lerp(x1, x2, sweep)));
      bar.setAttribute('stroke-width', String(lerp(CELL_HEIGHT, 9.72, morph)));
      bar.setAttribute('opacity', sweep === 0 ? '0' : '1');
    });

    const ring = progress(t, CUE.frame);
    frame.setAttribute('opacity', String(easeOut(ring)));
    frame.setAttribute('transform', around(O.x, O.y, lerp(1.45, 1, easeOut(ring))));

    letters.forEach((letter, i) => {
      const rise = easeOut(progress(t, CUE.letter(i)));
      letter.setAttribute('opacity', String(rise));
      letter.setAttribute('transform', `translate(0 ${(1 - rise) * 26})`);
    });

    svg.style.visibility = 'visible';
  }

  return {
    play() {
      cancelAnimationFrame(request);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start = performance.now();
      const tick = (now: number) => {
        const t = still ? STAGE_END : Math.max(0, (now - start) / 1000);
        render(t);
        if (t < STAGE_END) request = requestAnimationFrame(tick);
      };
      tick(start);
    }
  };
}
