# Revisão semanal dos NPCs — semanas de 21/12 e 28/12/2026

Fonte: os dois relatórios da aba Histórico de `/admin/npcs`.
- Semana de 21/12: 997 comentários em 24 posts.
- Semana de 28/12: 119 comentários em 7 posts.

## 1. O que funcionou (manter)

- **Respostas ao artista.** A thread do SA5M (o artista respondendo e o NPC treplicando) é o melhor
  momento das duas semanas. Exemplos: "não eu só achei que combinou com o touro da capa, mas já vi que
  peguei pilha errada 😂" e "Sorte que o estetoscópio não captou meu surto aqui no plantão".
- **Sotaque e profissão dando cor.**
  - Exemplos: Dona Cotinha ("vó Cotinha"), a cuidadora da Antônia Gracielle e o Moacir freteiro
    ("att moacir").
  - Funcionam porque aparecem pouco e combinam com o post.
- **Post de notícia (Clara Kant, TMZ do Ronivaldo).** As reações têm a ver com o que aconteceu ("que
  novela mexicana mais barata", "o parentesco, o shopping, o nome da prisão...").
- **Memórias concretas.** Exemplo: Max Gorghan → "Álbum ao vivo anunciado para 6 de janeiro". É disso
  que a lembrança precisa.

## 2. O que soa robô ou errado (com exemplos reais)

Números aproximados (contagem por palavras-chave, semana de 21/12).

| Padrão | Quantos | Exemplos |
|---|---|---|
| **Reagir a som num post sem música** | ~37 | "precisei me sentar, vou processar meus ouvidos" (post de férias)<br>"a voz tá dobrada no refrão"<br>"O timbre lembra madeira encerada"<br>"o clipe gastaram 3 real o figurante salvou" (foto)<br>"essa ponte ficou parecendo tocada por IA" (foto de casamento) |
| **Legenda tratada como letra** | — | "poucas vezes vi um verso tão certeiro como 'ainda não parei'" |
| **Detalhe da imagem inventado** | — | "📐 um lado da foto tá mais arrumado" (×4, em posts diferentes)<br>"olha esse reflexo na janela" (×3)<br>"quem e aquele no reflexo do oculos" |
| **Fã detonando** | ~29 de 534 | "bora lá, isso tá cru, refaz esse final pfv"<br>"trabalho feito nas coxas"<br>"ficou paresendo propaganda de mercado" |
| **Hater elogiando** | ~7 de 189 | "maravilhosos demais socorro"<br>"lenda demais" (TED)<br>"descanso merecido pra voltar com tudo" (H1, post de prêmio) |
| **Bordão colado em qualquer post** | — | "o climão, alguém segura, tô só de plateia" (×4, até em post de férias)<br>"manda logo mo paz"<br>"🧿✨ manifestei e veio" |
| **Sarcasmo genérico de hater** | — | "nossa que choque", "nossa que surpresa enorme", "nossa que profundo". Serve para qualquer post, então não diz nada. |
| **O mesmo assunto em tudo** | ~119 de 997 | Descanso, 2027 e demora aparecem até onde o post não fala disso. Exemplos: "descanso merecido" no post dos 3 prêmios do Marco e "férias boas" no Natal da Eduarda. |
| **Coisa que o post não mostra** | — | "que delicinha 🐶" e "família unida" (post de Marco sozinho)<br>"saudades de 2020"<br>"4shared"<br>"2025 de descanso" |
| **Stream sem lançamento** | — | "BORA STREAMAR - meta de hoje: 2M" (foto de casamento, foto de férias) |
| **Fato inventado** | — | "synth escondido aos 2 min"<br>"não fecha com o timing dos contratos"<br>"REPAREM no minuto 2"<br>"PARABENS DEZ ANOS" (o post diz nove) |
| **Chamar alguém pelo nome** | — | "corre aqui, Jô" (×3) |
| **Nostalgia automática** | — | "tempos q não voltam", "no meu tempo de rapaz", "tempos bons". O NPC "de antigamente" fala isso em todo post. |

Detalhe que pesa: o admin ocultou 92 comentários na semana de 21/12 e quase todos caem nas linhas
acima. Isso confirma o critério.

## 3. Lições novas para `npc_licao`

Cada lição tem `ruim` (o exemplo) e `motivo` (a regra). São curtas de propósito: entram no prompt de
todo post.

```sql
INSERT INTO npc_licao (id, ruim, motivo, criado_em_ms) VALUES
('2026-12-31-som-sem-musica', 'precisei me sentar, vou processar meus ouvidos', 'post sem música não tem som: nada de ouvido, refrão, timbre, synth, ponte ou minuto 2', 1767139200000),
('2026-12-31-legenda-nao-e-verso', 'que verso certeiro "ainda não parei"', 'legenda não é letra: não chame frase da legenda de verso', 1767139201000),
('2026-12-31-imagem-inventada', 'um lado da foto tá mais arrumado', 'não invente detalhe da foto (reflexo, figurante, lado); sem certeza, fale da legenda', 1767139202000),
('2026-12-31-fa-nao-detona', 'bora lá, isso tá cru, refaz esse final', 'fã cobra ("solta logo") mas não chama de fraco, cru ou feito nas coxas', 1767139203000),
('2026-12-31-hater-nao-elogia', 'maravilhosos demais socorro', 'hater não elogia, a não ser com ironia clara', 1767139204000),
('2026-12-31-sarcasmo-generico', 'nossa que surpresa enorme', 'sarcasmo que serve pra qualquer post não diz nada: critique algo DESTE post', 1767139205000),
('2026-12-31-bordao-fora', 'o climão, alguém segura (em post de férias)', 'bordão só quando combina com o post; nunca o mesmo texto em posts diferentes', 1767139206000),
('2026-12-31-assunto-repetido', 'descanso merecido (em post de prêmio)', 'não puxe férias, 2027 ou demora se o post não falou disso', 1767139207000),
('2026-12-31-nao-mostrado', 'que delicinha 🐶 / família unida', 'não cite bicho, família, roupa ou lugar que o post não mostra nem cita', 1767139208000),
('2026-12-31-fato-inventado', 'não fecha com o timing dos contratos', 'não invente fato, número, data ou posição de chart fora do post e dos fatos dados', 1767139209000),
('2026-12-31-stream-sem-lancamento', 'BORA STREAMAR - meta de hoje: 2M', 'meta de stream só quando o post é de música lançada', 1767139210000),
('2026-12-31-nome-de-alguem', 'corre aqui, Jô', 'não chame pessoa pelo nome: o comentário é pro artista ou pro público', 1767139211000);
```

**O problema do LIMIT 15.** O prompt só leva as 15 lições mais novas (`socialNpcJob.ts`, consulta de
`npc_licao`). Com estas 12, sobram 3 vagas. Na próxima semana, lições antigas de formato saem do
prompt, por exemplo a `2026-12-23-l-no-fim`, que impede o "|L:" de vazar.

Proposta, em ordem de preferência:
1. **Uma coluna `fixa`.** As lições de formato (como a do `L:`) ficam sempre no prompt, e as da
   semana entram depois, até 15.
2. Alternativa: subir o limite para 25. São cerca de 600 tokens a mais por chamada, e a leitura no
   D1 é a mesma: uma consulta pequena por post.

## 4. Quantidade de comentários por post

### O que os dados mostram (consulta de 31/12, cerca de 2.000 linhas lidas)

| Post | Seguidores (base) | Comentários |
|---|---:|---:|
| Ashley Spring, 29/12 | 152 mil | 50 |
| Perpétua Puerto, 22/12 | 132 mil | 30 |
| Lisa O'Keeffe, 22/12 | 727 mil | 32 |
| Max Gorghan, 30/12 | 13 mi | 23 |
| Clara Kant, 30/12 | 30 mi | 5 |
| Samantha Cooper, 30/12 | 44 mi | **2** |
| Rayna, 30/12 | 74 mi | 15 |
| TED, 30/12 | 95 mi | **9** |
| Marco, 22/12 (Instagram) | 92 mi | 74 |

O porte não aparece no resultado. Ashley, com 152 mil seguidores, recebeu mais comentários que TED,
com 95 milhões.

### Por quê (duas causas no código)

1. **A fórmula satura cedo.**
   - `metaEngajamento` (`src/lib/social/npc/engajamento.ts`) faz curtidas = seguidores × taxa, e
     depois divide as curtidas por 8 a 25.
   - O resultado tem teto de 100. Qualquer artista acima de uns 100 mil seguidores bate nesse teto.
   - Então a meta é sempre "100" e quem decide o número de verdade é quantas linhas a IA devolve.
2. **Pedido grande demais numa chamada só.**
   - Para todo artista grande pede-se 100 comentários de uma vez (`tetoPedido`, até 8.000 tokens).
   - Desde 23/12 quase todo post termina com a fila em `tentativas = 2`: a resposta veio quebrada ou
     curta, e o complemento ficou com o que sobrou.
   - É aí que nascem os 2, 5 e 9 comentários. A data bate com a entrada da imagem no prompt (#994),
     mas sem log de erro na fila não dá para cravar isso.

### Proposta

1. **Uma curva de comentários por porte**, editável no admin como a de curtidas, em escala log. Os
   pontos são uma sugestão, para ajustar:

   | Seguidores | 10 mil | 100 mil | 1 mi | 10 mi | 50 mi | 100 mi |
   |---|---:|---:|---:|---:|---:|---:|
   | Comentários (alvo) | 8 | 15 | 25 | 45 | 70 | 90 |

   - O alvo varia ±25% pelo impacto do post (a nota da IA) e por sorte. Assim dois posts do mesmo
     artista não saem iguais.
   - Exemplos de alvo: Ashley ~16, Lisa ~23, Max ~47, Samantha ~67, TED ~90.
2. **Pedir em lotes de até 25 por chamada**, em vez de 100 de uma vez.
   - Lote pequeno quebra menos.
   - Cada lote conta no orçamento diário (`chamadasDiaMax`, hoje 200). Com ~7 posts por dia e até 4
     lotes cada, ficam bem dentro.
3. **Completar até o alvo.** Se um post ficou abaixo de 60% do alvo, a próxima rodada pede só o que
   falta, a quem ainda não comentou. Esse mecanismo de complemento já existe; hoje ele desiste na 3ª
   tentativa.
4. **Guardar o motivo da falha** (sem texto do erro, que pode citar a chave), para a próxima revisão
   saber se foi o Gemini, a imagem ou o formato da resposta.

Custo de D1: nenhuma consulta nova em caminho de usuário. O cron lê o perfil, que já lê hoje, e grava
os lotes em batch.

## 5. Rotina semanal

Toda segunda-feira:
1. Baixar o relatório na aba Histórico.
2. Revisar aqui: o que soa real, o que soa robô, o que repetiu, o que não combina.
3. Gravar as lições novas em `npc_licao`.
4. Atualizar este arquivo com a semana.
