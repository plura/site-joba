/*
 * Brevo: the contact list and every e-mail. The Worker creates what it needs in the account on first use (list,
 * attributes and the two double opt-in templates), so the only manual setup is the API key and a verified sender.
 */
import templates from './emails/templates';

export interface BrevoEnv {
  /** Brevo API key (secret). */
  BREVO_API_KEY?: string;
  /** Sender, verified in Brevo. */
  SENDER_EMAIL: string;
  SENDER_NAME: string;
}

export type Audience = 'people' | 'company';

export interface Setup {
  listId: number;
  templateId: Record<Audience, number>;
}

type Named = { id: number; name: string };

const LIST = 'JOBA pré-lançamento';

/** Contact attributes written by the form. */
const ATTRIBUTES = { NOME: 'text', TIPO: 'text', EMPRESA: 'text', AREA: 'text', MESES: 'text', NOVIDADES: 'boolean' };

/** Calls the Brevo API; throws with the status and Brevo's message when it fails. */
export async function brevo<T>(env: BrevoEnv, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`https://api.brevo.com/v3/${path}`, {
    method,
    headers: { 'api-key': env.BREVO_API_KEY ?? '', Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Brevo ${method} ${path}: ${res.status} ${text}`);
  return (text ? JSON.parse(text) : {}) as T;
}

/** Looks a list up by name through the pages of the lists endpoint. */
async function findList(env: BrevoEnv): Promise<Named | undefined> {
  for (let offset = 0; ; offset += 50) {
    const { lists = [] } = await brevo<{ lists?: Named[] }>(env, 'GET', `contacts/lists?limit=50&offset=${offset}`);
    const found = lists.find(list => list.name === LIST);
    if (found || lists.length < 50) return found;
  }
}

async function ensureList(env: BrevoEnv): Promise<number> {
  const found = await findList(env);
  if (found) return found.id;
  const { folders = [] } = await brevo<{ folders?: Named[] }>(env, 'GET', 'contacts/folders?limit=10&offset=0');
  const folderId = folders[0]?.id ?? (await brevo<Named>(env, 'POST', 'contacts/folders', { name: 'JOBA' })).id;
  return (await brevo<Named>(env, 'POST', 'contacts/lists', { name: LIST, folderId })).id;
}

async function ensureAttributes(env: BrevoEnv): Promise<void> {
  const { attributes = [] } = await brevo<{ attributes?: { name: string }[] }>(env, 'GET', 'contacts/attributes');
  const existing = new Set(attributes.map(attribute => attribute.name.toUpperCase()));
  for (const [name, type] of Object.entries(ATTRIBUTES)) {
    if (!existing.has(name)) await brevo(env, 'POST', `contacts/attributes/normal/${name}`, { type });
  }
}

/** The template name carries a hash of its content, so a changed e-mail becomes a new template. */
async function ensureTemplate(env: BrevoEnv, audience: Audience, origin: string, existing: Named[]): Promise<number> {
  const { subject, html } = templates.confirm[audience];
  const content = html.replaceAll(templates.origin, origin);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(subject + content));
  const hash = [...new Uint8Array(digest).slice(0, 4)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const templateName = `joba-confirm-${audience}-${hash}`;
  const found = existing.find(template => template.name === templateName);
  if (found) return found.id;
  return (await brevo<Named>(env, 'POST', 'smtp/templates', {
    templateName,
    subject,
    htmlContent: content,
    sender: { email: env.SENDER_EMAIL, name: env.SENDER_NAME },
    tag: 'optin', // Brevo only accepts templates with this tag for double opt-in
    isActive: true
  })).id;
}

async function setup(env: BrevoEnv, origin: string): Promise<Setup> {
  const listId = await ensureList(env);
  await ensureAttributes(env);
  const { templates: existing = [] } = await brevo<{ templates?: Named[] }>(env, 'GET', 'smtp/templates?limit=1000&offset=0');
  return {
    listId,
    templateId: {
      people: await ensureTemplate(env, 'people', origin, existing),
      company: await ensureTemplate(env, 'company', origin, existing)
    }
  };
}

let cached: { key: string; value: Promise<Setup> } | undefined;

/**
 * The list and templates to use, looked up (or created) once per Worker instance.
 * @param env Worker environment.
 * @param origin Address of the site, used for the logo in the e-mails.
 */
export function ensureSetup(env: BrevoEnv, origin: string): Promise<Setup> {
  const key = `${origin} ${env.BREVO_API_KEY}`;
  if (cached?.key !== key) cached = { key, value: setup(env, origin) };
  return cached.value.catch(error => {
    forgetSetup();
    throw error;
  });
}

/** Drops the cached ids, for when the list or a template was removed in Brevo. */
export function forgetSetup(): void {
  cached = undefined;
}
