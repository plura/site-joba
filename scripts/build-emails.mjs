/*
 * Compiles emails/*.mjml into worker/emails/templates.ts. Runs before every build; the output is gitignored.
 * [[x]] placeholders are filled here; {{x}} ones are left for the Worker. Only web-safe fonts in e-mails.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import mjml2html from 'mjml';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const site = (env.SITE_URL || 'https://joba.pt').replace(/\/$/, '');

const replies = {
  people: {
    subject: 'Ficas na lista da JOBA',
    title: 'Ficas na lista.',
    body: 'Avisamos-te quando abrirmos. Se quiseres que apaguemos os teus dados, basta responder a este e-mail.'
  },
  company: {
    subject: 'Ficámos com o seu contacto | JOBA',
    title: 'Ficámos com o seu contacto.',
    body: 'Avisamos quando abrirmos. Para que os dados sejam apagados, basta responder a este e-mail.'
  }
};

async function compile(name, values) {
  const path = `emails/${name}.mjml`;
  const source = readFileSync(path, 'utf8').replace(/\[\[(\w+)\]\]/g, (_, key) => {
    if (!(key in values)) throw new Error(`${path}: no value for [[${key}]]`);
    return values[key];
  });
  const { html, errors } = await mjml2html(source, { validationLevel: 'strict', filePath: path });
  if (errors.length) {
    console.error(`${path}:\n${errors.map(e => e.formattedMessage).join('\n')}`);
    process.exit(1);
  }
  return html;
}

const out = { team: await compile('team', { site }) };
for (const [key, reply] of Object.entries(replies)) {
  out[key] = {
    subject: reply.subject,
    html: await compile('reply', { site, ...reply }),
    text: `${reply.title}\n\n${reply.body}\n\nJOBA\n${site}`
  };
}

mkdirSync('worker/emails', { recursive: true });
writeFileSync(
  'worker/emails/templates.ts',
  '/* Generated from emails/*.mjml by scripts/build-emails.mjs. Do not edit. */\n' +
    'type Reply = { subject: string; html: string; text: string };\n' +
    `export default ${JSON.stringify(out)} as { team: string; people: Reply; company: Reply };\n`
);
console.log('emails: team, people, company -> worker/emails/templates.ts');
