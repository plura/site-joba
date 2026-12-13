import type { APIRoute } from 'astro';
import { ROBOTS_NOINDEX } from 'astro:env/server';

export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', 'Allow: /'];
  if (!ROBOTS_NOINDEX) lines.push(`Sitemap: ${new URL('/sitemap.xml', site)}`);
  return new Response(`${lines.join('\n')}\n`);
};
