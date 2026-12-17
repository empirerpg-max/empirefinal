# Fase 8, entrega 2 — "Novo vídeo" no Beta (desenho)

**Escrito em 16/12**, depois de a entrega 1 ("Nova música") ir ao main em `328ab410`.
Mesma Gestão, aba seguinte. **Ainda não aprovado pelo dono** — a seção 6 tem a pergunta.

---

## 1. O que o jogador vê hoje

`/empire-play/gestao?tab=video`, pelo botão **Criar › Novo vídeo**. É a aba de vídeo de
`src/components/EmpirePlay/Gestao.tsx`: **linhas 2381 a 2749, 369 linhas de interface, 15
cores cruas** (`text-white`, `bg-neutral-*` e companhia) — os mesmos problemas de modo claro
que a aba de música tinha.

Campos, na ordem:

| # | Campo | Detalhe |
|---|---|---|
| 1 | Material antigo → **Data real de lançamento** | só aparece com o material antigo marcado; obrigatória nesse caso |
| 2 | **Artista Responsável** | dos artistas vinculados, ou texto livre sem vínculo |
| 3 | **Título do Vídeo** | com a mesma ajuda "Certo / Errado" da música |
| 4 | **Categoria / Tipo de Vídeo** | 13 opções, "Music Video" a primeira, **padrão "Video"** |
| 5 | **Lançar em um programa dessa semana?** | interruptor; marcado, pede a **Data do programa**. Só aparece em **3 das 13 categorias**: Music Video, Comercial, Performance |
| 6 | **Músicas Vinculadas** | busca no catálogo, **até 3** (1 se for Music Video), cada uma com "Remover" |
| 7 | **Participantes** | mesmo campo da música (até 5) |
| 8 | **Descrição do Vídeo (Opcional)** | área de texto |
| 9 | **Capa do Vídeo / Thumbnail** | com **recorte 16:9** (`useImageCrop`), ao contrário da capa de música |
| 10 | **Arquivo ou Link do Vídeo** | link colado OU upload **direto no Drive** (`uploadVideoDireto`) |

### Regras que não podem mudar

- **Music Video só aceita UMA música vinculada**; as outras aceitam **até 3** (o botão de
  acrescentar some ao chegar no limite).
- **Sem o interruptor do programa, pelo menos uma música é obrigatória.** Com ele marcado, a
  música vira opcional: o Admin da Empire TV preenche antes de publicar de verdade — e, como as
  duas travas moram dentro do mesmo `if (!lancarNoProgramaEmpireTv)`, **com o interruptor
  marcado nem a trava de "Music Video só uma" vale**. Fiel ao que existe: a tela nova faz igual.
- **Dois endpoints:** `/api/gestao/video-empire-tv-pendente` com o interruptor marcado,
  `/api/gestao/video` sem ele.
- **O duplo aviso tem AVISO**, e são dois casos: com o interruptor, "esse vídeo NÃO será
  publicado agora"; sem ele e com categoria diferente de Music Video, "essa categoria NÃO conta
  pontos no chart do YouTube".
- **Se a publicação falhar depois de o vídeo subir, o arquivo é descartado**
  (`descartarVideoEnviado`). Sem isso, fica lixo no Drive a cada tentativa.
- O sucesso pode trazer um `warning` do servidor, que aparece junto da mensagem.

---

## 2. O que muda no Beta

O mesmo padrão da entrega 1, sem novidade de arquitetura:

- arquivo novo `src/components/Gestao/beta/TelaNovoVideo.tsx` + `useNovoVideo.ts`;
- as regras puras em `src/lib/gestao/novoVideo.ts`, com teste que confere que **não divergem**
  da tela de hoje (constantes lidas do próprio `Gestao.tsx`);
- o desvio é **uma linha a mais** no `if` que já existe em
  `src/routes/empire-play.gestao.index.tsx` — a exceção na catraca `original-intocado` já está
  escrita e cobre a rota;
- `Gestao.tsx` **não é editado**. A versão anterior continua vendo a tela de hoje.

Reaproveita o que a entrega 1 deixou pronto: `Secao`/`Grupo`/`LinhaCampo`/`CAMPO_EDITOR`,
`Folha` com `movimento="beta"`, `FaixaEnvio`, `ArtistaParticipanteInput`, a busca de música em
folha, e o duplo aviso. **A barra de envio do vídeo** usa `uploadVideoDireto`, que já informa
porcentagem; é ligar na `FaixaEnvio`.

O que é NOVO nesta entrega, e por isso merece cuidado:

1. **Escolha de ATÉ 3 músicas** (a de música escolhia uma só). Na folha de busca, tocar numa
   música acrescenta à lista em vez de fechar; a lista aparece na tela com um botão de tirar por
   item. Com "Music Video", o limite é 1 e a folha diz isso.
2. **Recorte 16:9 da capa**, pelo `useImageCrop` de hoje, importado sem alteração.
3. **O interruptor do programa**, que troca endpoint e afrouxa a validação.

---

## 3. Fica de fora

- Álbum (`?tab=album` e os `?acao=substituir`/`retroativo`) — é a entrega seguinte, e é a maior.
- Qualquer `?acao=`: os modais dos atalhos do Criar continuam na tela de hoje.
- O painel de entrada da Gestão (sem `tab`).

---

## 4. Como se prova

Mesma régua da entrega 1, sem invenção:

- roteiro `scripts/navegador/gestao-novo-video.mjs`, nos dois temas: a tela nova só aparece no
  Beta em `?tab=video`; nunca na versão anterior; nunca nas outras abas nem com `?acao=`;
- **o corpo do POST conferido campo a campo** contra o que a tela de hoje manda, nos DOIS
  endpoints;
- Music Video com duas músicas **barra**; sem o interruptor e sem música **barra**; com o
  interruptor, publica sem música (e, igual a hoje, nem a trava do Music Video vale);
- o interruptor **não aparece** nas 10 categorias que não são Music Video, Comercial ou
  Performance;
- upload que falha **não publica**, e o vídeo já enviado **é descartado**;
- dois toques em Publicar mandam **um POST só**;
- `anterior-igual` nas rotas da Gestão (provar que a versão anterior não mudou);
- cenas novas em `cenas-beta.mjs` — a tela **e cada folha**, que foi a lição da entrega 1;
- as quatro auditorias de contraste e as catracas.

---

## 5. Tamanho estimado

Parecido com a entrega 1, talvez um pouco maior por causa das várias músicas e do recorte:
9 tarefas, 4 arquivos novos, 1 linha mudada em arquivo do app original.

---

## 6. A decisão do dono (16/12)

Perguntei se o interruptor "Lançar em um programa dessa semana?" entrava agora ou ficava para
uma entrega seguinte. Resposta do dono: **"entra agora"** — opção A.

A tela nova de vídeo cobre, portanto, os **dois** caminhos: publicar direto e mandar para a
fila do Admin da Empire TV. Os dois endpoints, os dois textos do duplo aviso e a música
vinculada virando opcional entram nesta entrega e precisam ser provados nela.

---

## 7. Um achado do levantamento (fora do escopo, para o dono decidir)

Ao ler o `publicarVideo` de hoje inteiro, achei uma diferença entre as duas telas que **não é
desta entrega** e que eu **não vou mexer** sem o seu OK:

**O título do vídeo não é limpo; o da música é.** A tela mostra a mesma ajuda nas duas
("Certo: `Nome da música`. Errado: `Artista - Nome da música`"), mas só a música passa por
`stripArtistPrefix` antes de ir ao servidor (`Gestao.tsx:1095`). No vídeo, o que o jogador
digitar vai cru: se ele escrever "Fulano - Clipe X", é isso que fica gravado.

Fiel ao que existe, a tela nova faz **igual à de hoje**: manda o título cru. Fica registrado
como pendência; se você quiser que o vídeo limpe o prefixo igual à música, é uma linha, mas é
mudança de comportamento do produto e precisa do seu OK.
