/*
 * Plura Animation Studio, client side. The animation's own page plays in a full-window iframe (?embed hides its
 * bars); the panel drives it through the API the film exposes on its element. The choice lives in the address.
 */
import type { Animation, Project } from './registry';

interface Film { play(from?: number): void; pause(): void; resume(): void; setSpeed(v: number): void }
type FilmElement = HTMLElement & { film?: Film };

const PAUSE = 'M4 3h3v10H4zM9 3h3v10H9z';
const PLAY = 'M5 3l8 5-8 5z';
const REPLAY = 'M8 3a5 5 0 1 1-4.6 3H1.5L4 3l2.5 3H4.9A3.5 3.5 0 1 0 8 4.5z';

export function startStudio(app: HTMLElement) {
  const projects: Project[] = JSON.parse(app.dataset.projects!);
  const all = projects.flatMap(p => p.animations);
  const $ = <E extends Element>(selector: string) => app.querySelector<E>(selector)!;
  const frame = $<HTMLIFrameElement>('[data-frame]');
  const panel = $<HTMLElement>('[data-panel]');
  const playButton = $<HTMLButtonElement>('[data-play]');
  const icon = $<SVGPathElement>('[data-icon]');
  const speedSelect = $<HTMLSelectElement>('[data-speed]');
  const animationSelect = $<HTMLSelectElement>('[data-animation]');
  const versionSelect = $<HTMLSelectElement>('[data-version]');

  const params = new URLSearchParams(location.search);
  let animation: Animation = all.find(a => a.id === params.get('a')) ?? all[0];
  let versionId = params.get('v') ?? animation.versions[0].id;
  let playing = true;

  const film = () => frame.contentDocument?.querySelector<FilmElement>('.brand-film, .film')?.film ?? null;

  function setPlaying(value: boolean) {
    playing = value;
    const replayOnly = animation.control === 'replay';
    icon.setAttribute('d', replayOnly ? REPLAY : value ? PAUSE : PLAY);
    playButton.setAttribute('aria-label', replayOnly ? 'Repetir' : value ? 'Pausa' : 'Tocar');
  }

  /** Loads the chosen version; once the film is there, applies the speed and listens for its end. */
  function load() {
    const version = animation.versions.find(v => v.id === versionId) ?? animation.versions[0];
    versionId = version.id;
    history.replaceState(null, '', `?a=${animation.id}&v=${version.id}`);
    frame.src = `${version.url}?embed`;
    speedSelect.disabled = animation.control !== 'film';
    setPlaying(true);
    frame.onload = () => attach();
  }
  function attach(tries = 0) {
    const f = film();
    if (!f) {
      if (animation.control === 'film' && tries < 50) setTimeout(() => attach(tries + 1), 100);
      return;
    }
    f.setSpeed(Number(speedSelect.value));
    const root = frame.contentDocument!.querySelector('.brand-film, .film')!;
    for (const name of ['film:done', 'intro:done']) root.addEventListener(name, () => setPlaying(false));
  }

  function fillSelects() {
    animationSelect.replaceChildren(
      ...projects.map(p => {
        const group = document.createElement('optgroup');
        group.label = p.name;
        group.append(...p.animations.map(a => new Option(a.name, a.id, false, a.id === animation.id)));
        return group;
      })
    );
    versionSelect.replaceChildren(...animation.versions.map(v => new Option(v.label, v.id, false, v.id === versionId)));
    versionSelect.disabled = animation.versions.length < 2;
  }

  function toggle() {
    const f = film();
    if (animation.control === 'replay' || !f) return load();
    if (playing) f.pause();
    else f.resume();
    setPlaying(!playing);
  }

  playButton.addEventListener('click', toggle);
  speedSelect.addEventListener('change', () => film()?.setSpeed(Number(speedSelect.value)));
  animationSelect.addEventListener('change', () => {
    animation = all.find(a => a.id === animationSelect.value)!;
    versionId = animation.versions[0].id;
    fillSelects();
    load();
  });
  versionSelect.addEventListener('change', () => {
    versionId = versionSelect.value;
    load();
  });

  // the panel fades away when the mouse rests, and comes back on any movement or key
  let idle = 0;
  const wake = () => {
    panel.classList.remove('is-idle');
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      if (!panel.matches(':hover, :focus-within')) panel.classList.add('is-idle');
    }, 2500);
  };
  for (const name of ['mousemove', 'pointerdown', 'keydown']) addEventListener(name, wake);
  // the iframe swallows the mouse: listen inside it too
  frame.addEventListener('load', () => {
    for (const name of ['mousemove', 'pointerdown', 'keydown']) frame.contentWindow?.addEventListener(name, wake);
    frame.contentWindow?.addEventListener('keydown', event => {
      if ((event as KeyboardEvent).code === 'Space') { event.preventDefault(); toggle(); }
    });
  });
  addEventListener('keydown', event => {
    if (event.code === 'Space' && !(event.target as HTMLElement).closest('select, button')) { event.preventDefault(); toggle(); }
  });

  fillSelects();
  load();
  wake();
}
