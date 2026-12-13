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

## 3. Brevo

Numa conta Brevo da JOBA (criada com `info@joba.pt`):

1. Autenticar o domínio `joba.pt` (registos DNS indicados pela Brevo; não mudam o correio) e acrescentar o remetente `info@joba.pt`.
2. Criar uma chave de API.
3. Em Security, Authorised IPs, desativar o bloqueio de IPs desconhecidos para chaves de API: o Worker não tem IP fixo. Em troca, a chave passa a funcionar a partir de qualquer IP, por isso guarda-se apenas como segredo.

Não é preciso criar mais nada: na primeira inscrição o Worker cria a lista "JOBA pré-lançamento", os atributos (NOME, TIPO, EMPRESA, AREA, MESES, NOVIDADES) e os dois modelos de confirmação (etiqueta `optin`).

## 4. Variáveis e segredos

Variáveis de build:

| Nome | Valor |
| --- | --- |
| `SITE_URL` | `https://joba.pt` (até ligar o domínio, o endereço `workers.dev`) |
| `TURNSTILE_SITE_KEY` | chave pública do widget |
| `ROBOTS_NOINDEX` | `true` até ao lançamento |

Segredos do Worker: `TURNSTILE_SECRET` e `BREVO_API_KEY`. O destinatário dos avisos e o remetente estão em `wrangler.jsonc`.

## 5. Domínio

Antes de mudar os nameservers para a Cloudflare, copiar os registos de e-mail atuais de `joba.pt` (MX, SPF, DKIM, DMARC), para o `info@joba.pt` não deixar de receber. Depois, acrescentar `joba.pt` como Custom Domain do Worker.

## 6. Verificar

Enviar uma inscrição de cada tipo, confirmar no e-mail recebido e verificar o contacto na lista da Brevo. A de empresa envia também um aviso para `info@joba.pt`. Repetir uma inscrição já confirmada, para ver a resposta.

## Antes do lançamento

- Completar o responsável pelo tratamento em `src/pages/privacidade.astro` (nome, NIF e morada).
- Mudar `ROBOTS_NOINDEX` para `false`.
