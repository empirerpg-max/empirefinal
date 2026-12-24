# A referência de abertura

Pin: https://br.pinterest.com/pin/550213279504174436/
MP4 (direto do CDN, pode sair do ar):
https://v1.pinimg.com/videos/iht/expMp4/86/a5/8a/86a58a916af5eb4ca498ffbfb0c30423_720w.mp4

736×414, 30 fps, 12,05s. Abertura da premiação WBJ (走鐘獎), 2025.

O vídeo em si **não** é versionado: é material de terceiros e serve de
referência de linguagem, não de peça. O que fica aqui é o que foi medido dele,
que é o que importa para construir:

| Arquivo | O que é |
|---|---|
| `folha.jpg` | 16 quadros da peça inteira |
| `ato1.jpg` | os primeiros 4,8s (0,2 · 1,2 · 2,4 · 3,6 · 4,4 · 4,8s) — nenhum corte entre eles |
| `atos.jpg` | os seis momentos da estrutura |
| `cortes.txt` | os 29 cortes, com tempo |
| `brilho.txt` | a curva de brilho, 4 amostras por segundo |
| `paleta.png` | as 16 cores (leia os pixels no tamanho nativo, 16×16; reescalar interpola e devolve uma cor só) |

Para baixar de novo: `scripts/wrapped/pinterest.sh "<o link acima>" <pasta>`.
