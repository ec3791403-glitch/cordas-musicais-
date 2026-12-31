# Cordas de luz

Diversão férias

Toque aqui: https://ec3791403-glitch.github.io/cordas-musicais-/

Instrumento tocado no ar, pela câmera. Junte polegar e indicador nas duas mãos, afaste para esticar uma corda, solte para prender e passe o dedo para tocar.

## Como tocar

| Gesto | O que faz |
|---|---|
| Pinça com as duas mãos e afastar | estica uma corda nova (comprida = grave, curta = aguda) |
| Abrir os dedos | prende a corda no lugar |
| Passar o dedo rápido | toca (mais rápido = mais forte) |
| Pinça na ponta de uma corda | move a ponta e muda a nota |
| Juntar as duas pontas | apaga a corda |

Sem câmera também funciona. No celular, dois dedos esticam e um toca. No computador, clique e arraste para esticar e passe o mouse para tocar.

## As notas

- Afinação em temperamento igual, A4 = 440 Hz, de C2 a C6.
- A altura segue a lei das cordas: metade do comprimento soa uma oitava acima, 2/3 soa uma quinta acima. A nota é encaixada na mais próxima da escala.
- Doze tons e quinze escalas, da cromática aos modos gregos, com a grafia certa de sustenidos e bemóis.
- Com duas cordas ou mais, o painel mostra a cifra do acorde quando reconhece um.

## Rodar no computador

A câmera só abre em `https` ou em `localhost`:

```
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

## Colocar no ar

São só arquivos estáticos, sem build. Serve em GitHub Pages, Cloudflare Pages ou Netlify, apontando para a raiz do repositório. No GitHub Pages gratuito, o repositório precisa ser público.

## Onde mexer

- `app.js`, no topo: `AJUSTE` controla a sensibilidade da pinça e do toque; `ESCALAS` e `CORES` mudam notas e cores.
- `index.html`: textos e visual.
- `vendor/`: rastreador de mãos do Google (MediaPipe 1.5.0, licença Apache 2.0; `modelo-maos.txt` é o modelo em base64) e a fonte Familjen Grotesk (OFL).

## Privacidade

O rastreamento roda no próprio aparelho. A página só pode buscar os próprios arquivos (`connect-src 'self'` no `index.html`), então a imagem da câmera não é enviada, e a telemetria do MediaPipe fica bloqueada.

Requer Safari 16.4 ou mais novo, ou Chrome/Edge/Firefox atuais.
