/*
 * Plura Animation Studio: what it can show. Projects hold animations, animations hold versions.
 * To add an animation, add an entry here; frozen brand film versions (src/brand-film/versions/vN/) appear on their own.
 * control "film": the page exposes a film API (play, pause, speed); "replay": it can only be played again from the start.
 */

export interface Version { id: string; label: string; url: string }
export interface Animation { id: string; name: string; control: 'film' | 'replay'; versions: Version[] }
export interface Project { name: string; animations: Animation[] }

const frozenBrandFilm: Version[] = Object.keys(import.meta.glob('../brand-film/versions/v*/BrandFilm.astro'))
  .map(path => path.match(/\/(v\d+)\//)![1])
  .sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)))
  .map(id => ({ id, label: id, url: `/brand-film/${id}/` }));

export const projects: Project[] = [
  {
    name: 'JOBA',
    animations: [
      {
        id: 'brand-film',
        name: 'Filme da marca',
        control: 'film',
        versions: [{ id: 'atual', label: 'Em curso', url: '/brand-film/' }, ...frozenBrandFilm]
      },
      { id: 'website-intro', name: 'Intro do site', control: 'replay', versions: [{ id: 'atual', label: 'Atual', url: '/website-intro/' }] },
      { id: 'website-intro-long', name: 'Intro do site, versão longa', control: 'film', versions: [{ id: 'atual', label: 'Atual', url: '/website-intro/long/' }] }
    ]
  }
];
