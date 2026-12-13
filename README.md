# site-joba

Página de pré-lançamento da JOBA em [joba.pt](https://joba.pt), com inscrição para aviso de abertura. A aplicação ficará em app.joba.pt, noutro repositório.

Astro (site estático) e um Cloudflare Worker para o formulário, com Turnstile e Brevo (lista de contactos com confirmação por e-mail).

## Trabalhar no projeto

Requer Node (versão em `.nvmrc`).

```sh
npm install
npm run dev              # site em http://localhost:4321 (sem o formulário)
cp .dev.vars.example .dev.vars
npm run preview:worker   # site e formulário; as inscrições são escritas no terminal
npm run build            # tem de passar limpo antes de publicar
```

## Onde está cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `src/i18n/ui.ts` | Textos do site (só PT-PT) |
| `src/pages/privacidade.astro` | Política de privacidade |
| `worker/` | Envio do formulário e ligação à Brevo |
| `emails/` | E-mails em MJML; os textos das confirmações estão em `scripts/build-emails.mjs` |
| `src/styles/tokens.css`, `public/brand/` | Cópias de `plura/brand-joba` |

A marca vem do repositório `plura/brand-joba`: os ficheiros copiam-se, não se redesenham. `favicon.ico`, `apple-touch-icon.png`, `og.png` e `email/joba-logo.png` foram gerados a partir dos SVG desse repositório.

A fonte Mona Sans é servida pelo próprio site (licença em `public/fonts/`).

Publicação e configuração: [docs/deploy.md](docs/deploy.md).
