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
   O SQL começa apagando a tabela: não aplicar de novo depois que os passos semanais começarem.
2. **Depois de aplicar o SQL**, gravar a marca da última semana já contada:
   `npx wrangler kv key put --binding FLAGS seguidores-charts-semana 2026-12-16 --remote`.
   Sem a marca, o passo semanal não roda.
3. **Passo semanal.** O cron (a cada 10 minutos) procura uma semana de chart mais nova que a marca, aplica
   uma vez e avança a marca. Semana reenviada ou mais antiga que a marca não entra de novo.

Com o interruptor desligado o passo semanal também não roda. Ao religar, as semanas atrasadas entram uma a
cada 10 minutos.

## Chaves no KV (`FLAGS`)

| Chave | Valor | Para quê |
|---|---|---|
| `seguidores-charts-config` | `{"ligado":true}` | o interruptor do admin |
| `seguidores-charts-semana` | `2026-12-16` (data) | última semana de chart já contada |

## Apelidos (artista escrito de outro jeito)

Se um artista criar o perfil com grafia diferente da usada nos charts, o perfil mostra o piso de 50 mil,
porque a linha da tabela está no outro nome. Diferença só de acento ou maiúscula não conta.

Para corrigir:

1. Acrescentar em `APELIDOS` (`src/lib/social/seguidoresCharts.ts`): a chave é o nome dos charts, minúsculo e
   sem acento; o valor é o nome do perfil. Exemplo: `toonya: "Toonya Parker"`.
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
