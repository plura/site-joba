/*
 * The site's Worker. Cloudflare serves the static build directly; only /api/* runs this (run_worker_first in
 * wrangler.jsonc). POST /api/signup checks the rate limit and the Turnstile token and starts Brevo's double
 * opt-in: the contact only joins the list after clicking the link in the e-mail. The e-mail repeats nothing the
 * visitor typed, so the form can't be used to send other people's text around. Sign-ups from companies are also
 * e-mailed to the JOBA inbox.
 */
import { brevo, ensureSetup, forgetSetup, type Audience, type BrevoEnv } from './brevo';
import templates from './emails/templates';
import { render } from './render';
import { MONTHS } from '../src/i18n/ui';

interface Env extends BrevoEnv {
  /** The static build, for paths under /api/ that are not handled here. */
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Messages per IP per minute (ratelimits in wrangler.jsonc). */
  SIGNUP_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Recipient of company sign-ups. */
  CONTACT_TO: string;
  /** Turnstile secret key (secret). */
  TURNSTILE_SECRET?: string;
  /** "1" logs what would be sent to Brevo instead of sending it (local development and previews). */
  MAIL_DRY_RUN?: string;
}

/** Error codes the form maps to its own messages (ui.ts, signup.errors). */
type SignupError = 'invalid' | 'check' | 'failed' | 'limit';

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

  if (!env.TURNSTILE_SECRET || !env.SENDER_EMAIL || !env.CONTACT_TO || (!env.BREVO_API_KEY && env.MAIL_DRY_RUN !== '1')) {
    console.error('signup: TURNSTILE_SECRET, BREVO_API_KEY, SENDER_EMAIL or CONTACT_TO is not set');
    return fail('failed', 500);
  }
  if (!(await human(field(form, 'cf-turnstile-response'), ip, env.TURNSTILE_SECRET))) return fail('check', 403);

  const news = field(form, 'news') === 'yes';
  const kind = audience === 'company' ? 'Empresa' : 'Procuro trabalho';
  const origin = new URL(request.url).origin;
  const attributes = Object.fromEntries(
    Object.entries({ NOME: name, TIPO: kind, EMPRESA: company, AREA: area, MESES: months }).filter(([, value]) => value)
  );
  const contact = { email, attributes: { ...attributes, NOVIDADES: news }, redirectionUrl: `${origin}/confirmado/` };

  const rows: [string, string][] = [
    ['Tipo', kind], ['Nome', name], ['E-mail', email], ['Empresa', company], ['Área', area], ['Meses', months],
    ['Novidades', news ? 'sim' : 'não']
  ];
  const notice = {
    sender: { email: env.SENDER_EMAIL, name: env.SENDER_NAME },
    to: [{ email: env.CONTACT_TO }],
    replyTo: { email },
    subject: `Nova inscrição de empresa (por confirmar): ${name}`,
    htmlContent: render(templates.team, { kind, name, email, company, area, months, news: news ? 'sim' : 'não' }),
    textContent: rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\n')
  };

  if (env.MAIL_DRY_RUN === '1') {
    console.log('brevo (dry run):', JSON.stringify({ contact, notice: audience === 'company' ? notice.subject : null }));
    return Response.json({ ok: true });
  }

  try {
    const setup = await ensureSetup(env, origin);
    await brevo(env, 'POST', 'contacts/doubleOptinConfirmation', {
      ...contact,
      includeListIds: [setup.listId],
      templateId: setup.templateId[audience as Audience]
    });
  } catch (error) {
    forgetSetup();
    console.error('signup:', error);
    return fail('failed', 502);
  }

  // the notice is a courtesy: the contact is in Brevo once confirmed, whether or not this arrives
  if (audience === 'company') {
    await brevo(env, 'POST', 'smtp/email', notice).catch(error => console.error('signup: notice', error));
  }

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
