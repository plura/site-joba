# Filme da marca: versões

Filme da marca, pensado para ecrãs de desktop e portáteis (a v1 era vertical 9:16). Está separado da intro do site (`/website-intro/` e `/website-intro/long/`), que não usa este sistema de versões.

## Como se organiza

- **Em curso:** `src/components/BrandFilm.astro` e `src/scripts/brand-film.ts` (ferramentas partilhadas com a intro do site em `src/scripts/motion/`). Pré-visualização em `/brand-film/`.
- **Versões congeladas:** `src/brand-film/versions/vN/`, cada uma com todos os seus ficheiros (incluindo textos). Pré-visualização em `/brand-film/vN/`. Não se editam.
- Cada versão apresentada ao Tiago é congelada antes de se começar a seguinte. A barra da pré-visualização tem um seletor de versões.
- Uma versão vertical (por exemplo para Reels) será uma adaptação à parte e não muda a composição original.
- Para recuperar uma parte de uma versão anterior, copia-se essa parte da pasta da versão para o filme em curso.
- **Pré-visualização independente:** cada versão congelada tem um `preview.html` na sua pasta, que abre diretamente no browser (sem servidor), com os mesmos controlos. É gerado a partir da build do site, por isso corre o mesmo código: `npm run build` e depois `node src/brand-film/make-previews.mjs`. A versão Astro é a referência; estes ficheiros são só para rever.

## Congelar uma versão

1. Copiar `src/components/BrandFilm.astro`, `src/scripts/brand-film.ts` (como `film.ts`) e `src/scripts/motion/` para `src/brand-film/versions/vN/`, com os textos em `texts.ts`, e corrigir os imports.
2. `npm run build` e `node src/brand-film/make-previews.mjs`.
3. Acrescentar a versão abaixo, com as partes e os tempos.

## Versões

### v1 (14 dez 2026), cerca de 32,5 s

| Parte | Tempo | O que acontece |
| --- | --- | --- |
| 1. Setores | 0 a 7,5 s | Linha de 12 meses. Cada setor estica tanto quanto dura a sua época: Eventos (sobe), Hotelaria (cai), Restauração (rola por cima, mesma época), Vindima (zoom), Comércio e Logística (entram de lados opostos). |
| 2. Épocas | 7,5 a 14 s | A linha dobra-se no calendário 4 x 3. O ano corre mês a mês, as épocas acendem e os setores aparecem por baixo. |
| 3. O ano | 14 a 19,5 s | O calendário abre numa linha mais larga que o ecrã, enrola-se num anel (verão em cima) e dá uma volta. |
| 4. O O | 19,5 a 24,5 s | Um anel branco desenha-se dentro do anel dos meses e transforma-se no O da marca. Os meses voam para dentro do O e as barras entram. |
| 5. Logótipo | 24,5 a 26 s | A câmara recua. J, B e A pousam à volta do O, uma de cada vez. Os meses saem. |
| 6. Final | 26 a 32,5 s | O logótipo sobe. "Trabalho sazonal e de curta duração." e "Em breve · joba.pt". |

### v2 (14 dez 2026), cerca de 32,5 s

Composição horizontal, calculada para o ecrã em que toca (referência 1440 x 900; testada em 1024 x 768, 1280 x 800, 1920 x 1080 e 2560 x 1080). Mesma história e mesmos tempos da v1.

| Parte | Tempo | O que acontece |
| --- | --- | --- |
| 1. Setores | 0 a 7,5 s | Nomes muito grandes, alinhados à esquerda, sobre uma linha de 12 meses que atravessa o ecrã. Cada nome estica tanto quanto dura a sua época. |
| 2. Épocas | 7,5 a 14 s | A linha dobra-se no calendário 4 x 3, à esquerda; os setores aparecem numa coluna à direita enquanto o ano corre. |
| 3. O ano | 14 a 19,5 s | O calendário abre numa linha mais larga que o ecrã, enrola-se num anel (verão em cima) e dá uma volta. |
| 4. O O | 19,5 a 24,5 s | Um anel branco desenha-se dentro do anel dos meses e torna-se o O da marca. Os meses voam para dentro e as barras entram. |
| 5. Logótipo | 24,5 a 26 s | A câmara recua, J, B e A pousam à volta do O. |
| 6. Final | 26 a 32,5 s | Logótipo, "Trabalho sazonal e de curta duração." e "Em breve · joba.pt". |
