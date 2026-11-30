# Fundações do Beta (fase 0) — manual

Peças compartilhadas que toda tela nova do Beta usa. Nada visível mudou para o
jogador nesta fase; a única tela nova é a vitrine **`/beta-pecas`** (só admin,
sem link em menu nenhum), que mostra as peças para conferir no navegador.

Spec: `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`
(5.9 a 5.11, 6.1 a 6.3, 6.20). Plano: `docs/superpowers/plans/2026-11-27-fundacoes-beta.md`.

| Peça | Arquivo | Lógica pura (testada) | Para que serve |
|---|---|---|---|
| `ScrollRow` | `src/components/ScrollRow.tsx` | `src/lib/scrollRow.ts` | toda fileira de abas/filtros/pílulas |
| `useHistoryOverlay` | `src/hooks/useHistoryOverlay.ts` | `src/lib/historicoOverlay.ts` | toda camada por cima (folha, modal, player, tela deslizante) |
| `ActionSheet` | `src/components/ActionSheet.tsx` | `src/lib/acoesMenu.ts` | todo menu ⋯ |
| `useJogador` / `useIsAdmin` | `src/hooks/useJogador.ts` | `src/lib/jogador.ts` | quem é o jogador e se é admin |
| `TEMPOS_CACHE` / `opcoesConsulta` | `src/lib/consultas.ts` | (o próprio) | tempo de cache do React Query por tipo de dado |
| Tokens de cor | `src/styles.css` | — | cores semânticas (escuro hoje, claro pronto) |

---

## ScrollRow — fileira rolável com setas

Fileira horizontal que rola (arrastar com o mouse, toque, trackpad) com seta
redonda só do lado que ainda tem conteúdo. A seta fica numa faixa de 56 px
com degradê da cor do fundo; o círculo tem 32 px e a área de toque 44 px.
Toque na seta avança "uma página" e **para no começo de um item** (snap).
O `selecionado` sempre aparece inteiro: ao abrir (sem animação), ao trocar
(suave) e também se os itens mudarem de largura depois de montar (fonte da
web chegando tarde), enquanto o jogador não mexeu na fileira. Teclado:
←/→/Home/End movem o foco entre os itens.

```tsx
<ScrollRow rotulo="Filtros" selecionado={aba} className="-mx-4">
  {ABAS.map((a) => (
    <div key={a.id} data-scroll-item={a.id} className="shrink-0 py-1 pr-2">
      <button
        type="button"
        aria-pressed={a.id === aba}
        onClick={() => setAba(a.id)}
        className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold"
      >
        {a.rotulo}
      </button>
    </div>
  ))}
</ScrollRow>
```

- Cada filho **direto** tem `data-scroll-item={id}` (o id que vai em `selecionado`).
- Item com `shrink-0` + padding real; o texto **inteiro** (nunca `truncate`
  nem `min-w-0` num item desta fileira — aba nunca aparece com "…").
- `rotulo` vira o `aria-label` do grupo.

## useHistoryOverlay — voltar fecha só a camada de cima

```tsx
const [aberta, setAberta] = useState(false);
const { fechar } = useHistoryOverlay(aberta, () => setAberta(false));
// X / seta / fundo escurecido / Esc:
<button onClick={() => fechar()}>…</button>
// ação que muda de tela a partir da camada:
fechar(() => router.navigate({ to: "/perfil" }));
```

- Ao abrir empurra uma entrada própria (marca em `history.state.__overlays`).
- O voltar do celular/navegador fecha **só** esta camada (só quando a
  entrada dela saiu).
- `fechar()` consome a entrada dela só se ainda for a atual (nunca deixa
  entrada órfã nem desfaz a navegação de outra tela).
- `fechar(depois)`: fecha e só roda `depois` quando a entrada já saiu do
  histórico (conferido no popstate e a cada 250 ms; teto de 3 s em que roda
  assim mesmo). Use para qualquer ação que **navega**.
- **Troca no mesmo toque**: se uma camada fecha e outra abre no mesmo handler
  (sem `await`/`setTimeout` no meio), a nova reaproveita a entrada da que
  fechou — fica exatamente uma entrada por camada visível.
- A camada **não** se fecha sozinha quando o router faz push para outra rota:
  quem hospeda desmonta (ou põe `aberto=false`) na troca de rota.

## ActionSheet — menu ⋯

```tsx
const [menu, setMenu] = useState(false);
const acoes: AcaoMenu[] = [
  { id: "editar", rotulo: "Editar", icone: Pencil, aoEscolher: () => setEditando(true) },
  { id: "perfil", rotulo: "Ver perfil", icone: User, navega: true,
    aoEscolher: () => router.navigate({ to: "/perfil" }) },
  { id: "excluir", rotulo: "Excluir", icone: Trash2, destrutiva: true, aoEscolher: excluir },
];
<button aria-label="Mais opções" onClick={() => setMenu(true)}>⋯</button>
<ActionSheet aberto={menu} titulo="Opções" acoes={acoes} aoFechar={() => setMenu(false)} />
```

- Folha de baixo (no desktop, centralizada), ícone + texto, destrutivas em
  vermelho **e por último** (a ordem dada é mantida no resto), "Cancelar".
- **Fase V:** na versão Beta, `ActionSheet` e `Folha` usam o visual do
  protótipo (`src/components/Beta/folhaPrototipo.tsx`: `--p-surface`, raio 24
  em cima, alça, fundo 45 % sem blur; 520/560 px ao lado do trilho/barra no
  tablet/computador). Fora do Beta, o de hoje. `Folha` aceita
  `extraCabecalho` (ex.: "‹ Criar" da subfolha).
- **Página empilhada** (`src/components/Beta/PaginaEmpilhada.tsx`, protótipo
  `.stackPage`): cobre topo, barra e mini; "‹ <aba de baixo>" vem de
  `rotuloVoltar` (`src/lib/beta/rotaAnterior.ts`, índice `__TSR_index`).
  Usada pelo Meu Império (rota `/perfil`, voltar = `history.back()`) e pela
  página Notificações (camada com `useHistoryOverlay`, aberta pelo sino).
  Limite: se outra tela for aberta por fora dela (barra lateral do
  computador), a página fecha mas a entrada dela fica embaixo da rota nova
  (o voltar da rota nova pousa uma vez na mesma URL sem nada aberto) — o
  mesmo limite descrito em "Limites conhecidos". Modais globais do __root
  (vínculo de artista, Identidade) ficam em z-[115], acima dessas páginas.
- Fundo escurecido, "Cancelar", Esc e voltar fecham. Foco vai para a folha
  e volta para o botão ⋯ ao fechar; Tab fica preso dentro.
- **Ação que navega leva `navega: true`** (roda só depois que a entrada da
  folha saiu). Ação comum roda no mesmo toque; se abrir outra folha, abra
  de forma síncrona (`setOutra(true)`) — ela reaproveita a entrada.

## useJogador / useIsAdmin

```tsx
const { jogador, carregado } = useJogador(); // { id, ... } | null
const isAdmin = useIsAdmin();               // critério único (isAdminLogin)
if (!carregado) return null;                // não pisca "não encontrada"
```

- Login salvo primeiro, senão o id antigo do `useTelegramUser` (nome legado;
  o app roda no Cloudflare). SSR-safe: no servidor e no 1º render `null`.
- Admin = `tipoPerfil` "Admin" **ou** o id antigo — mesmo critério no
  front, **exceto** editar álbum antigo (`empire-play.albuns-antigos.$id.tsx`)
  e editar revista do acervo (`acervo.tsx`, `RevistaViewer`): ali o servidor
  ainda só aceita o id antigo, então o botão usa `ehAdminPorIdLegado` (só o
  id antigo) e admin só por `tipoPerfil` **não** vê "Editar" nesses dois
  lugares. Só decide o que mostrar; o backend confere de novo pela sessão.

## Tempos de cache (React Query)

```ts
useQuery({ queryKey: ["lancamentos"], queryFn, ...opcoesConsulta("catalogo") });
```

`aoVivo` 30 s · `catalogo` 5 min (sem refetch ao voltar à aba) · `social`
30 s. **Charts não usa** — mantém o comportamento de hoje.

## Tokens de cor

Registrados como utilitários Tailwind (`bg-superficie-1`, `text-texto-secundario`,
`border-linha`, `bg-destaque`, `text-ao-vivo`, `text-alta`, `text-queda`, `text-ouro`).

| Token | Escuro (= hoje) | Claro (`.tema-claro`) |
|---|---|---|
| `--superficie-1` | `bg-white/5` | `#f2f2f7` |
| `--superficie-2` | `bg-white/10` | `#e5e5ea` |
| `--texto-secundario` | `text-muted-foreground` | `#55555c` |
| `--linha` | `border-white/10` | `rgba(0,0,0,.1)` |
| `--destaque` | `#957af8` | `#6c4ce8` |
| `--ao-vivo` | `#dc2626` | `#d61f35` |
| `--alta` | `#10b981` | `#087a54` |
| `--queda` | `#f87171` | `#d1323a` |
| `--ouro` | `#fbbf24` | `#92400e` |

- **Escuro = o que o app mostra hoje** (valores em `:root`).
- **Claro definido, não aplicado**: nada recebe `.tema-claro` nesta fase
  (só a caixa de amostras da vitrine). Liga na fase 5.
- Valores do claro e o "Ao vivo" seguem a **spec 6.20 item 2** (contraste AA
  4,5:1): texto secundário `#55555c` (não `#6b6b73`), ouro `#92400e`, alta
  `#087a54`, Ao vivo escuro `#dc2626`.

## Regras (valem para toda tela nova do Beta)

1. **Voltar = tela anterior**: toda camada usa `useHistoryOverlay`.
2. **Ação de menu que navega** leva `navega: true`; fora de menu, `fechar(depois)`.
3. **Troca de folha no mesmo toque** (sem `await` entre fechar e abrir).
4. **Fileira de abas/filtros = `ScrollRow`**, nunca `grid-cols-N` com texto.
5. **Botões com texto** (CLAUDE.md): `min-w-0` no item flex, padding ≥ `px-1`,
   ícone `shrink-0`, texto `truncate` — exceto itens de fileira de abas,
   que ficam inteiros e a fileira rola.
6. **Admin** só por `useIsAdmin()`; jogador por `useJogador()`.
7. **Cores novas** por token, não por classe solta (`bg-white/5` etc.).

## Limites conhecidos

- Se um `history.go()` de fechamento nunca gerar um popstate que assente
  (improvável), o coordenador fica esperando e a próxima camada não troca
  a entrada.
- Se quem hospeda fecha a camada **e** navega no mesmo instante (sem
  `fechar(depois)`), a entrada da camada fica órfã por baixo da rota nova.
- Camada aberta num tick **posterior** a um `go()` em voo (ex.: depois de
  `setTimeout(0)`) pisca e fecha, sobrando 1 entrada. Abra no mesmo handler.
- Ação `navega` roda mesmo se o host desmontar durante a espera (até 3 s) —
  de propósito, para a navegação nunca se perder.
- `ActionSheet` usa `z-[300]`, o maior do app (toasts ficam por cima — ok).
- A trava de rolagem do `ActionSheet` mexe no `body`, mas o app rola num
  container interno: o fundo escurecido é que segura os toques.
- **Defeito antigo (não desta fase)**: `empire_tg_id` nunca é gravado no
  app, então a checagem de dono/admin em álbum, editar álbum, playlist e
  editar playlist quase nunca reconhece ninguém hoje. Corrigir na fase 3
  migrando essas telas para `useJogador`.
- StrictMode (só dev) empurra e consome uma entrada extra ao montar.
- **Admin no backend ainda não unificado (pendente, decisão do usuário por
  ser de segurança)**: `playlistsController.ts` 187-188, 1768
  (`podeEditarAlbumAntigo`) e 1982-1983, e `acervoController.ts` 205-206 só
  aceitam o id antigo. Até unificar, os dois botões acima seguem só pelo id
  antigo (`ehAdminPorIdLegado`); depois, trocar por `useIsAdmin()`.
- **Camadas antigas não convivem com as novas**: `use-back-close.ts:21`,
  `NovaEnqueteSheet.tsx:56`, `VitrineClipes.tsx:98`, `empire-play.index.tsx:25`
  e `tv.tsx:1040`/`1934` trocam o `history.state` inteiro e apagam
  `__overlays`. Abrir uma delas a partir de uma camada nova (ou uma nova por
  cima de uma antiga) deixa entrada órfã ou fecha as duas. Regra: migrar a
  camada antiga para `useHistoryOverlay` antes de misturar.
- **`router.navigate({ replace: true })` com camada aberta** apaga
  `__overlays` e a entrada fica órfã depois. Regra: não navegar com
  `replace` com camada aberta (ou passar `state: true` para manter o state).
- **Folha aberta por troca** (ex.: "Abrir outra folha" no ⋯) deve focar em
  efeito passivo (`useEffect`, só ao abrir), não no ref callback — senão o
  foco volta ao ⋯ atrás dela quando o ActionSheet devolve o foco.

## Testes

```bash
bun test scripts/beta-*.test.ts          # lógica pura das peças
bash scripts/rodar-testes-isolados.sh   # testes com mock.module, um por processo
bunx tsc --noEmit -p .
bun run build
```

Conferência no navegador (automática, `scripts/navegador/beta-pecas.mjs`,
Playwright): `bun run build`, depois
`bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799`
(em outro terminal) e `node scripts/navegador/beta-pecas.mjs`. Entra como
admin e abre `/beta-pecas` em 320, 390 e 1300 px — setas nas pontas, seta
parando no começo de item, selecionado inteiro, ←/→, voltar fechando só a
folha de cima (inclusive depois de "Ir para o Perfil"), Esc, foco voltando
ao ⋯, ⋯ empilhado por cima da folha (voltar fecha só ele; X da folha de
baixo fecha as duas sem sobrar entrada; ação `navega` no ⋯ de cima vai para
`/perfil` e 1 voltar volta sem nada aberto); jogador comum vê "Página não
encontrada.".

---

# Beta test: chave, escolha e reportes (fase 1a, 2026-11-28)

Plano: `docs/superpowers/plans/2026-11-28-fase-1a-beta-test-base.md`. Design:
seção 6.11 de `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`.

## Para que serve

É a **base** do Beta test: o jeito de o app saber se o jogador está na
versão **beta** ou na **anterior**, deixar o admin ligar e desligar o Beta
sem publicar o app de novo, e receber **reportes** dos jogadores. A casca
nova (topo, barras, telas novas) ainda **não existe**: vem na fase 1b. Hoje
trocar de versão só mostra/esconde o selo BETA e a faixa; a versão
"beta" ainda tem as mesmas telas de sempre.

## Mapa dos arquivos

| Parte | Arquivos |
|---|---|
| Regras puras (modos, quem vê o quê, motivos, estado seguro, ação de uso) | `src/lib/beta/regras.ts` (usado no app e no Worker) |
| Cliente (estado guardado no aparelho, dados técnicos do reporte) | `src/lib/beta/cliente.ts` |
| Últimos erros da página (para os dados técnicos) | `src/lib/beta/errosRecentes.ts` |
| Estado no app (`BetaProvider`/`useBeta`/`useTelaAtual`) | `src/hooks/useBeta.tsx`, ligado em `src/routes/__root.tsx` |
| Chamadas da API | `src/lib/api.ts` (`betaEstado`, `betaEscolher`, `betaReportar`, `betaListarReportes`, `betaMudarStatus`, `betaConfig`, `betaSalvarConfig`); o token de sessão vai direto no cabeçalho (`authHeaders()`), sem depender do fetch embrulhado do `AuthGate` (instalado depois da 1ª consulta) |
| Telas do jogador | `src/components/Beta/` (`Folha` base, `FaixaVersaoAnterior`, `SeloBeta`, `FolhaBeta`, `FolhaVoltarVersao`, `FolhaReportar`) |
| Tela do admin | `src/routes/beta-admin.tsx` (`/beta-admin`); atalho em `src/routes/perfil.tsx` |
| Aviso no sino | `src/components/NotificationBell.tsx` (evento `reporte_beta`) |
| Rotas | `backend/src/controllers/betaController.ts`, ramos em `backend/src/routes/api.ts` |
| Banco | `backend/src/services/betaService.ts`, `d1/schema.sql` |
| Aviso ao admin | `reporte_beta` em `backend/src/services/webPushService.ts` e `notificacoesController.ts` |
| Medição | `definirVersaoUso` em `src/lib/uso/envio.ts`; `docs/medicao-de-uso.md` |
| Testes | `scripts/beta-test-*.test.ts`, roteiro `scripts/navegador/beta-test-base.mjs` |

## Rotas `/api/beta/*`

Resposta sempre JSON: `{ ok: true, ... }` ou `{ ok: false, erro: "texto em português" }`.
Método errado responde 405 com "Use GET/POST para ...".

| Rota | Quem | Entrada | Saída | Erros |
|---|---|---|---|---|
| `GET /estado` | qualquer um; sem sessão recebe "sem Beta" | — | `modo`, `podeVer`, `podeVoltar`, `versao`, `boasVindasVistas` | 500 falha ao ler; 503 sem banco. Com `desligado` e não admin responde "sem Beta" sem tocar no D1 |
| `POST /escolha` | jogador logado | `versao` (`beta`/`anterior`), opcional `motivo`, `texto`, `tela`, `rota` | `{ ok, versao }`; com motivo ou texto grava também um reporte (erro nesse reporte não derruba a troca já gravada) | 400 versão inválida; 401 sem sessão; 403 Beta não liberado para o jogador; 409 não pode voltar (modo obrigatório); 500; 503 |
| `POST /boas-vindas` | jogador logado | — | `{ ok }`; grava `boas_vindas_em` (a folha de boas-vindas foi fechada). Se falhar, o app guarda `beta-boas-vindas-pendente:<id>` no aparelho e reenvia na próxima abertura | 401; 500; 503 |
| `POST /reporte` | jogador logado | `texto` (obrigatório), `tela`, `rota`, `versao`, `printUrl`, `tecnico` | `{ ok, id }` | 400 sem texto; 401; 403 "O Beta test não está aberto para você." (quem não pode ver o Beta; admin sempre pode); 429 "muitos reportes hoje"; 500; 503 |
| `GET /reportes` | admin | `status` (`novo`/`visto`/`resolvido`, opcional), `antesDe` (criado_em, para a próxima página) | `{ ok, reportes }` (20 por página) | 403 "Só o admin."; 500; 503 |
| `POST /reporte/status` | admin | `id`, `status` | `{ ok }` | 400; 403; 404 reporte não encontrado; 500; 503 |
| `GET /config` | admin | — | `{ ok, config }` (lida direto do KV, sem o cache de 60 s) | 403 |
| `POST /config` | admin | `modo`, `convidados` | `{ ok, config }` (convidados já limpos) | 400 "Configuração inválida." (corpo não-objeto ou `modo` ausente/desconhecido; nada é gravado); 403; 503 armazenamento indisponível; 500 |

"Admin" aqui é `requestProvesAdmin` (o mesmo das outras rotas de admin).

## Onde ficam os dados

**D1** (criadas sob demanda por `garantirTabelasBeta` e também no `d1/schema.sql`):

- `beta_jogador`: `jogador_id` (chave), `versao` (`beta`/`anterior`/vazio = nunca escolheu), `boas_vindas_em` (quando o jogador fechou as boas-vindas do Beta; gravado por `POST /boas-vindas`, fase 1c), `atualizado_em`.
- `beta_reporte`: `id`, `jogador_id`, `usuario`, `versao`, `tela`, `rota`, `texto`, `motivo`, `print_url`, `tecnico`, `status` (`novo`/`visto`/`resolvido`), `criado_em`. Índices por (status, data) e (jogador, data).

**KV** (`__FLAGS_KV__`), chave `beta-config`: JSON `{ "modo": "desligado|convidados|todos|obrigatorio", "convidados": ["usuario", ...] }`.

- **Chave ausente, JSON quebrado ou modo desconhecido = desligado.** Nada muda para ninguém até o admin salvar.
- Convidados: sem `@`, sem repetir, até 500. Vale o id **ou** o @usuario do jogador (sem diferenciar maiúsculas).
- **Cache de 60 s por isolate** na leitura da config para o estado e o reporte. Somado à propagação do próprio KV entre locais (até ~60 s), uma mudança pode levar **até ~2 min** para valer no Worker. O `GET /config` do admin lê o KV direto, sem o cache (ainda pode ver a propagação do KV); o `POST /config` zera o cache do isolate que recebeu.

## Os 4 modos

| Modo | Quem vê o Beta | Versão ao abrir | Pode voltar? |
|---|---|---|---|
| `desligado` (padrão) | só o admin | anterior (o admin pode escolher o beta) | sim, só o admin |
| `convidados` | quem está na lista e o admin | beta (ou a escolha do jogador) | sim |
| `todos` | todos | beta (ou a escolha do jogador) | sim |
| `obrigatorio` | todos | sempre beta | **não** (sem faixa, sem "Voltar") |

- O **admin vê o Beta em qualquer modo** (para testar antes de ligar).
- "Admin" no estado = **id antigo `ADMIN_TG_ID`** ou **"Tipo de Perfil = Admin"**. O token de sessão não carrega o tipo de perfil, então o app manda a dica `X-Empire-Admin: 1` (`betaChamar`, só quando `isAdminLogin` do login guardado é verdadeiro) e o servidor confirma na planilha com `requestProvesAdmin`, com cache de 10 min por id de sessão (por isolate). Sem a dica a planilha nunca é lida (jogador comum: zero leitura de planilha e de D1 com a chave desligada); dica falsa só custa uma leitura cacheada e recebe "sem Beta".
- Quem não pode ver o Beta não vê nada novo: nem faixa, nem selo, nem tela.
- Sem sessão (ou erro de rede/servidor) o app usa o estado seguro: sem Beta, versão anterior.

## Como ligar, desligar e trocar

**Admin:** Perfil › bloco admin › "Beta test (reportes e chave)" abre `/beta-admin` (só admin; os outros veem "Só o admin pode ver esta tela."). Aba **Chave do Beta**: escolher o modo, editar os convidados e **Salvar** (pede confirmação; "Obrigatório" aparece em vermelho). Aba **Reportes**: lista com filtro Novos/Vistos/Resolvidos/Todos, print, dados técnicos e ⋯ para marcar o status. No lançamento: ligar "Ligado para todos".

**Jogador (quem pode ver o Beta):**
- Na versão **anterior**: faixa fixa "Versão anterior" com o botão para ir ao Beta (se a troca falhar: toast "Não deu para abrir o Beta agora. Tente de novo." e a faixa fica).
- Na versão **beta**: selo amarelo **BETA** ao lado do logo. Tocar abre a folha "Você está no Beta test": Reportar um problema · Como usar · Voltar para a versão anterior (com motivo e texto opcionais).
- **A troca não recarrega a página** (o player continua tocando): o estado muda na memória, no aparelho e no servidor. No aparelho o estado é **por jogador**: localStorage `empireBetaEstado:<id>` e queryKey `["beta", "estado", id]` (dois logins no mesmo aparelho não herdam o estado um do outro; sem jogador, estado seguro). A chave antiga sem id é ignorada.
- A **mudança de modo** feita pelo admin chega aos jogadores em até ~5 min (cache do estado no app, sem refetch ao focar) ou ao reabrir o app; mais até 60 s do cache do Worker e até ~60 s de propagação do KV.
- A versão do Beta também alimenta a medição de uso (`definirVersaoUso`; ao voltar conta `beta:voltar:<motivo>`; ver `docs/medicao-de-uso.md`).

## Reportes

- Campos: texto (obrigatório, **corta em 2.000**), tela (nome amigável da rota, nunca o caminho com ids; 120), rota (sem query; 300), versão em uso, motivo (se veio da volta), print (só link `https://` de `drive.google.com` ou `lh3.googleusercontent.com`, senão fica vazio; 500) e dados técnicos (**corta em 4.000**).
- **Limite: 10 reportes por jogador por dia UTC** (o dia zera às 21h de Brasília). O 11º dá 429 ("Você já enviou muitos reportes hoje"). Reporte que vem junto de uma troca de versão que estoura o limite é ignorado em silêncio (a troca vale).
- **Dados técnicos** (só se o jogador deixar marcado): versão, rota sem query, aparelho (pela largura), largura, navegador (user agent, 300), build, e os **últimos 5 erros de JavaScript** (mensagem + 1ª linha da pilha, 300 cada). Se passar do corte, saem os erros mais antigos. Nenhum conteúdo de usuário.
- **Print**: sobe para o Drive na pasta `socialPosts` (`PASTA_PRINT_REPORTE` em `FolhaReportar.tsx`) até existir uma pasta própria do Beta; máximo 8 MB, só imagem. O `uploadToDrive` devolve a página do Drive (`drive.google.com/file/d/<id>/view`), então o `/beta-admin` mostra pelo proxy de imagem: `driveImg(url, 400)` na miniatura e `driveImgWide` na folha grande.
- **Aviso ao admin**: sino do app e notificação no celular, evento `reporte_beta` (texto "enviou um reporte do Beta" com o nome da tela via `nomeDaTela`, abre `/beta-admin`). Roda em segundo plano com `ctx.waitUntil` (o Worker não corta o aviso ao responder). Se o admin é quem reporta, não recebe aviso de si mesmo.

## Custo (plano gratuito)

Por abertura do app: **1 pedido** (`GET /api/beta/estado`, fora da medição de uso) + **1 leitura de KV** (com cache de 60 s por isolate) + **1 linha lida no D1** (`beta_jogador`). Com o Beta `desligado`, jogador comum não lê nada no D1. **Gravações só ao trocar de versão ou reportar** (1 linha por troca, 1 por reporte). A tela do admin só lê quando aberta.

## Testes e conferência

```bash
bun test scripts/beta-test-regras.test.ts scripts/beta-test-service.test.ts scripts/beta-test-cliente.test.ts scripts/beta-test-telas.test.ts
bash scripts/rodar-testes-isolados.sh scripts/beta-test-rotas.test.ts   # usa mock.module
```

Roteiro no navegador (Playwright, rotas `/api/beta/*` interceptadas — `/estado` sem `Authorization` responde "sem sessão", como o servidor — e hosts de fora bloqueados, menos a imagem do print no `lh3`, que é respondida localmente): `bun run build`, depois
`bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799`
(em outro terminal) e `node scripts/navegador/beta-test-base.mjs`
(opcional: `BASE=http://localhost:8799`, `FOTOS=pasta` para os prints). Confere, em 320 e 390 px: nada novo com o Beta desligado; faixa e selo sem texto cortado nem rolagem horizontal; troca sem recarregar; folhas (voltar fecha só a de cima, sem entrada órfã); envio do reporte; e a tela `/beta-admin` (admin e não admin).

## Pendências conhecidas (fase 1a)

- O botão "Voltar" compartilhado (`BackButton`) tem 24 px de altura (abaixo de 40 px); componente fora desta fase.
- A **casca nova** (topo, barras, telas novas) veio na **fase 1b** — ver "Casca nova (1b)" abaixo.
- O "Como usar" do selo leva ao `/tutorial` **antigo** até a **fase 1c**.

# Casca nova (1b, 2026-11-28)

Plano: `docs/superpowers/plans/2026-11-28-fase-1b-casca-nova.md`. Design:
seções 5.1, 5.2, 5.6, 5.7.1, 5.8, 6.9, 6.10, 6.17 e 6.18 de
`docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`.

Quem está na versão **beta** (`useBeta().estado.versao === "beta"`) vê a
navegação nova; quem está na **anterior** vê exatamente a casca de hoje
(topo com ☰ e Recarregar, `BottomNav` de 10 itens, faixa e selo da 1a). A
chave do Beta continua **desligada** na produção, então só o admin vê a
casca nova até alguém ligar.

## Mapa dos arquivos

| Parte | Arquivos |
|---|---|
| Regras puras: abas, prefixos de rota → aba, tamanhos de tela, fileira do Início, itens do Criar | `src/lib/beta/casca.ts` |
| Regras puras das telas: botões do topo, alturas, larguras (trilho 88, lateral 240), Meu Império, espaços do `#app-scroll`, variáveis CSS da casca, textos do 404 | `src/lib/beta/casca-telas.ts` |
| Casca (estado + 2 partes: `topo` antes do conteúdo e `baixo` depois, mesma ordem da casca de hoje) | `src/components/CascaBeta/CascaBeta.tsx` |
| Topo (logo, nome, selo, lupa, Criar, sino, foto; faixa "Vendo como") | `src/components/CascaBeta/TopoBeta.tsx` |
| Navegação de 5 abas: barra de baixo (celular), trilho (tablet), barra lateral (computador) | `src/components/CascaBeta/NavegacaoBeta.tsx` |
| Folha Criar (6 principais, editar, "Mais opções") | `src/components/CascaBeta/FolhaCriar.tsx` (usa `Folha`) |
| Fileira do Início (Para você / Empire TV / Turnês / Premiações) | `src/components/CascaBeta/FileiraInicio.tsx` (usa `ScrollRow`) |
| Atalhos do antigo ☰ no Meu Império | `src/components/CascaBeta/MeuImperioAtalhos.tsx`, ligado em `src/routes/perfil.tsx` |
| Escolha da casca, espaços do conteúdo, 404, `data-versao` no `<html>` | `src/routes/__root.tsx` (`RootInner`, `CascaAnterior`) |
| Fonte Geist e ajustes só do Beta | `src/styles.css` (tudo sob `html[data-versao="beta"]`) |
| Testes | `scripts/beta-casca-regras.test.ts`, `scripts/beta-casca-telas.test.ts`, roteiro `scripts/navegador/beta-casca.mjs` |

## Regras da casca (de `casca.ts`)

- **5 abas, nesta ordem:** Início `/`, Catálogo `/empire-play`, Fórum
  `/empire-play/forum`, Charts `/charts`, Social `/social`.
- **Qual aba acende** (`abaDaRota`): prefixo mais longo primeiro, e o
  prefixo só vale até a barra (`/tvx` não é `/tv`). `/empire-play/forum*`
  → Fórum; `/empire-play/gestao*`, `/empire-play/gestao-presave*` e
  `/empire-play/presave*` → nenhuma; `/empire-play*`, `/artistas*`,
  `/albuns*`, `/album*` → Catálogo; `/charts*` → Charts; `/social*`,
  `/acervo*` → Social; `/` exato, `/tv*`, `/tours*`, `/awards*` → Início;
  o resto → nenhuma. A busca (`?tab=…`, `?id=…`) não muda a aba: link
  profundo abre a mesma tela de hoje com a aba certa acesa.
- **Tamanho pela largura da janela** (`tamanhoDaCasca`): até 699 px =
  celular (barra de baixo); 700–999 px = tablet (trilho de 88 px);
  ≥1000 px = computador (barra lateral de 240 px, Criar nela e não no topo,
  conteúdo com no máximo 1100 px centrado).
- **Fileira do Início** (`naFileiraInicio`): só em `/`, `/tv*`, `/tours*`
  e `/awards*`; fica fixa logo abaixo do topo (48 px) e o conteúdo desce
  junto.
- **Criar** (`ITENS_CRIAR`): 6 principais (Nova música, Novo vídeo, Novo
  álbum, Pre-save, Post Social, Faixa álbum), "Editar meus lançamentos" e
  "Mais opções (10)" — (12) para admin, com Banners e Grade da TV. Reabre
  sempre com "Mais opções" fechado. Todo item abre uma URL que já existe.
- **Tocar na aba já ativa** sobe o `#app-scroll` ao topo e não navega.
- **`aria-current="page"` é da casca, não do `Link`:** os links da
  navegação e da fileira usam `activeOptions={{ exact: true }}`; sem isso
  o TanStack marca sozinho toda rota que começa com o `to` (Catálogo
  aceso junto com Fórum em `/empire-play/forum`).
- **Topo:** sem ☰ e sem Recarregar. Botões redondos de 40 px no celular
  (a lupa e o sino são os mesmos componentes da versão anterior, com
  `size-9`; o topo novo os sobe para 40 px por CSS, sem mudar o markup
  deles). O nome "EMPIRE HUB" some abaixo de 370 px de topo. No
  computador o topo não tem logo nem nome (ficam só na barra lateral); o
  selo BETA continua no topo (`mostrarLogoNoTopo`).
- **"Vendo como":** faixa de 32 px dentro do topo quando o admin está
  simulando outro jogador; a fileira e o conteúdo descem junto.
- **Telas `fixed` de hoje** (Charts e a sala da Empire TV fora do modo
  assistindo) usam o topo de 4rem da casca anterior. No Beta, a casca
  publica `--casca-topo`, `--casca-esquerda` e `--casca-baixo` no `<html>`
  (`variaveisDaCasca`) e o `styles.css` as aplica só sob
  `data-versao="beta"`. Tela nova do Beta não deve usar `fixed` preso a
  4rem: usa o fluxo normal do `#app-scroll` ou essas variáveis.
- **Uma só navegação:** a casca anterior e a nova nunca aparecem juntas
  (uma só `nav[aria-label="Navegação principal"]`).

## Conferência no navegador

`bun run build`, depois
`bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799`
(em outro terminal; o `bun run dev` não sobe neste projeto) e
`node scripts/navegador/beta-casca.mjs` (opcional: `BASE=…`, `FOTOS=pasta`).
Mesmo mecanismo do roteiro da 1a: login guardado, estado do Beta no cache
do aparelho e `/api/beta/estado` interceptado; o resto de `/api/` responde
`{}` e hosts de fora são bloqueados. Em 320, 360, 700 e 1024 px confere
topo sem sobreposição e com alvos de 40 px, rótulos inteiros, uma só
navegação, Criar (voltar fecha só a folha, reabre fechado, item navega e
voltar não reabre), Fórum aceso em `/empire-play/forum?tab=musicas`, aba
ativa sobe ao topo, offsets de 88/240 px, fileira do Início em `/tv` e
fora de `/charts`; também 1600 px (conteúdo de ~1100 px centrado), admin
(12), "Vendo como" e a versão anterior em 360 px (☰, Recarregar, sem
Criar no topo). Termina com `OK`.

## O que ficou para a fase 3

- **Subfolhas do Criar:** hoje cada item do Criar abre a tela de gestão
  que já existe (`/empire-play/gestao?tab=…`, `/acervo`, etc.); as folhas
  próprias de cada criação vêm na fase 3.
- **`/meus-lancamentos`:** "Editar meus lançamentos" e os atalhos de
  Meu Império ainda abrem `/empire-play/gestao`.
- **Buscar e Biblioteca** do Catálogo: a lupa do topo é a `BuscaRapida`
  de hoje e a "Sua biblioteca" da barra lateral só tem "Minhas playlists".

## Pendências conhecidas (fase 1b)

- O "Como usar" do selo e o aviso de mudança/tutorial continuam para a
  **fase 1c**.
- Social › abas: a altura das abas é a mesma (40 px) no Beta; o
  alinhamento das setas da fileira do Social fica para a fase 4.

# Início do Beta (1c, 2026-11-29)

Plano: `docs/superpowers/plans/2026-11-29-fase-1c-inicio-beta.md`. Design:
seções 5.1, 5.2, 6.8, 6.12 e 6.14 de
`docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`.

Tudo aqui só aparece com `versao === "beta"`; na versão anterior a Início,
`/charts`, `/ponto`, `/awards` e o perfil desenham igual a antes (mesma
ordem na Início: cabeçalho › banners › Lançamentos).

## Mapa dos arquivos

| Parte | Arquivos |
|---|---|
| Semana Empire e cronômetro (regras puras: limites, rótulo, "fecha em", relógio do servidor) | `src/lib/semana.ts`; o relógio é acertado pelo cabeçalho `Date` das respostas `/api/` em `src/routes/__root.tsx` |
| Cronômetro (1 linha, atualiza a cada 1 s só com a aba visível) | `src/components/Beta/CronometroSemana.tsx`, usado em `src/routes/index.tsx`, `src/routes/charts.tsx`, `src/routes/ponto.index.tsx` |
| "Para você": banners no topo, faixa Ao vivo, cronômetro | `src/routes/index.tsx` (bloco `beta &&` antes do cabeçalho), `src/components/Beta/FaixaAoVivo.tsx` |
| Regras puras da Início (programa no ar, Premiações, itens das boas-vindas, quando abrir) | `src/lib/beta/inicio.ts` |
| Aba Premiações: "Abertas agora" (Indicar, Votação, Inscrição em festival) e "Seus prêmios" acima da vitrine | `src/routes/awards.index.tsx` (`BlocosPremiacoesBeta`) |
| Boas-vindas ao Beta test | `src/components/Beta/FolhaBoasVindas.tsx` (usa `Folha`), montada em `src/components/CascaBeta/CascaBeta.tsx`; `marcarBoasVindas` em `src/hooks/useBeta.tsx`; `api.betaBoasVindas` em `src/lib/api.ts` |
| Rota `POST /api/beta/boas-vindas` | `backend/src/controllers/betaController.ts` (`betaBoasVindasController`), `backend/src/routes/api.ts`, `marcarBoasVindas` em `backend/src/services/betaService.ts` |
| Meu Império › "Onde ficou cada coisa" | `gruposMeuImperio` + `EVENTO_ABRIR_BOAS_VINDAS` em `src/lib/beta/casca-telas.ts`, botão em `src/components/CascaBeta/MeuImperioAtalhos.tsx` |
| Selo BETA neutro (contorno cinza, sem âmbar) | `src/components/Beta/SeloBeta.tsx` |
| Painéis da lupa e do sino logo abaixo do topo (`--casca-topo-barra` + 8 px) | `src/components/BuscaRapida.tsx`, `src/components/NotificationBell.tsx`; topo em `z-[61]` (acima da fileira) em `src/components/CascaBeta/TopoBeta.tsx` |
| Testes | `scripts/beta-inicio.test.ts`, `scripts/beta-casca-telas.test.ts`, `scripts/beta-test-rotas.test.ts`; roteiro `scripts/navegador/beta-casca.mjs` (parte "Fase 1c") |

## Regras

- **Semana Empire:** de quarta 00:00 até terça 23:59:59, horário de
  Brasília (UTC−3 fixo), a mesma regra de `limitesSemanaAtual()` do
  `marketController.ts`. O cronômetro é calculado no aparelho (custo
  zero) com o relógio acertado pelo cabeçalho `Date` do servidor.
- **Formato do cronômetro:** `⏱ Semana 25/11 – 01/12 · fecha em 6d 08h 06min`;
  nas últimas 24h, `fecha em 05:12:33` em vermelho. Aparece só em `/`,
  `/charts` e `/ponto` (não em `/awards`).
- **Faixa Ao vivo:** usa a resposta de `/api/tv/programas` que a Início já
  buscava (nenhum fetch novo). Vale o sinal `ao_vivo` do servidor (o mesmo
  que a sala da TV usa, incluindo a janela de 6 h sem duração) ou
  `status: "Transmitindo"`; programa `finalizado` nunca. Com mais de um no
  ar, o de início mais recente. Sem programa no ar a faixa some. "Entrar"
  leva a `/tv`.
- **Ordem do "Para você":** Spotlight › Pre-save › faixa Ao vivo ›
  cronômetro › cabeçalho › Lançamentos recentes › o resto como hoje.
- **Boas-vindas:**
  - abre sozinha só no Beta, com `boasVindasVistas: false`, **depois** que
    o estado chegou do servidor (`carregado`), fora do "Vendo como", se
    não foi fechada nesta sessão e sem envio pendente
    (`deveMostrarBoasVindas`);
  - fechar de qualquer jeito (✕, fora, Esc, voltar, "Começar no Beta",
    "Ver o tutorial", "Prefiro a versão anterior") marca como vista: no
    aparelho na hora e no servidor com `POST /api/beta/boas-vindas` (D1,
    `beta_jogador.boas_vindas_em`, uma vez por jogador). Não leva texto do
    jogador. Como o mesmo caminho é reenviado sozinho (abaixo), ele está em
    `IGNORADOS` da medição de uso e não conta como ação;
  - se o POST falhar, fica a marca "pendente" no aparelho e ele é reenviado
    na próxima abertura do app; enquanto isso a folha não reabre (marca da
    sessão, por jogador: `beta-boas-vindas-fechada:<id>`, + pendente). Com
    pendente, um `boasVindasVistas: false` do servidor fica `true` no
    aparelho (`mesclarBoasVindas`), e quando o reenvio chega o cache e o
    estado guardado continuam com "vistas";
  - o voltar do navegador fecha só a folha (`Folha` → `useHistoryOverlay`);
  - Meu Império › "Onde ficou cada coisa" reabre só a lista (título "Onde
    ficou cada coisa", sem os botões) e não fala com o servidor.
- **Selo BETA:** pílula neutra (contorno cinza, texto apagado), sem amarelo.
- **Painéis da lupa e do sino:** começam em `--casca-topo-barra` + 8 px
  (logo abaixo do topo, 64 px sem "Vendo como"), por cima da fileira do
  Início. O painel do sino mora dentro do `<header>` do topo; por isso a
  fileira fica em `z-[59]`, abaixo do topo (`z-[60]`) — com os dois em 60 a
  fileira cobria o título "Notificações". O topo não sobe acima de 60: as
  telas cheias em `z-[60]` (zoom de foto da TV, confirmação do Fórum) têm de
  cobri-lo.

## Conferência no navegador

Mesmo roteiro e mecanismo da 1b (`node scripts/navegador/beta-casca.mjs`
com o wrangler no ar). A parte "Fase 1c" também finge `/api/tv/programas`
(com e sem programa `ao_vivo: true`), os banners do Spotlight e do
pre-save, e responde `POST /api/beta/boas-vindas` (contando os envios, ou
com erro 500). Em 360 e 1024 px confere: ordem do "Para você", faixa com
"Entrar" → `/tv` e sumindo sem programa, cronômetro no formato certo em
`/`, `/charts` e `/ponto`, "Abertas agora" com os 3 links e "Seus prêmios"
acima da vitrine, boas-vindas (abre sozinha, "Começar no Beta" faz 1 POST,
não volta ao recarregar nem numa aba nova, voltar fecha só a folha, POST
com erro não reabre e é reenviado na próxima abertura, Meu Império reabre
sem POST), selo sem âmbar e painéis da lupa e do sino em 64 px e sem nada
por cima. Também: estado atrasado do servidor (a folha só abre depois dele
e não abre se o servidor diz "vista"), "Vendo como" (não abre) e a versão
anterior em 360 px (sem cronômetro, sem faixa, sem "Abertas agora", sem
folha, ordem de hoje). Prints em `FOTOS/beta-inicio/`.

## O que ficou fora da 1c

- **"Pra fazer hoje"** na Início: fica para depois (a Início ainda não tem
  essa lista).
- **"Abertas agora" condicional:** os 3 links aparecem sempre; mostrar só o
  que está de fato aberto (indicação, votação, inscrição) fica para depois.
- **Tutorial novo:** "Ver o tutorial" abre o `/tutorial` de hoje.
- **Linha de playlists** no "Para você".

## Pendências conhecidas (fase 1c)

- O item "Fórum — aba própria na barra de baixo" da folha de boas-vindas
  fala da barra de baixo também no tablet/computador (lá é trilho/barra
  lateral); texto do protótipo, mantido.

---

# Charts do Beta (fase 2, 2026-11-29)

Plano: `docs/superpowers/plans/2026-11-29-fase-2-charts.md`. Design: seções
5.5 e 6.22 de `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`.

**Nenhuma lógica de charts mudou:** cálculo, ingestão, D1 dos charts,
planilha e as respostas de `/api/charts` são as de antes. É só tela, com os
mesmos dados (`getChartFilters`, `getChartData`, `/api/empire-play/playlists`).
Tudo aqui só aparece com `versao === "beta"`; na versão anterior `/charts`
desenha igual a antes (Ao vivo em grade com Mundo/Por país, listas de hoje).

## Mapa dos arquivos

| Parte | Arquivos |
|---|---|
| Regras puras (campos da linha, título "Artista - Música" para o catálogo, fila tocável, embaralhar, semana anterior, posição anterior, etiqueta do momento, álbum no Fórum) | `src/lib/beta/charts.ts` |
| Ao vivo = painel de playlists do Catálogo (Top 100 por plataforma, Top 50 por país, a cada 30 s) | `src/components/Beta/Charts/AoVivoBeta.tsx` (usa `PlaylistsInicio` e `TelaPlaylist`) |
| Lista de um chart (cabeçalho, semana, estilo, busca, linhas) | `src/components/Beta/Charts/ChartsListaBeta.tsx`, `CabecalhoChart.tsx`, `LinhaChartBeta.tsx` |
| Por país e Paradas | `src/components/Beta/Charts/ChartsPaisBeta.tsx` |
| Menu ⋯ da linha e as camadas que ele abre (Adicionar à playlist, Compartilhar, Postar) | `src/components/Beta/Charts/MenuLinhaChart.tsx` |
| Folha Compartilhar (Feed/Stories, prévia, Postar, Baixar imagem, Copiar link) | `src/components/Beta/Charts/FolhaCompartilhar.tsx` (usa `Folha`) |
| Cartão (layout puro + desenho no canvas) | `src/lib/beta/cartaoChart.ts` |
| Ligação com a tela | `src/routes/charts.tsx` (ramo `beta` em `ChartsPage` e `ChartsCategoryView`; `?q=` do link do Compartilhar) |
| Postar com a imagem pronta | prop `imagemInicial` em `src/components/Social/SocialPostComposer.tsx` |
| Rota `POST /api/empire-play/tocaveis` | `backend/src/controllers/tocaveisChartsController.ts`, `ligarTitulos` em `backend/src/services/playlistsEmpirePlay.ts`, `backend/src/routes/api.ts`; cliente `src/lib/beta/tocaveis.ts` |
| Testes | `scripts/beta-charts.test.ts`, `scripts/beta-tocaveis.test.ts`, `scripts/beta-cartao-chart.test.ts`, `scripts/playlists-empire-play.test.ts`; roteiro `scripts/navegador/beta-charts.mjs` |

## Rota `/api/empire-play/tocaveis`

- `POST { titulos: string[] }` (até 200 títulos, 300 caracteres cada) →
  `{ faixas: [{ tocavel, musica } | null, ...] }` na mesma ordem. É
  **leitura**: liga cada "Artista - Música" do chart ao catálogo com o mesmo
  cruzamento que o painel do Ao vivo já usa (`ligarTitulos` →
  `buscarNoCatalogo`), sobre o cache de 15 min de `carregarCatalogoTocavel`.
  Sem sessão (dado público do Catálogo). Catálogo fora do ar → 503.
- POST só para levar a lista no corpo; por isso está em `IGNORADOS` da
  medição de uso (não é ação do jogador).
- O cliente (`ligarTitulosNoCatalogo`) guarda o resultado por título na
  memória da aba, manda em lotes de 200 e **nunca lança**: erro de rede,
  503 ou resposta estranha viram `null` (a lista aparece igual, só sem
  tocar). Pedido em andamento é reaproveitado: trocar de semana/parada e
  voltar antes da resposta não refaz o POST dos mesmos títulos (falha não
  fica guardada: o próximo pedido tenta de novo). A lista cruza as linhas
  da semana aberta; Por país/Paradas só as do país escolhido. Álbuns não
  cruzam (tocar na linha abre o álbum no Fórum).
- **Custo do Por país com "Todos os países"** (o padrão): cruza todas as
  linhas da semana, `ceil(títulos únicos / 200)` POSTs em sequência, cada
  resposta com o `musica` completo (com letra, igual a `/playlists`). É uma
  vez por semana aberta por aba do navegador (o cache por título evita
  repetir), sobre o cache de 15 min do catálogo, sem leitura no D1: cabe no
  plano gratuito. Se pesar, cruzar só com um país escolhido ou só as
  primeiras N linhas desenhadas.

## Regras

- **Ao vivo:** o painel de playlists do Catálogo. A playlist abre por cima
  com o padrão antigo de `empire-play.index.tsx` (entrada própria no
  histórico, `empireSlidingPlaylist`), **não** `useHistoryOverlay`, porque o
  `VitrineClipes` dentro dela troca o `history.state` inteiro (ver "Limites
  conhecidos" acima). Voltar fecha só a playlist (e, com um clipe aberto
  nela, só o clipe).
- **Aba na URL (só Beta):** trocar de aba grava `?tab=` com
  `replace: true`, para quem sai ("Abrir no Fórum", linha de Álbuns) voltar
  no mesmo chart, não no Ao vivo. É seguro porque toda camada do Beta
  (folhas, playlist do Ao vivo) é `fixed inset-0` por cima da barra de
  abas: não dá para trocar de aba com camada aberta. Semana e busca voltam
  ao padrão. A versão anterior continua com a aba só no estado.
- **Visão efetiva (só Beta):** a visão escolhida (`Global | Por país |
  Artistas do mês`) sobrevive à troca de categoria; visão que a categoria
  não tem vale como Global (ex.: Spotify › Por país e depois Global 100
  mostra a lista). **A versão anterior tem esse defeito** (tela em branco)
  e fica como está.
- **Linha da lista (360 px):** o rótulo do valor ("VIEWS SEMANA · Total")
  aparece uma vez só, acima da lista; a coluna de valores tem só os números
  (`text-xs tabular-nums`, total embaixo), `gap-2`, posição `w-8`, capa
  44 px e ⋯ 40 px. O título quebra entre palavras (ou nos hífens), em até 2
  linhas; o roteiro de navegador confere que nenhuma palavra parte no meio.
  Em Por país/Paradas o país vai na linha do artista ("Artista · País").
- **Lista:** cabeçalho com a capa da posição 1, nome do chart, "Atualiza
  toda quinta", **Tocar** e **Aleatório** (somem em Álbuns). A fila é só das
  linhas visíveis que têm áudio, na ordem do chart; enquanto a semana
  carrega ou o cruzamento não terminou, Tocar/Aleatório ficam desligados.
  Linha sem áudio fica na lista, apagada, e é pulada; o ⋯ dela não tem
  "Adicionar à playlist" (o ⋯ continua clicável: a linha apagada não leva
  `aria-disabled`, que passaria para o ⋯). Semana, estilo e visões
  (`Global | Por país | Artistas do mês`) em `ScrollRow`, nada cortado.
- **Menu ⋯:** `ActionSheet` com Adicionar à playlist (o "Salvar em Suas
  Curtidas" fica dentro dela), Abrir no Fórum (`navega: true`) e
  Compartilhar. Cada camada tem a própria entrada no histórico: voltar
  fecha só a de cima e nenhuma entrada sobra. As folhas que não fazem portal
  sozinhas (`AddToPlaylistSheet`, `SocialPostComposer`) vão para o `body`,
  por cima do topo e da barra de baixo.
- **Título sem o artista repetido (só exibição):** Spotify/Apple/YouTube
  trazem "Artista - Música"; a linha e o título do ⋯ mostram só a música
  (`tituloSemArtista` em `src/lib/beta/charts.ts`, sem diferenciar
  maiúsculas; título que é só o prefixo fica como está). Busca,
  `tituloDoChart`, link, posição anterior e álbum do Fórum usam o título cru.
- **Cartão:** desenhado no aparelho (canvas, 1080×1350 no Feed, 1080×1920
  nos Stories, fonte Geist): selo "♛ EMPIRE CHARTS" e nome do chart, capa
  (falhou ou sujou o canvas → degradê), álbum quando o catálogo tem
  (nunca "Single"), posição grande, etiqueta do momento (Nº 1 dourada,
  Estreia, Subiu N, Mantém, Caiu N; sem a semana anterior o número some,
  nunca sai errado), música e artista em caixa alta (o artista repetido no
  começo do título, "Artista - Música" do Spotify/Apple/YouTube, sai do
  título) e "Semana de dd/mm/aaaa". Por país/Paradas: sem Subiu/Caiu, só Nº 1.
  **Recorte seguro do Feed:** o Social mostra a mídia em quadrado
  (`aspect-square` + `object-cover`), que no 1080×1350 corta y 135..1215;
  no Feed todo o bloco (selo, nome do chart, capa menor, textos e rodapé)
  fica dentro desse quadrado (`RECORTE_FEED`, testado). Stories não mudou.
  Sem `ctx.roundRect` (Safari < 16, Firefox < 112) a capa sai com canto reto.
- **Compartilhar:** Feed (4:5) / Stories (9:16) em `ScrollRow`, prévia,
  **Postar no Feed/nos Stories** (fecha a folha e abre o novo post do Social
  com a imagem já enviada pelo mesmo caminho do botão de foto), **Baixar
  imagem** e **Copiar link** (`/charts?tab=<id>&q=<música>`: a lista do Beta
  abre já filtrada; o `q` sai da URL e é usado uma vez só).

## Conferência no navegador

`node scripts/navegador/beta-charts.mjs` (com o wrangler no ar, como em
`beta-casca.mjs`). As respostas de `/api/charts`, `/api/empire-play/playlists`
e `/api/empire-play/tocaveis` vêm de `scripts/navegador/fixtures/charts-beta.json`
(respostas reais de leitura, cortadas; a 3ª linha do Spotify está sem áudio
de propósito); capas recebem um SVG local e o envio de imagem do post é
fingido. Em 360 e 1280 px confere: Ao vivo com o painel, playlist por cima e
voltar fechando só ela; Spotify com cabeçalho, Tocar/Aleatório ligados e só
a linha sem áudio apagada; ⋯ (e o da linha sem áudio sem "Adicionar à
playlist"); Adicionar à playlist, Compartilhar e o composer **por cima** do
topo e da barra de baixo (`elementFromPoint` no topo, na barra e no último
botão da folha); prévia do cartão (`blob:`, 1080×1350 e 1080×1920 ao trocar
para Stories); voltar fechando só a camada de cima em cada uma; nenhuma
entrada órfã (mais um voltar sai para a tela anterior); nenhuma aba ou
pílula cortada. Versão anterior: sem o painel, Ao vivo com Mundo/Por país,
lista sem "Atualiza toda quinta". Prints em `FOTOS/` (os da entrega em
`docs/superpowers/capturas/fase-2/`).

## O que ficou para depois

- **Artistas do mês** (5.5.2 item 6) segue com o `ChartsMonthlyView` de
  hoje dentro do Beta; o visual de lista fica para depois.
- **Compartilhar fora dos Charts** (Catálogo, álbum; cartão com "♛ EMPIRE
  HUB", sem chart e sem posição): o cartão já aceita, mas nenhuma tela fora
  dos Charts abre a folha ainda.
- **Salvar** como item próprio do ⋯: hoje fica dentro de "Adicionar à
  playlist".

## Pendências conhecidas (fase 2)

- **"Copiar link" de Por país/Paradas** abre `?tab=<categoria>&q=` na visão
  Global; se a música não está no Global, aparece "Nenhum resultado".
  Aceito nesta fase.
- **Linha da lista (acessibilidade):** a linha é `div role="button"` com o
  botão ⋯ dentro (interativo aninhado para leitor de tela). Funciona
  (Enter/Espaço só na própria linha); melhorar numa revisão de
  acessibilidade.
- **Versão anterior:** Spotify › Por país (ou Artistas do mês) e depois
  Global 100 / Álbuns / Sales deixa a tela em branco (a visão sobrevive à
  troca de categoria). Corrigido só no Beta; a versão anterior não muda.
