# Plura Animation Studio

Um sítio para ver todas as animações e as suas versões. Só funciona no servidor local:

1. `npm run dev`
2. Abrir `http://localhost:4321/studio/`

No site publicado, `/studio/` só diz que a ferramenta é local.

## Como funciona

- A animação ocupa a janela inteira.
- Um painel flutuante, em baixo, tem: tocar ou pausar, velocidade (0,5× a 2×), animação e versão. Desaparece quando o rato para e volta com qualquer movimento ou tecla. A barra de espaço também toca e pausa.
- O endereço guarda a animação e a versão (`?a=brand-film&v=v2`).

## Ficheiros

- Página: `src/pages/studio/index.astro`. Lógica: `src/studio/studio.ts`. Estilo: `src/studio/studio.css`.
- O que aparece: `src/studio/registry.ts`. Para juntar uma animação, acrescenta-se aí. As versões congeladas do filme da marca entram sozinhas.
- As animações abrem com `?embed`, que esconde as suas barras de controlo.

## Por fazer

- Aplicar o Plura Design System V2 (`plura/design-system`, `css/plura-ds.css`, copiado tal como está) quando o repositório estiver acessível a este projeto. Até lá o painel usa estilos neutros.
