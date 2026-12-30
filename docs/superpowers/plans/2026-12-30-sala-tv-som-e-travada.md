# Sala da Empire TV no celular: som num toque e fim da tela cinza — Plano de implementação

> **Para trabalhadores agênticos:** SUB-SKILL OBRIGATÓRIA: usar
> superpowers:subagent-driven-development ou superpowers:executing-plans para
> implementar tarefa por tarefa. Os passos usam caixinha (`- [ ]`).

**Goal:** No celular, ativar o som da transmissão com UM toque dentro da sala, e
fazer a sala parar de ser morta pelo sistema por consumo de memória.

**Architecture:** Três frentes independentes. (1) O player do app deixa de
depender da checagem de "ao vivo" da Kick, que é bloqueada por anti-bot: o
endereço do vídeo passa a ser guardado no KV e o "está ao vivo" vem da janela
real do evento que a própria sala já conhece. (2) O que o celular segura na
memória cai: buffer e qualidade menores no telefone, vídeo solto quando a aba
fica em segundo plano, menos mensagens vivas no chat. (3) O medidor que já
existe passa a reprovar sozinho memória e FPS, que hoje ele não olha.

**Tech Stack:** TanStack Start + React 19 no Cloudflare Workers, hls.js, KV
(`__FLAGS_KV__`), Supabase (chat), bun test, Playwright (`scripts/navegador/`).

**Spec:** `docs/superpowers/specs/2026-12-30-sala-tv-som-e-travada-design.md`

## Global Constraints

- O app roda no Cloudflare Workers. Nunca supor ambiente do Telegram.
- Nenhuma cor crua: só tokens (`text-texto-sobre-midia`, `bg-veu-45` etc.), e
  tudo nasce funcionando no modo claro e no escuro. Texto sobre vídeo usa os
  tokens de sobre-mídia, iguais nos dois temas.
- Botão com texto: `min-w-0` no item, padding horizontal real, ícone
  `shrink-0`, texto `truncate`.
- Camada nova por cima da sala não entra com `useHistoryOverlay`: `tv.tsx` é
  camada antiga (troca o `history.state` inteiro) e misturar as duas quebra o
  voltar. O cartaz de som é parte do player, não é camada com histórico.
- Não aumentar o número de chamadas à API nem de leituras no D1. Nenhuma
  mudança na parte do Cloudflare que carrega o app.
- Commits pequenos a cada passo verificado.
- Testes com `mock.module` rodam por `bash scripts/rodar-testes-isolados.sh <arquivo>`.
- Metas da spec: memória do processo estabiliza abaixo de 350 MB no perfil
  celular; FPS médio 50 ou mais; um toque para o som; som não pausa ao sair da
  tela cheia.

## Review Focus

Classes de entrada que a spec implica e que nenhum teste de tarefa exercita
sozinho — cada uma ganhou um teste na tarefa dona do código:

1. **Kick responde 403 e nunca respondeu antes** (KV vazio): sem endereço
   guardado, não pode travar nem ligar o player do app no vazio — tem que cair
   para o iframe como hoje. (Tarefa 1)
2. **Endereço guardado está velho** (token expirado, canal trocou): o player
   tenta, falha, e a sala volta para a Kick sem laço infinito de recomeço.
   (Tarefa 1)
3. **Pessoa sem `localStorage`** (modo privado): lembrar o som não pode
   derrubar o player — só volta a pedir o toque. (Tarefa 3)
4. **Aba volta do segundo plano com a transmissão já encerrada**: ao recriar o
   vídeo, não pode ficar tentando um stream morto nem travar na tela preta.
   (Tarefa 6)
5. **Celular sem `visualViewport`/`deviceMemory`** (navegador antigo): a
   decisão "é celular" não pode quebrar a sala no desktop nem no celular.
   (Tarefa 5)

---

## Tarefa 1: Endereço do vídeo sobrevive ao bloqueio da Kick

**Files:**
- Modify: `backend/src/services/kickStatus.ts`
- Modify: `backend/src/controllers/tvController.ts` (a montagem do mapa `kick`)
- Test: `scripts/tv-kick-playback-kv.test.ts`

**Interfaces:**
- Consome: `__FLAGS_KV__` (`FlagsKvLike`, já usado em `tvController.ts`).
- Produz:
  - `statusKick(channel: string, kv?: FlagsKvLike): Promise<KickStatus>` — a
    assinatura ganha o KV opcional; sem KV, comportamento de hoje.
  - `KickStatus` ganha `playbackUrlDeCache?: boolean` (true quando o endereço
    veio do KV porque a Kick não respondeu).
  - Chave no KV: `tv_kick_playback:<canal>`, valor = o `playback_url`.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// scripts/tv-kick-playback-kv.test.ts
test("Kick bloqueada (403): devolve o endereço guardado no KV", async () => {
  const kv = kvFake({ "tv_kick_playback:empiretv": "https://ex/live.m3u8" });
  globalThis.fetch = (async () => new Response("blocked", { status: 403 })) as typeof fetch;
  const st = await statusKick("empiretv", kv);
  expect(st.live).toBe(false);
  expect(st.playbackUrl).toBe("https://ex/live.m3u8");
  expect(st.playbackUrlDeCache).toBe(true);
});

test("Kick responde: guarda o endereço no KV", async () => {
  const kv = kvFake({});
  globalThis.fetch = (async () =>
    Response.json({ livestream: { viewer_count: 7 }, playback_url: "https://ex/novo.m3u8" })) as typeof fetch;
  const st = await statusKick("empiretv", kv);
  expect(st.playbackUrl).toBe("https://ex/novo.m3u8");
  expect(st.playbackUrlDeCache).toBeUndefined();
  expect(await kv.get("tv_kick_playback:empiretv")).toBe("https://ex/novo.m3u8");
});

test("Kick bloqueada e KV vazio: segue sem endereço (cai para o iframe)", async () => {
  const kv = kvFake({});
  globalThis.fetch = (async () => new Response("blocked", { status: 403 })) as typeof fetch;
  const st = await statusKick("empiretv", kv);
  expect(st.playbackUrl).toBeUndefined();
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/tv-kick-playback-kv.test.ts`
Esperado: FALHA — `statusKick` não aceita segundo argumento.

- [ ] **Passo 3: implementar**

Em `kickStatus.ts`: ao receber resposta boa com `playback_url`, gravar no KV
(sem `expirationTtl`: o endereço é fixo por canal) e seguir como hoje; em
`!res.ok` ou no `catch`, ler a chave e devolver `{ live: false, channel,
playbackUrl, playbackUrlDeCache: true }` quando houver. Falha de KV nunca
derruba a checagem (`try/catch` em volta de cada acesso).
Em `tvController.ts`, passar o `flags` já lido para cada `statusKick(c, flags)`.

- [ ] **Passo 4: rodar e ver passar**

Run: `bash scripts/rodar-testes-isolados.sh scripts/tv-kick-playback-kv.test.ts`
Esperado: PASSA (3 testes)

- [ ] **Passo 5: commit**

```bash
git add scripts/tv-kick-playback-kv.test.ts backend/src/services/kickStatus.ts backend/src/controllers/tvController.ts
git commit -m "Guarda o endereço do vídeo da Kick no KV (a API dela bloqueia o servidor)"
```

---

## Tarefa 2: "Ao vivo" para o player vem da janela real, não da Kick

**Files:**
- Modify: `src/lib/tv/salaFixa.ts`
- Test: `src/lib/tv/salaFixa.test.ts` (arquivo já existe)

**Interfaces:**
- Consome: `KickStatus.playbackUrl` da Tarefa 1; `SalaAtual.aoVivo`, que já vem
  de `escolherSalaAtual` (janela real do evento, consertada em 29/12).
- Produz:
  - `enderecosKick(kick): Record<string, string>` — slug → `playbackUrl`, de
    TODO canal que tenha endereço, ao vivo ou não.
  - `mesclarKick(programas, canais, enderecos?)` — ganha o terceiro parâmetro;
    `canais` continua mandando em `ao_vivo`/`espectadores`, `enderecos` só
    preenche `kick_hls`.

- [ ] **Passo 1: escrever o teste que falha**

```ts
test("endereço guardado entra em kick_hls sem marcar ao vivo", () => {
  const kick = { empiretv: { live: false, playbackUrl: "https://ex/live.m3u8" } };
  const [p] = mesclarKick(
    [{ ...programa, stream_url: "https://kick.com/empiretv", ao_vivo: false }],
    canaisKickAoVivo(kick),
    enderecosKick(kick),
  );
  expect(p.kick_hls).toBe("https://ex/live.m3u8");
  expect(p.ao_vivo).toBe(false);
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `bun test src/lib/tv/salaFixa.test.ts`
Esperado: FALHA — `enderecosKick` não existe.

- [ ] **Passo 3: implementar `enderecosKick` e o terceiro parâmetro de `mesclarKick`**

`mesclarKick` aplica `kick_hls` quando o slug tem endereço, mesmo sem `live`;
o bloco que força `ao_vivo: true` continua dependendo só de `canais`.

- [ ] **Passo 4: rodar e ver passar**

Run: `bun test src/lib/tv/salaFixa.test.ts`
Esperado: PASSA (todos, inclusive os antigos)

- [ ] **Passo 5: ligar nas duas telas**

Passar `enderecosKick(kick)` nas chamadas de `mesclarKick` em `src/routes/tv.tsx`
e onde mais o grep achar.
Run: `npx tsc --noEmit -p tsconfig.json`
Esperado: só o erro pré-existente `adminAlbunsD1Controller.ts(175,30)`

- [ ] **Passo 6: commit**

```bash
git add src/lib/tv/salaFixa.ts src/lib/tv/salaFixa.test.ts src/routes/tv.tsx
git commit -m "Player do app liga pela janela real do evento, não pela checagem bloqueada da Kick"
```

---

## Tarefa 3: Lembrar o som no aparelho, não na sessão

**Files:**
- Modify: `src/lib/tvEmbed.ts`
- Test: `scripts/tv-som-lembrado.test.ts`

**Interfaces:**
- Produz: `marcarSomLiberado(): void` e `jaLiberouSom(): boolean`, com
  `localStorage` (chave `empire_tv_som_liberado`) e queda para o
  `sessionStorage` de hoje quando `localStorage` não existe.
  `markUnmutedThisSession`/`hasUnmutedThisSession` passam a chamar essas duas
  (os chamadores de hoje seguem funcionando).

- [ ] **Passo 1: escrever o teste que falha**

```ts
test("lembra entre sessões", () => { marcarSomLiberado(); expect(jaLiberouSom()).toBe(true); });
test("sem localStorage não quebra", () => {
  comLocalStorageQuebrado(() => {
    expect(() => marcarSomLiberado()).not.toThrow();
    expect(jaLiberouSom()).toBe(false);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `bun test scripts/tv-som-lembrado.test.ts` — FALHA (não existe)

- [ ] **Passo 3: implementar as duas funções em `src/lib/tvEmbed.ts`**

- [ ] **Passo 4: rodar e ver passar** — `bun test scripts/tv-som-lembrado.test.ts`

- [ ] **Passo 5: commit**

```bash
git add src/lib/tvEmbed.ts scripts/tv-som-lembrado.test.ts
git commit -m "Som liberado passa a ser lembrado no aparelho, não só na sessão"
```

---

## Tarefa 4: Um toque para o som, e sair da tela cheia não pausa

**Files:**
- Modify: `src/components/EmpireTV/PlayerAppHls.tsx`
- Test: `scripts/navegador/tv-som-um-toque.mjs` (roteiro novo, Playwright)

**Interfaces:**
- Consome: `jaLiberouSom`/`marcarSomLiberado` (Tarefa 3).
- Produz: nenhuma assinatura nova para outras tarefas.

- [ ] **Passo 1: escrever o roteiro que falha**

`scripts/navegador/tv-som-um-toque.mjs`, no mesmo molde de
`tv-estresse.mjs` (HLS local do ffmpeg, sala aberta, perfil celular).
Reprova se qualquer uma falhar:
1. com a sala aberta e som nunca liberado, existe um alvo clicável com o texto
   "Assistir com som" **sobre o vídeo** (não só o ícone do canto);
2. UM clique nele deixa `video.muted === false` e `video.paused === false`;
3. depois de `requestFullscreen()` seguido de `exitFullscreen()`, segue
   `video.paused === false`;
4. recarregando a página com o som já liberado, o cartaz não aparece e o vídeo
   começa com `muted === false` (ou, se o navegador barrar, o cartaz volta —
   nunca um estado mudo sem cartaz);
5. com um endereço que responde 404 (endereço guardado velho — caso 2 do Review
   Focus), `onFalha` é chamado uma vez em até 25 s e o player **não** fica
   recomeçando em laço.

- [ ] **Passo 2: rodar e ver falhar**

Run: `node scripts/navegador/tv-som-um-toque.mjs`
Esperado: FALHA nos itens 1, 3 e 4.

- [ ] **Passo 3: implementar no `PlayerAppHls`**

- `tocar()` usa `jaLiberouSom()` no lugar de `hasUnmutedThisSession()`.
- Estado novo `precisaDeToque` (true quando o vídeo está tocando mudo e
  `jaLiberouSom()` é false). Enquanto true, um botão que cobre o vídeo
  (`absolute inset-0`, conteúdo centralizado, fundo `bg-veu-45`), com ícone
  `shrink-0` + texto "Assistir com som" (`truncate`, `min-w-0`, padding real),
  tokens de sobre-mídia. O clique chama o mesmo `alternarSom` de hoje.
- `alternarSom` chama `marcarSomLiberado()` no lugar de
  `markUnmutedThisSession()`.
- Ouvintes `fullscreenchange` (no documento) e `webkitendfullscreen` (no
  `<video>`): ao sair da tela cheia, se `v.paused`, `void v.play()`.
- O botão pequeno do canto continua como está (quem já liberou usa ele para
  tirar o som).
- Cair para a Kick vira escolha avisada (item 6 da spec): o `toast` que
  `tv.tsx` já mostra no `onFalha` passa a dizer que no player da Kick o som é
  manual ("No player da Kick o som é manual: toque no alto-falante dentro do
  vídeo"). Texto só no `toast` existente, sem peça nova.

- [ ] **Passo 4: rodar e ver passar**

Run: `node scripts/navegador/tv-som-um-toque.mjs` → OK nos 4 itens
Run: `bash scripts/conferir-tv.sh`

- [ ] **Passo 5: commit**

```bash
git add src/components/EmpireTV/PlayerAppHls.tsx scripts/navegador/tv-som-um-toque.mjs
git commit -m "Som da transmissão com um toque, e sair da tela cheia não pausa mais"
```

---

## Tarefa 5: Saber que é celular, num lugar só

**Files:**
- Create: `src/lib/tvAparelho.ts`
- Test: `scripts/tv-aparelho.test.ts`

**Interfaces:**
- Produz: `ehCelular(): boolean` — true quando a tela é estreita (largura CSS
  ≤ 820) **ou** o ponteiro é grosseiro (`matchMedia("(pointer: coarse)")`).
  Sem `matchMedia` nem `window`, devolve false (desktop é o padrão seguro).

- [ ] **Passo 1: teste que falha**

```ts
test("tela estreita é celular", () => expect(comTela(390, { pointer: "coarse" }, ehCelular)).toBe(true));
test("desktop não é celular", () => expect(comTela(1440, { pointer: "fine" }, ehCelular)).toBe(false));
test("sem matchMedia não quebra", () => expect(semMatchMedia(ehCelular)).toBe(false));
```

- [ ] **Passo 2: rodar e ver falhar** — `bun test scripts/tv-aparelho.test.ts`
- [ ] **Passo 3: implementar `ehCelular` em `src/lib/tvAparelho.ts`**
- [ ] **Passo 4: rodar e ver passar**
- [ ] **Passo 5: commit**

```bash
git add src/lib/tvAparelho.ts scripts/tv-aparelho.test.ts
git commit -m "Uma função só decide se a sala está num celular"
```

---

## Tarefa 6: Baixar o teto de memória do vídeo

**Files:**
- Modify: `src/components/EmpireTV/PlayerAppHls.tsx`
- Test: medição (passo 4), sem teste unitário — o que importa é o número

**Interfaces:**
- Consome: `ehCelular()` (Tarefa 5).

- [ ] **Passo 1: medir o antes e guardar**

Run: `bun run build` e, com o worker local no ar,
`CONFIGS=celular MINUTOS=12 AMOSTRA_S=60 SONDA_S=0 PREFIXO=antes-memoria node scripts/navegador/tv-estresse.mjs`
Anotar `pss_total_max_mb` e `fps_med` (referência de hoje: 507 MB / 29,8 FPS).

- [ ] **Passo 2: implementar no `PlayerAppHls`**

- Config do `new Hls(...)` no celular: `maxBufferLength: 10`,
  `backBufferLength: 0`, `maxBufferSize: 12 * 1000 * 1000`; no computador,
  os valores de hoje. `capLevelToPlayerSize` continua ligado nos dois.
- Teto de resolução no celular: no `MANIFEST_PARSED`, `hls.autoLevelCapping`
  recebe o índice do maior nível com `height <= 720` (se não houver nenhum,
  fica -1, ou seja, sem teto). É o que corta a maior fatia dos ~330 MB, já que
  na sala em tela cheia o `capLevelToPlayerSize` sozinho libera a tela inteira.
- Soltar o vídeo em segundo plano: ouvinte de `visibilitychange`; escondido por
  mais de 120 s → `hls.destroy()`, `v.removeAttribute("src")`, `v.load()`;
  ao voltar à vista, `carregar(srcRef.current)` de novo (reusa o caminho que já
  existe, inclusive o `falhar` quando o stream morreu — caso 4 do Review Focus).

- [ ] **Passo 3: medir o depois**

Run: o mesmo comando do passo 1 com `PREFIXO=depois-memoria`
Esperado: `pss_total_max_mb` estabiliza abaixo de 350 MB.

- [ ] **Passo 4: conferir que não quebrou o player**

Run: `node scripts/navegador/tv-som-um-toque.mjs` e `bash scripts/conferir-tv.sh`

- [ ] **Passo 5: commit**

```bash
git add src/components/EmpireTV/PlayerAppHls.tsx
git commit -m "Vídeo da sala segura menos memória no celular e solta em segundo plano"
```

---

## Tarefa 7: Menos mensagens vivas no celular

**Files:**
- Modify: `src/components/EmpireTV/beta/useChatSala.ts`
- Test: `scripts/tv-chat-teto-mensagens.test.ts`

**Interfaces:**
- Consome: `ehCelular()` (Tarefa 5).
- Produz: `tetoDeMensagensVivas(celular: boolean): number` — 60 no celular, 150
  fora dele; exportada para o teste e usada no lugar da constante de hoje.

- [ ] **Passo 1: teste que falha**

```ts
test("celular segura menos mensagens", () => {
  expect(tetoDeMensagensVivas(true)).toBe(60);
  expect(tetoDeMensagensVivas(false)).toBe(150);
});
```

- [ ] **Passo 2: rodar e ver falhar** — `bun test scripts/tv-chat-teto-mensagens.test.ts`

- [ ] **Passo 3: implementar**

`MAX_MENSAGENS_VIVAS` vira `tetoDeMensagensVivas(ehCelular())`, calculado uma
vez no `useChatSala`. O "ver anteriores" continua como está: podar não pode
apagar o que a pessoa está lendo (a poda já só roda com a lista no fim).

- [ ] **Passo 4: rodar e ver passar**, e medir o FPS

Run: `bun test scripts/tv-chat-teto-mensagens.test.ts`
Run: a medição da Tarefa 6, passo 3 → `fps_med` 50 ou mais

- [ ] **Passo 5: commit**

```bash
git add src/components/EmpireTV/beta/useChatSala.ts scripts/tv-chat-teto-mensagens.test.ts
git commit -m "Chat da sala segura 60 mensagens vivas no celular (FPS de volta)"
```

---

## Tarefa 8: A catraca que teria pego isto

**Files:**
- Modify: `scripts/navegador/tv-estresse.mjs`
- Test: o próprio `--checar` (passos 2 e 4)

**Interfaces:**
- Consome: os campos que o resumo já grava (`pss_renderer_max_mb`,
  `pss_total_max_mb`, `fps_med`) e as amostras por tempo do CSV.
- Produz: três limites novos, com valor padrão e variável de ambiente:
  `LIMITE_PSS_RENDER_MB` (300), `FPS_MINIMO` (50), `CRESCIMENTO_FIM_MB_MIN` (5).

- [ ] **Passo 1: implementar os três veredictos no bloco `if (CHECAR)`**

Para cada resumo do perfil celular, reprova (e imprime `FALHA`, no mesmo
formato das linhas de hoje) quando: `pss_renderer_max_mb` passa de
`LIMITE_PSS_RENDER_MB`; `fps_med` fica abaixo de `FPS_MINIMO`; ou a memória
ainda cresce mais de `CRESCIMENTO_FIM_MB_MIN` MB por minuto no último terço da
corrida (sem plateau). O terceiro só vale com `MINUTOS >= 6` — abaixo disso
imprime `PULA` em vez de reprovar, porque não dá tempo de estabilizar.

- [ ] **Passo 2: ver a catraca reprovar o código de ANTES**

Run: `git stash && MINUTOS=8 CONFIGS=celular node scripts/navegador/tv-estresse.mjs --checar; git stash pop`
Esperado: FALHA na memória e no FPS (é o estado que gerou o bug)

- [ ] **Passo 3: ver a catraca aprovar o código de DEPOIS**

Run: `MINUTOS=8 CONFIGS=celular node scripts/navegador/tv-estresse.mjs --checar`
Esperado: OK nos três, saída 0

- [ ] **Passo 4: registrar nas instruções**

Acrescentar a linha do `--checar` com memória/FPS em
`docs/empire-tv-sala-manual.md` (seção 5, como testar) e o aprendizado em
`docs/superpowers/proximos-passos.md` ("Aprendizados de processo"): medir antes
de culpar, e o controle que separa as causas (desligar o chat inteiro).

- [ ] **Passo 5: commit**

```bash
git add scripts/navegador/tv-estresse.mjs docs/empire-tv-sala-manual.md docs/superpowers/proximos-passos.md
git commit -m "Medidor da sala passa a reprovar memória e FPS, não só render"
```

---

## Ordem e dependências

- Tarefa 5 (`ehCelular`) antes das 6 e 7.
- Tarefa 3 antes da 4.
- Tarefa 1 antes da 2.
- Tarefa 8 por último (mede o resultado das outras).
- As frentes 1-2, 3-4 e 5-7 não se cruzam: dá para tocar em paralelo.
