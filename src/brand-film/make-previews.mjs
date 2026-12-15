/*
 * Makes a standalone preview (one HTML file, no server needed) for each frozen version of the brand film,
 * from the site's own build, so it runs the same code: src/brand-film/versions/vN/preview.html.
 * The Astro version stays the source of truth; these files are only for review.
 *
 * Run from the repository root, after `npm run build`:  node src/brand-film/make-previews.mjs
 * A version that already has its preview keeps it (frozen versions never change); --force makes them all again.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const dist = 'dist';
const versionsDir = 'src/brand-film/versions';
const versions = readdirSync(versionsDir).filter(name => /^v\d+$/.test(name));

const inlineFonts = css =>
  css.replace(/url\(["']?(\/fonts\/[^)"']+\.woff2)["']?\)/g, (_, path) => `url(data:font/woff2;base64,${readFileSync(join(dist, path)).toString('base64')})`);

const force = process.argv.includes('--force');
for (const version of versions) {
  if (!force && existsSync(join(versionsDir, version, 'preview.html'))) {
    console.log(`${version}: preview.html already there, kept`);
    continue;
  }
  const page = join(dist, 'brand-film', version, 'index.html');
  if (!existsSync(page)) {
    console.warn(`${version}: no build found at ${page}, skipped`);
    continue;
  }
  let html = readFileSync(page, 'utf8');
  // links that need a server go; the styles and the scripts come inside the file
  html = html.replace(/<link rel="(?:icon|preload|apple-touch-icon|canonical)"[^>]*>/g, '');
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>${inlineFonts(readFileSync(join(dist, href), 'utf8'))}</style>`);
  html = html.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => `<style>${inlineFonts(css)}</style>`);
  html = html.replace(/<script type="module" src="([^"]+)"><\/script>/g, (_, src) => {
    const { outputFiles } = buildSync({ entryPoints: [join(dist, src)], bundle: true, write: false, format: 'esm', minify: true });
    return `<script type="module">${outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`;
  });
  // the version selector points at the other previews next to this one; the film in progress has no preview
  html = html.replace(/<option value="\/brand-film\/"[^>]*>[^<]*<\/option>/, '');
  html = html.replace(/value="\/brand-film\/(v\d+)\/"/g, (_, v) => `value="../${v}/preview.html"`);
  writeFileSync(join(versionsDir, version, 'preview.html'), html);
  console.log(`${version}: ${join(versionsDir, version, 'preview.html')} (${Math.round(html.length / 1024)} KB)`);
}
