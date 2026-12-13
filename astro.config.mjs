// @ts-check
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

// The config can't read astro:env, so SITE_URL is loaded here (a Cloudflare build variable in production).
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

export default defineConfig({
  site: env.SITE_URL || 'http://localhost:4321',
  output: 'static',
  trailingSlash: 'always',
  env: {
    schema: {
      ROBOTS_NOINDEX: envField.boolean({ context: 'server', access: 'public', default: true }),
      // the default is Cloudflare's test key, which always passes (pairs with the test secret)
      TURNSTILE_SITE_KEY: envField.string({ context: 'client', access: 'public', default: '1x00000000000000000000AA' })
    }
  }
});
