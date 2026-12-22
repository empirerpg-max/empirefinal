# Seguidores pelos charts (Empire Social)

Desenho completo, com a fórmula: `docs/superpowers/specs/2026-12-22-seguidores-reais-design.md`.

## O que é

Cada perfil de artista (Instagram, TikTok, Twitter) ganha uma **base** de seguidores calculada pela história
dele nos charts desde maio de 2020 (participações incluídas) e pelo que ele posta nas redes do app.

```
número exibido = base (presa entre o piso e o teto) + P·posts + C·curtidas + M·comentários + R·reposts
```

- Tetos da base: Instagram 120 mi, TikTok 60 mi, Twitter 50 mi. A conta das postagens soma por cima.
- Piso: 50 mil por rede, para quem tem perfil e nenhuma base (ou base menor).
- Só cria número em rede onde o artista tem perfil.
- Perfis de mídia continuam com o número fixo deles.
- Curtidas e comentários de NPC não contam.
- MAX e Max Gorghan são artistas diferentes.

## Ligar e desligar

Em `/beta-admin`, aba dos pesos, interruptor **Seguidores pelos charts**. Começa desligado; desligado, o app
mostra exatamente o número de antes. A troca vale em até 1 minuto, sem publicar.

A mesma tela mostra a base e o fator de cada perfil. A base só soma quando o Social está lendo do D1.

## Como a base nasce e cresce

1. **Retroativo, feito uma vez.** `scripts/seguidores-retroativo.ts` usa os dados de chart já extraídos (até a
   semana de 16/12/2026) e gera o SQL da tabela `social_seguidores_base`. O passado não é relido do D1.
   O último mês vale só as semanas que já tem; as seguintes entram pelo passo semanal.
2. **Aplicar o SQL e marcar a última semana contada** (procedimento abaixo). Sem a marca, o passo semanal não
   roda.
3. **Passo semanal.** O cron (a cada 10 minutos) procura uma semana de chart mais nova que a marca, aplica
   uma vez e avança a marca. Semana reenviada ou mais antiga que a marca não entra de novo.

**Álbuns (Billboard 200, peso 0,15).** Não ficam no D1: vêm da aba "DADOS ÁLBUNS" da planilha de álbuns.
O passado foi baixado uma vez pela tarefa do GitHub `seguidores-albuns-baixar` (só manual) para
`scripts/dados/seguidores-retro/albuns.json.gz` e entra no retroativo com `--albuns`. Toda semana, ao achar a
semana nova de músicas (data D), o passo lê só o fim da aba (a partir da linha guardada no KV) e usa as
linhas do Billboard 200 com data D. Se D ainda não estiver na planilha, espera (no máximo uma leitura por
hora) e, 3 dias depois da data, aplica sem os álbuns; uma leitura com erro conta como espera.

Com o interruptor desligado o passo semanal também não roda. Ao religar, as semanas atrasadas entram uma a
cada 10 minutos.

### Gerar e aplicar o retroativo

As entradas ficam no repositório, comprimidas, em `scripts/dados/seguidores-retro/` (a CLI abre `.gz` direto).

1. Gerar, primeiro a prévia para conferir e depois o SQL:

   ```bash
   E=scripts/dados/seguidores-retro
   bun scripts/seguidores-retroativo.ts --charts $E/charts.json.gz --semanas $E/semanas.json.gz \
     --perfis $E/perfis.json.gz --social $E/social.txt.gz --albuns $E/albuns.json.gz --previa
   bun scripts/seguidores-retroativo.ts --charts $E/charts.json.gz --semanas $E/semanas.json.gz \
     --perfis $E/perfis.json.gz --social $E/social.txt.gz --albuns $E/albuns.json.gz --sql base.sql
   ```

2. Publicar o app e abrir o Social lendo do D1: a tabela `social_seguidores_base` é criada no primeiro acesso
   depois da publicação e precisa existir antes do próximo passo.
3. Aplicar:

   ```bash
   bunx wrangler d1 execute CATALOGO_DB --remote --file base.sql
   ```

4. (Opcional) Gravar a marca da última semana já contada. Se o KV estiver vazio, o passo semanal usa
   sozinho a data mais nova gravada na base (`atualizado_em`), então este passo pode ser pulado:

   ```bash
   bunx wrangler kv key put --binding FLAGS seguidores-charts-semana 2026-12-16 --remote
   ```

**Não aplicar de novo depois que os passos semanais começarem:** o SQL começa com `DELETE` e apagaria as
semanas já somadas (a marca no KV não volta sozinha).

## O que muda quando ligar

Quem lê o número de seguidores passa a ver a base somada:

- **"Siga também"**: ordena por seguidores, então a ordem das sugestões muda
  (`src/components/Social/beta/SigaTambem.tsx` e `src/routes/social.tsx`, lista `suggestions`).
- **Cabeçalho do perfil** (`src/components/Social/beta/PaginaPerfil.tsx`).
- **Texto "Atual:" em Configurar perfil** (`src/routes/social.tsx`): só exibição.
- **Curtidas de NPC** (`backend/src/services/socialNpcDb.ts` e `socialNpcJob.ts`): a meta parte dos seguidores.
  Posts dos maiores artistas podem chegar à casa de 1,5 milhão de curtidas de NPC (mais, num sorteio alto com
  impacto máximo). É um número guardado no post; comentários continuam no máximo em 100.

Nenhum ranking ou prestígio lê seguidores.

## Chaves no KV (`FLAGS`)

| Chave | Valor | Para quê |
|---|---|---|
| `seguidores-charts-config` | `{"ligado":true}` | o interruptor do admin |
| `seguidores-charts-semana` | `2026-12-16` (data) | última semana de chart já contada (vazio = data mais nova da base) |
| `seguidores-albuns-linha` | `12709` (número) | linha da aba "DADOS ÁLBUNS" onde começa a última semana lida (vazio = 12600) |
| `seguidores-albuns-tentou` | horário em ms | última vez que procurou a semana de álbuns e ela ainda não tinha chegado |

## Apelidos (artista escrito de outro jeito)

Se um artista criar o perfil com grafia diferente da usada nos charts, o perfil mostra o piso de 50 mil,
porque a linha da tabela está no outro nome. Diferença só de acento ou maiúscula não conta.

Para corrigir:

1. Acrescentar em `APELIDOS` (`src/lib/social/seguidoresCharts.ts`): a chave é o nome dos charts, minúsculo e
   sem acento; o valor é o nome do perfil. Exemplo inventado: `"jo silva": "Joana Silva"` (uma entrada que já
   existe na lista: `toonya: "Toonya Parker"`).
2. Publicar. No próximo passo semanal a base passa para o nome do perfil.
3. Se não puder esperar a próxima semana, renomear as linhas no D1, usando os dois nomes minúsculos e sem acento:
   `UPDATE social_seguidores_base SET artista_norm = 'nome do perfil' WHERE artista_norm = 'nome nos charts';`

## Stories

Stories são apagados depois de 24 horas. O passo semanal olha os posts dos 7 dias antes da data do chart, então
um artista que só postou stories pode contar como "sem post" naquela semana (fator 0,90 e perda extra pequena).

## Onde está o código

- Conta pura: `src/lib/social/seguidoresCharts.ts`
- Tabela e interruptor: `backend/src/services/socialSeguidoresBase.ts`
- Passo semanal: `backend/src/services/seguidoresChartsJob.ts`
- Leitura do perfil: `backend/src/services/socialDbService.ts`
- Tela: `src/components/Beta/BlocoPesosSeguidores.tsx`
