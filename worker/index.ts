/*
 * The site's Worker. Cloudflare serves the static build directly; only /api/* runs this (run_worker_first in
 * wrangler.jsonc). POST /api/signup checks the rate limit and the Turnstile token, e-mails the sign-up to the
 * JOBA inbox via Resend, then sends a short confirmation. The confirmation repeats nothing the visitor typed,
 * so the form can't be used to send other people's text around.
 */
import templates from './emails/templates';
import { render } from './render';
import { MONTHS } from '../src/i18n/ui';

interface Env {
  /** The static build, for paths under /api/ that are not handled here. */
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Messages per IP per minute (ratelimits in wrangler.jsonc). */
  SIGNUP_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Recipient of sign-ups. */
  CONTACT_TO: string;
  /** Sender, on a domain verified in Resend. */
  CONTACT_FROM: string;
  /** Resend API key (secret). */
  RESEND_API_KEY?: string;
  /** Turnstile secret key (secret). */
  TURNSTILE_SECRET?: string;
  /** "1" logs messages instead of sending them (local development and previews). */
  MAIL_DRY_RUN?: string;
}

/** Error codes the form maps to its own messages (ui.ts, signup.errors). */
type SignupError = 'invalid' | 'check' | 'failed' | 'limit';

interface Mail {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  html: string;
  text: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** A trimmed single-line text field, '' when missing or a file. */
const field = (form: FormData, key: string): string => {
  const value = form.get(key);
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
};

async function human(token: string, ip: string | null, secret: string): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body });
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

async function send(mail: Mail, env: Env): Promise<boolean> {
  if (env.MAIL_DRY_RUN === '1') {
    console.log('mail (dry run):', JSON.stringify({ ...mail, html: `${mail.html.length} characters` }, null, 2));
    return true;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(mail)
    });
    if (!res.ok) console.error('mail: Resend', res.status, await res.text());
    return res.ok;
  } catch (error) {
    console.error('mail: Resend', error);
    return false;
  }
}

async function signup(request: Request, env: Env): Promise<Response> {
  const fail = (error: SignupError, status: number): Response => Response.json({ ok: false, error }, { status });

  // only this site's own pages post here
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail('invalid', 403);
  if (Number(request.headers.get('Content-Length') ?? 0) > 32_000) return fail('invalid', 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('invalid', 400);
  }
  const audience = field(form, 'audience');
  const name = field(form, 'name');
  const email = field(form, 'email');
  const area = field(form, 'area');
  const company = audience === 'company' ? field(form, 'company') : '';
  const months = [...new Set(form.getAll('months').map(Number))]
    .filter(n => Number.isInteger(n) && n >= 1 && n <= 12)
    .sort((a, b) => a - b)
    .map(n => MONTHS[n - 1])
    .join(', ');
  if (
    (audience !== 'people' && audience !== 'company') ||
    !name || name.length > 200 ||
    !EMAIL.test(email) || email.length > 254 ||
    (audience === 'company' && !company) || company.length > 200 ||
    area.length > 200 ||
    field(form, 'consent') !== 'yes'
  ) return fail('invalid', 422);

  const ip = request.headers.get('CF-Connecting-IP');
  if (env.SIGNUP_LIMIT && !(await env.SIGNUP_LIMIT.limit({ key: ip ?? 'unknown' })).success) return fail('limit', 429);

  if (!env.TURNSTILE_SECRET || !env.CONTACT_TO || !env.CONTACT_FROM || (!env.RESEND_API_KEY && env.MAIL_DRY_RUN !== '1')) {
    console.error('signup: TURNSTILE_SECRET, RESEND_API_KEY, CONTACT_TO or CONTACT_FROM is not set');
    return fail('failed', 500);
  }
  if (!(await human(field(form, 'cf-turnstile-response'), ip, env.TURNSTILE_SECRET))) return fail('check', 403);

  const kind = audience === 'company' ? 'Empresa' : 'Quem procura trabalho';
  const rows: [string, string][] = [
    ['Tipo', kind], ['Nome', name], ['E-mail', email], ['Empresa', company], ['Área', area], ['Meses', months]
  ];
  const team: Mail = {
    from: env.CONTACT_FROM,
    to: [env.CONTACT_TO],
    reply_to: email,
    subject: `Nova inscrição (${kind.toLowerCase()}): ${name}`,
    html: render(templates.team, { kind, name, email, company, area, months }),
    text: rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\n')
  };
  if (!(await send(team, env))) return fail('failed', 502);

  // the confirmation is a courtesy: if it fails, the sign-up has already arrived
  const reply = audience === 'company' ? templates.company : templates.people;
  await send({
    from: env.CONTACT_FROM,
    to: [email],
    reply_to: env.CONTACT_TO,
    subject: reply.subject,
    html: reply.html,
    text: reply.text
  }, env);

  return Response.json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === '/api/signup') {
      return request.method === 'POST' ? signup(request, env) : new Response(null, { status: 405, headers: { Allow: 'POST' } });
    }
    return env.ASSETS.fetch(request);
  }
};
