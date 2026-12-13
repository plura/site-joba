# Publicação

O push para `main` publica, através do Workers Builds. Passos a fazer uma vez, na conta Cloudflare profissional.

## 1. Worker

Workers & Pages, criar a partir do repositório `plura/site-joba`.

- Nome: `site-joba`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Non-production branch deploy command: `npx wrangler preview`

## 2. Turnstile

Criar um widget para `joba.pt` (e para o domínio `workers.dev` do Worker, enquanto se testa).

## 3. Resend

Verificar o domínio de envio `send.joba.pt` e criar uma chave com permissão só de envio.

## 4. Variáveis e segredos

Variáveis de build:

| Nome | Valor |
| --- | --- |
| `SITE_URL` | `https://joba.pt` |
| `TURNSTILE_SITE_KEY` | chave pública do widget |
| `ROBOTS_NOINDEX` | `true` até ao lançamento |

Segredos do Worker: `TURNSTILE_SECRET` e `RESEND_API_KEY`. O destinatário e o remetente estão em `wrangler.jsonc`.

## 5. Domínio

Antes de mudar os nameservers para a Cloudflare, copiar os registos de e-mail atuais de `joba.pt` (MX, SPF, DKIM, DMARC), para o `info@joba.pt` não deixar de receber. Depois, acrescentar `joba.pt` como Custom Domain do Worker.

## 6. Verificar

Enviar uma inscrição de cada tipo e confirmar que chegam a notificação e a confirmação.

## Antes do lançamento

- Completar o responsável pelo tratamento em `src/pages/privacidade.astro` (nome, NIF e morada).
- Mudar `ROBOTS_NOINDEX` para `false`.
