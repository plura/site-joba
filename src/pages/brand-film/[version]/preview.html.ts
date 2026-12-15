// Serves each frozen version's standalone preview (src/brand-film/versions/vN/preview.html) at /brand-film/vN/preview.html,
// so the Animation Studio can open it. The file itself also opens on its own, without a server.
import type { APIRoute } from 'astro';

export function getStaticPaths() {
  const files = import.meta.glob<string>('../../../brand-film/versions/v*/preview.html', { query: '?raw', import: 'default', eager: true });
  return Object.entries(files).map(([path, html]) => ({ params: { version: path.match(/\/(v\d+)\//)![1] }, props: { html } }));
}

export const GET: APIRoute = ({ props }) => new Response(props.html as string, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
