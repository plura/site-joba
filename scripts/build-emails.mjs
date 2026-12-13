/*
 * Compiles emails/*.mjml into worker/emails/templates.ts. Runs before every build; the output is gitignored.
 * [[x]] placeholders are filled here; {{x}} ones are left for the Worker. Only web-safe fonts in e-mails.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import mjml2html from 'mjml';

// stands for the address of the site; the Worker replaces it with the one serving the form
const ORIGIN = 'https://site.invalid';

const confirmations = {
  people: {
    subject: 'Confirma o teu e-mail | JOBA',
    title: 'Falta só um clique.',
    body: 'Confirma o teu e-mail para entrares na lista de aviso da JOBA. Se não foste tu, ignora esta mensagem.',
    button: 'Confirmar e-mail'
  },
  company: {
    subject: 'Confirme o seu e-mail | JOBA',
    title: 'Falta só um clique.',
    body: 'Confirme o e-mail para ficar na lista de aviso da JOBA. Se não fez este pedido, pode ignorar esta mensagem.',
    button: 'Confirmar e-mail'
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

const out = { origin: ORIGIN, team: await compile('team', {}), confirm: {} };
for (const [audience, texts] of Object.entries(confirmations)) {
  out.confirm[audience] = { subject: texts.subject, html: await compile('confirm', { site: ORIGIN, ...texts }) };
}

mkdirSync('worker/emails', { recursive: true });
writeFileSync(
  'worker/emails/templates.ts',
  '/* Generated from emails/*.mjml by scripts/build-emails.mjs. Do not edit. */\n' +
    'type Confirmation = { subject: string; html: string };\n' +
    `export default ${JSON.stringify(out)} as { origin: string; team: string; confirm: { people: Confirmation; company: Confirmation } };\n`
);
console.log('emails: team, confirm (people, company) -> worker/emails/templates.ts');
