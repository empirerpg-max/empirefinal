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
6b. **Quem monta `TelaPost` (ou qualquer peça que chame `ctx.abrirTikTok`/`ctx.abrirFoto`)
   tem de embrulhar o contexto.** O ctx que a `SocialBeta` cria tem esses dois **vazios**
   (`SocialBeta.tsx:93-94`): quem abre o visualizador é a tela que o monta, com o seu próprio
   estado. `FeedBeta`, `PaginaPerfil` e `FolhaExplorar` fazem isso. Esquecer não dá erro
   nenhum — o botão "Abrir o vídeo em tela cheia" simplesmente não faz nada (foi o que
   aconteceu na folha do Explorar, achado só na revisão de 14/12). Tela nova que mostra post
   trava isso no roteiro, como o bloco `tela-cheia` de `social-explorar.mjs`.
7. **Cores novas** por token, não por classe solta (`bg-white/5` etc.).
8. **Layout largo (tablet/computador)**: tela fixa (`fixed`) usa `left: var(--casca-esquerda)` e `bottom: var(--casca-tela-baixo)`
   (`ESTILO_TELA_FIXA` em `src/components/Lancamento/beta/telaFixa.ts`), nunca `inset-0` puro: a lateral e a barra do player
   ficam visíveis. O conteúdo vai num bloco `data-conteudo-beta` com `mx-auto w-full max-w-[1100px]` e 16 px de margem.
   Todo roteiro de tela nova chama `conferirLayoutLargo(page, { tela })` de `scripts/navegador/layout-largo.mjs` em
   `LARGURAS_LARGAS` (768, 1300, 1893): lateral não coberta, conteúdo ≤ 1104 px centralizado, texto a ≥ 12 px da borda.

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
- **Tirar um parâmetro da URL sem nova entrada** (ex.: o `?acao=` da Gestão,
  `src/routes/empire-play.gestao.index.tsx`): usar
  `window.history.replaceState(window.history.state, "", href)`, com `href` de
  `router.buildLocation(...)`. O state fica inteiro (marcas de camada,
  `__backClose`, `key` e `criar`) e o roteador ouve o `replaceState` (o
  TanStack o intercepta; mesmo padrão da sala da TV). **Não** usar
  `router.navigate({ replace: true, state: (s) => s })` para isso: o replace
  do roteador cria uma `key` nova para a entrada e, como o `location` muda um
  render antes do search da rota, quem usa a `key` para decidir remontar (a
  Gestão) remonta — o editor reabria em laço. Com camada `useHistoryOverlay`
  aberta não troca; tenta de novo depois do popstate que a fecha.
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
| Chamadas da API | `src/lib/api.ts` (`betaEstado`, `betaEscolher`, `betaBoasVindas`, `betaReportar`, `betaListarReportes`, `betaMudarStatus`, `betaConfig`, `betaSalvarConfig`); o token de sessão vai direto no cabeçalho (`authHeaders()`), sem depender do fetch embrulhado do `AuthGate` (instalado depois da 1ª consulta) |
| Telas do jogador | `src/components/Beta/` (`Folha` base, `FaixaVersaoAnterior`, `SeloBeta`, `FolhaBeta`, `FolhaVoltarVersao`, `FolhaReportar`, `BoasVindasBeta`) |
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
| `POST /boas-vindas` | jogador logado | — | `{ ok }`; grava `boas_vindas_em` no id da sessão. No "Vendo como" o app não chama (o admin fechar o popup não marca o jogador visto; ver "Popup de boas-vindas"). 1 escrita no D1, sem ler a config | 401 sem sessão; 405 método errado; 500; 503 |
| `POST /reporte` | jogador logado | `texto` (obrigatório), `tela`, `rota`, `versao`, `printUrl`, `tecnico` | `{ ok, id }` | 400 sem texto; 401; 403 "O Beta test não está aberto para você." (quem não pode ver o Beta; admin sempre pode); 429 "muitos reportes hoje"; 500; 503 |
| `GET /reportes` | admin | `status` (`novo`/`visto`/`resolvido`, opcional), `antesDe` (criado_em, para a próxima página) | `{ ok, reportes }` (20 por página) | 403 "Só o admin."; 500; 503 |
| `POST /reporte/status` | admin | `id`, `status` | `{ ok }` | 400; 403; 404 reporte não encontrado; 500; 503 |
| `GET /config` | admin | — | `{ ok, config }` (lida direto do KV, sem o cache de 60 s) | 403 |
| `POST /config` | admin | `modo`, `convidados` | `{ ok, config }` (convidados já limpos) | 400 "Configuração inválida." (corpo não-objeto ou `modo` ausente/desconhecido; nada é gravado); 403; 503 armazenamento indisponível; 500 |

"Admin" aqui é `requestProvesAdmin` (o mesmo das outras rotas de admin).

## Onde ficam os dados

**D1** (criadas sob demanda por `garantirTabelasBeta` e também no `d1/schema.sql`):

- `beta_jogador`: `jogador_id` (chave), `versao` (`beta`/`anterior`/vazio = nunca escolheu), `boas_vindas_em` (quando o jogador fechou o popup de boas-vindas; `POST /boas-vindas`), `atualizado_em`.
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

## Popup de boas-vindas (fase 1c)

- `src/components/Beta/BoasVindasBeta.tsx`, montado na raiz (`__root.tsx`) só no Beta. Abre sozinho quando `mostrarBoasVindas(estado, carregado)` (`regras.ts`): estado já confirmado pelo servidor, versão beta e `boasVindasVistas: false`. Uma vez por jogador.
- Conteúdo do protótipo (bloco `data-oque-mudou`): o que é o Beta, "onde ficou cada coisa" (só o que o Beta já tem; "Playlists ao vivo › Charts › Ao vivo" entra na fase 2) e as saídas `acoesBoasVindas(estado, revisao)`: "Ver o tutorial", "Começar no Beta" e, só com `podeVoltar` e fora da revisão, "Prefiro a versão anterior" (troca no mesmo toque para `FolhaVoltarVersao`).
- Qualquer saída (botões, voltar, ✕, fundo, Esc) chama `useBeta().marcarBoasVindas()`: `boasVindasVistas: true` no cache e no aparelho na hora, depois `POST /api/beta/boas-vindas` (em `IGNORADOS`). Se o POST falhar, o popup não reabre nesta sessão; na próxima abertura o servidor decide.
- **"Vendo como"** (admin simulando um jogador): o popup abre para o admin conferir, mas fechar **não** marca o jogador visto: sem POST e sem gravar no estado guardado dele; a marca fica só na sessão da aba (`sessionStorage`, chave `empireBetaBoasVindasVendoComo`, por jogador), então não reabre ao trocar de tela nem ao recarregar. Quem decide é o aparelho (`isImpersonating()` + `marcacaoBoasVindas`, `cliente.ts`): o servidor não sabe que é o admin, porque o token é o do jogador e o heartbeat o reemite sem marca nenhuma. Roteiro: passo "Vendo como" da parte `boasvindas`.
- Revisão: `window.dispatchEvent(new Event(EVENTO_ABRIR_BOAS_VINDAS))` (`"empire:abrir-boas-vindas"`) reabre sem marcar e sem "Prefiro…" (link "Ver de novo o que mudou" do Como usar).
- Popups diários (VMA, votação, festival): regra pura `segurarPopupsDiarios` (`regras.ts`). Não são desenhados, no Beta, enquanto as boas-vindas (ou a folha de voltar aberta por elas) estão na tela ou vão abrir nesta montagem. Enquanto o estado do Beta não chegou do servidor (`useBeta().confirmando`), esperam só se o estado guardado no aparelho já diz que o jogador vê o Beta, e no máximo `ESPERA_MAX_POPUPS_MS` (1,5 s); quem nunca viu o Beta não espera nada. O estado deles continua e eles aparecem depois, iguais aos de hoje. Nunca dois juntos; voltar fecha só o de cima.
- Roteiro: `SO=boasvindas node scripts/navegador/casca-1c.mjs`; capturas: cena `boas-vindas` do `lado-a-lado.mjs`.

## Pendências conhecidas (fase 1a)

- O botão "Voltar" compartilhado (`BackButton`) tem 24 px de altura (abaixo de 40 px); componente fora desta fase.
- (Resolvidos: a casca nova veio na 1b; o "Como usar" do selo leva ao tutorial novo desde a 1c.)

---

# Casca nova (fase 1b, 2026-12-01)

Quem está na versão **beta** abre o app com a casca nova: topo (logo + selo,
lupa, ＋, sino, foto), barra de 5 abas / trilho / barra lateral, folha
**Criar**, **Meu Império** em `/perfil`, fileiras de seção do Início e do
Social › Imprensa, faixa **Vendo como**, fonte Geist e movimento (spec 6.23).
Quem está na versão **anterior** (inclui jogador comum com a chave desligada)
vê o app de hoje; as únicas mudanças que valem para as duas são o 404 em
português e os textos sem "Telegram".

Spec: 5.1, 5.2, 5.7.1, 5.8, 6.10, 6.13, 6.17, 6.18, 6.20–6.21, 6.23. Plano:
`docs/superpowers/plans/2026-11-30-fase-1b-casca-nova-beta.md`. Protótipo (a
referência visual, "máxima fidelidade"):
`docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`.

## Mapa dos arquivos

| Arquivo | O que faz |
|---|---|
| `src/routes/__root.tsx` | escolhe a casca pela `estado.versao` do `useBeta()`; põe as variáveis (`varsDaCasca`) no contêiner raiz; `#app-scroll`, `<FileiraSecao />` (só Beta), `<Outlet />`, players e modais globais são os mesmos nas duas |
| `src/components/Casca/CascaAnterior.tsx` | o JSX de hoje (topo, ☰, `BottomNav`) movido sem mudança |
| `src/components/Casca/CascaBeta.tsx` | monta `TopoBeta` (ou o cabeçalho da tela empilhada "‹ tela anterior · Meu Império"), `FaixaVendoComo`, `NavBeta` (por tamanho), `FolhaCriar`, `PuxarParaAtualizar`; carregada sob demanda (`React.lazy` na raiz): quem está na versão anterior não baixa |
| `src/components/Casca/TopoBeta.tsx` | topo: [logo][EMPIRE HUB][BETA] · [lupa][＋][sino][foto]; no computador [BETA] · [campo de busca] · [sino][foto] |
| `src/components/Casca/NavBeta.tsx` | `BarraAbas` (celular), `TrilhoLateral` (tablet, 92 px), `BarraLateral` (computador, 240 px, com Criar, Sua biblioteca e Meu Império); memória por aba e "tocar na ativa sobe ao topo" |
| `src/components/Casca/FolhaCriar.tsx` | folha Criar: 6 principais, "Editar meus lançamentos", subfolhas Novo álbum / Pre-save, "Mais opções" (10 + 3 só admin); no computador, painel alto (até 1 rem do topo) |
| `src/components/Casca/IconeProto.tsx` | ícones do protótipo (traço a traço, `const I`) usados no Criar |
| `src/components/Casca/FileiraSecao.tsx` | fileira Início (Para você · Empire TV · Turnês) e Social (Feed … Config · Imprensa, só em `/acervo`) |
| `src/components/Casca/FaixaVendoComo.tsx` | faixa "Vendo como @usuario · Voltar a ser admin" (6.18) |
| `src/components/Casca/PuxarParaAtualizar.tsx` | puxar para atualizar no `#app-scroll` (U12), celular e tablet; em Charts/TV vale com a rolagem interna no topo |
| `src/components/Casca/FotoJogador.tsx`, `aneis.ts` | foto do jogador (cascata sized → raw → iniciais) e classes dos botões do topo (alvo 44 px, círculo 36 px) |
| `src/components/MeuImperio/*` | Meu Império: `Cabecalho`, `CartaoNivelBeta`, `MeusArtistas`, `Grupo`/`LinhaImperio`, `Biblioteca` (no Beta: linhas Salvos/Minhas playlists que abrem a lista numa folha), `AdminBloco`, `sair.ts`; `MeuImperio.tsx` é carregado sob demanda pelo `/perfil` (esqueleto enquanto carrega) |
| `src/lib/casca/abas.ts` | puro: `ABAS_CASCA`, `abaDaRota`, `fileiraDaRota`, `paginaEmpilhada`, `rotuloVoltar`, `tamanhoCasca`, `mostrarVendoComo`, `varsDaCasca`, `ALTURA_FILEIRA_PX`, `ALTURA_MINI_PLAYER_PX`, `EVENTO_VENDO_COMO` |
| `src/lib/casca/criar.ts` | puro: itens, rótulos/ícones do protótipo e destinos do Criar, `lerAcaoGestao`, `chaveGestao`, `stateCriar`, `proximoCarimbo`, `itensMais` |
| `src/lib/casca/fileiras.ts`, `memoriaAbas.ts`, `puxar.ts`, `arrasto.ts`, `iniciais.ts` | puro: itens das fileiras, memória por aba, puxar, arrastar a folha, iniciais |
| `src/hooks/useTamanhoCasca.ts` | `ResizeObserver` → `tamanhoCasca` (celular ≤ 699, tablet 700–999, computador ≥ 1000, pela largura do contêiner) |
| `src/hooks/useCarimboCriar.ts` | carimbo dos atalhos do Criar (abaixo) |
| `src/lib/movimento.ts`, `src/hooks/useMovimento.ts`, `src/hooks/useTrocaDeTela.ts`, `src/components/Movimento/TextoTroca.tsx` | movimento (abaixo) |

## Variáveis CSS e classes

`varsDaCasca(versao, tamanho, …)` devolve as variáveis que a raiz põe no
contêiner. Na versão anterior os valores são **exatamente os de hoje**.

| Variável | Anterior | Beta |
|---|---|---|
| `--casca-topo` (folga em cima do conteúdo) | `calc(4rem + safe-top)` (+ 32 px com a faixa "Versão anterior") | `calc(3.5rem + safe-top)` (+ 32 px com "Vendo como") |
| `--casca-baixo` (onde os players flutuantes se apoiam) | `5rem` | celular com a barra `calc(3.5rem + safe-bottom)`; tablet/computador e tela empilhada no celular `calc(0.75rem + safe-bottom)` (o mini player flutua 12 px acima da borda) |
| `--casca-rodape` (folga embaixo do conteúdo) | `6rem` | `calc(var(--casca-baixo) + 1rem)`; com faixa no mini player `calc(var(--casca-baixo) + 82px + 1rem)` (74 px do player + 8 de folga) |
| `--casca-esquerda` (trilho/barra lateral) | `0px` | celular `0px`, tablet `92px`, computador `240px` |
| `--casca-tela-topo` / `--casca-tela-baixo` (telas fixas: Charts, TV, painel do sino, busca) | `calc(4rem + safe-top)` / `calc(4rem + safe-bottom)` | o mesmo topo do Beta / celular com a barra `var(--casca-baixo)`, senão `0px`; com faixa no mini player `calc(var(--casca-baixo) + 82px)` |
| `--casca-folha-esquerda` (no `<html>`, folhas centralizadas no conteúdo) | — | largura da lateral no tablet/computador |

- Topo do Beta (botões, selo, foto, sino) medido em **px**, não rem: com o
  texto do sistema a 130% o topo ainda cabe em 320 px. Os rótulos da barra de
  baixo também são px (`clamp(10px, 2,9vw, 11,5px)`).
- Sino no Beta (Task 15, fase 1d): o toque NAVEGA para `/notificacoes` (tela
  empilhada com ‹, `NotificacoesBeta`); o painel flutuante é só da versão
  anterior. Mesma tela abre pela linha Meu Império › Notificações. Tocar numa
  notificação abre o destino (`destinoDaNotificacao`, os mesmos do painel
  antigo) e marca TODAS como lidas (o servidor não marca uma só); voltar =
  destino → lista → tela de antes. "Configurar" é uma `Folha` (push +
  preferências, `usePreferenciasNotificacoes`, o mesmo código do painel
  antigo). Leituras e ações vivem em `src/lib/notificacoes.ts`; o sino lê a
  cada 60 s (como sempre) e a tela só confirma com 1 leitura ao abrir; o
  cartão "Ao vivo" usa a grade do cache do Início (`opcoesGradeTV`).
- Modal "Gerenciar Artistas" no Beta: `useHistoryOverlay(beta && showLinkModal, …)`
  na raiz — fechar pelo ✕ libera a entrada na hora.
- Tela empilhada: o rótulo do "‹" é a tela da entrada do histórico para onde
  ele volta (`__TSR_index` − 1, mapa `lembrarTela`/`telaAntes` guardado na
  sessão), não a última tela vista. Sem tela antes no app: "‹ Início" (vai ao
  Início); tela antes desconhecida: "‹ Voltar".
- `CascaBeta` começa a baixar junto com a raiz quando o estado guardado do
  jogador já é Beta (sem faixas vazias no 1º desenho); na versão anterior
  nunca é pedido (o roteiro confere).
- `ALTURA_FILEIRA_PX = 66` (`abas.ts`): altura da `FileiraSecao`; a TV soma
  esse valor ao topo da tela fixa só quando a fileira aparece
  (`fileiraDaRota` = "inicio"; com `?sala=` não).
- `varsDaCasca(versao, tamanho, comFaixa, vendoComo, comPlayer, empilhada)`:
  `comPlayer` vem do `ReservaPlayer` da raiz (só a troca de "tem faixa", não
  o tempo tocando); `empilhada` = `paginaEmpilhada(pathname)` (`/perfil`,
  "Meu Império", e `/tutorial`, "Como usar"). Na versão anterior os dois não mudam nada.
- `html.casca-beta` (+ `.casca-beta` no contêiner raiz): Geist 400–700,
  `--casca-tela-topo` dos portais e cursor de mãozinha nos botões da casca.
  `html.casca-vendo-como`: desce o `--casca-tela-topo` dos portais 32 px.
- Tablet e computador: folhas centralizadas, até 560 px; conteúdo até ~1100 px.

## Nada remonta na troca de versão

Trocar beta ⇄ anterior (selo › Voltar para a versão anterior, ou a faixa ›
Ir para o Beta test) troca **só a moldura** (`CascaAnterior` ⇄ `CascaBeta`,
esta num `<Suspense fallback={null}>` só em volta da moldura: na primeira
troca a moldura nova aparece quando o pedaço chega, o conteúdo não pisca).
O `#app-scroll`, o `<Outlet />`, `GlobalPersistentPlayers`, `TvMiniPlayer`
e os modais globais ficam montados: a música continua tocando, a URL é a
mesma e o texto digitado num campo da tela continua lá (conferido no
roteiro, parte "Troca de versão": mesmo `<audio>`, `paused === false`,
"rascunho" no campo do Fórum, sem recarregar).

## Criar: destinos, `?acao=`, `?aba=`, `?novo=` e o carimbo

| Item | Destino |
|---|---|
| Nova música / Novo vídeo | `/empire-play/gestao?tab=musica` / `?tab=video` — **no Beta, abrem as telas NOVAS** (`TelaNovaMusica.tsx`, fase 8 entrega 1; `TelaNovoVideo.tsx`, entrega 2), sem `?acao=`; com `?acao=editar` o vídeo continua na Gestão de hoje (o editor mora lá) |
| Novo álbum › Registrar novo / Substituir nos Charts / Retroativo | `?tab=album` / `?tab=album&acao=substituir` / `?tab=album&acao=retroativo` — **no Beta, abrem as telas NOVAS** (`TelaNovoAlbum.tsx`; `TelaSubstituirAlbum.tsx` para `substituir`; o retroativo é o "Novo álbum" com a opção ligada). A `key` da tela leva o `?acao=`: sem isso, tocar em "Retroativo" estando em "Novo álbum" não fazia nada (mesma instância, e o retroativo é lido só ao montar) |
| Pre-save › Nova campanha / Minhas campanhas | `/empire-play/gestao-presave?aba=nova` / `?aba=minhas` |
| Post no Social | `/social?novo=1` (abre o "Lançar Hype"; sem perfil, avisa "Crie ou vincule um perfil…") |
| Painel de entrada da Gestão | `/empire-play/gestao` sem `tab` — **no Beta, abre `TelaGestaoInicio.tsx`** (entrega 2) |
| Faixa de álbum | `/empire-play/gestao?acao=faixa-album` |
| Editar meus lançamentos · Sincronizar letra | `?acao=editar` (o editor é uma camada: 2 voltar até a origem) |
| Material antigo | `/empire-play/gestao/album-antigo` |
| Performance Award | `?acao=performance` |
| Notícia (News) · Revista · Entrevista | `/social?aba=News` · `/acervo` · `/acervo?aba=entrevistas` |
| Nova turnê · Nova playlist | `/acoes/tour` · `/empire-play/playlists/nova` |
| Novo artista | abre o modal "Gerenciar Artistas" (sem mudar de rota; no Beta com entrada no histórico: voltar fecha só ele) |
| Cinema (em breve) | rótulo do protótipo; o toque não faz nada (`aria-disabled`) |
| Só admin: Banners · Grade da TV · Painel do catálogo | `?acao=banners` · `?acao=empiretv` · `?acao=empiretv` |

**Por que cinco telas mudaram e o resto da Gestão não.** A Gestão de hoje
(`src/components/EmpirePlay/Gestao.tsx`, 3.444 linhas) é uma tela só com três abas E os modais de
quase todos os atalhos do Criar (editar, faixa-album, performance, banners, empiretv). O desvio do
Beta é um `if` na rota (`src/routes/empire-play.gestao.index.tsx`), depois de todos os hooks, e
a decisão de QUAL tela abrir mora num módulo testado (`src/lib/casca/telaGestao.ts`), não na rota.
Mudaram de tela: **Nova música** (entrega 1), **Novo vídeo**, **Novo álbum** (com o Retroativo),
**Substituir nos Charts** e o **painel de entrada** (entrega 2). Continuam na Gestão de hoje
`?acao=editar`, `faixa-album`, `performance`, `banners` e `empiretv`: mandá-los para uma tela nova
quebraria o menu Criar. A versão anterior nunca chega nesse `if`. A exceção está escrita na
catraca `original-intocado`. `Gestao.tsx` tem 0 linhas de diff contra o main; o que as telas
novas compartilham com ela foi **copiado** para `src/lib/gestao/` (com testes que conferem que não
divergiram), nunca extraído de lá.

**Texto em pílula: duas regras, para dois casos.** Em fileira rolável (`ScrollRow`) a regra é
`shrink-0` com padding real e **sem truncar**: a pílula tem a largura do próprio texto e a fileira
rola. O `min-w-0` + `truncate` é para **botão que divide espaço num container apertado** (flex/grid
de largura fixa), não para pílula de `ScrollRow` — ali o `truncate` não faz nada, porque o pai já é
`shrink-0 whitespace-nowrap`. As duas regras do `CLAUDE.md` existem e são para casos diferentes.

- Rótulos e ícones são os do protótipo (`openCreate`): foguete no Pre-save,
  caneta no Post e no Editar, disco na Faixa de álbum, ingresso na Nova turnê
  etc. (`IconeProto`); os blocos não têm "›" (as subfolhas abrem igual).
- A `key` da Gestão é `chaveGestao(acao, carimbo)`: trocar só o `?tab=` (ex.:
  a aba "Gestão" do Catálogo) não remonta a tela (vale para as duas versões).
  Voltar para uma entrada mais antiga com a mesma URL (`voltouAntes`) fecha os
  modais Faixa de álbum / Performance.
- `?acao=` é lido por `lerAcaoGestao` (`editar`, `faixa-album`,
  `performance`, `banners`, `empiretv`, `substituir`, `retroativo`); valor
  desconhecido é ignorado (abre a Gestão normal). `?tab=` explícito vence o
  `?acao=`; `banners`/`empiretv` só para admin.
- **Carimbo** (`stateCriar` + `useCarimboCriar`): cada toque num item navega
  com `state.criar = Date.now()`, então o router empurra uma entrada nova
  mesmo com a URL igual e a tela reaplica o atalho (ex.: "Post no Social" estando
  em `/social?novo=1` reabre o composer). Voltar para uma entrada com carimbo
  mais antigo (`voltouAntes`) não reaplica. As marcas de camadas
  (`__overlays` etc.) nunca são copiadas para a entrada nova.
- A folha fecha com ✕, Esc, voltar e arrastando para baixo (80 px ou
  peteleco); item que navega usa `fechar(depois)`, então 1 voltar leva à tela
  de origem sem folha.

## Movimento (spec 6.23)

Tokens em `src/lib/movimento.ts` (testados em `scripts/casca-movimento.test.ts`):
`DURACAO` (micro 0,12 s · rápido 0,18 · folha 0,26 · tela 0,3 · fundo 0,6),
`CURVA_SAIDA`, `MOLA` (sem quique), `CASCATA`/`CASCATA_MAX`,
`ESCALA_TOQUE` 0,97 (`CLASSE_TOQUE`), entrada com desfoque 8 px e escala
0,96, saída = entrada × 0,7, "reduzir movimento" = só opacidade (0,15 s).
`useMovimento()` dá as variantes já com o "reduzir"; `useTrocaDeTela`
anima **só a opacidade** do wrapper do `<Outlet />` (nunca `filter`/`transform`,
que prenderiam o `position: fixed` de Charts/TV); `TextoTroca` troca texto no
lugar. Folhas entram em 0,18–0,3 s e saem mais rápido.

**`TextoTroca` e o `quebra` (fase 5, 14/12).** Por padrão ele anima a largura
até a do texto novo, e para isso o texto fica numa linha só — quem não cabe é
cortado com "…". Em título de folha isso reprova a auditoria em 320 px (ex.:
"Você está no Beta test"), porque **texto cortado não é aceitável**. Passe
`quebra` nesses casos: a largura deixa de animar (animar largura exige uma
linha só), o texto ocupa mais de uma linha e o cross-fade continua igual. O
cabeçalho da `Folha` do Beta já usa `quebra`; qualquer texto que o dono vá ler
por inteiro (título, rótulo de linha de menu) deve usar. Em barra de tabs a
resposta continua sendo a fileira rolável, não `quebra`.

## Como testar

```bash
bun test scripts/beta-*.test.ts scripts/casca-*.test.ts
bash scripts/rodar-testes-isolados.sh
bunx tsc --noEmit -p .        # base: 1 erro antigo em adminAlbunsD1Controller.ts
bun run build
bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799   # outro terminal
node scripts/navegador/casca-beta.mjs        # toda a casca (FOTOS=pasta DSF=2 para capturas; SO=parte para rodar só umas — a tabela vai para casca-beta-resultado-parcial.md)
node scripts/navegador/casca-movimento.mjs   # tempos do movimento (SEMVIDEO=1 sem vídeo)
node scripts/navegador/beta-test-base.mjs && node scripts/navegador/beta-fileiras.mjs && node scripts/navegador/beta-pecas.mjs
```

`casca-beta.mjs` clica em toda entrada da casca e confere URL, nenhuma tela de
erro/404, 0 erro de console e tela com conteúdo: versão anterior (☰, barra de
hoje, `/`, `/perfil`, `/social`, `/acervo`, `/charts`), medidas em 320, 360,
390, 768, 1300 e 390 px com texto a 130% (sem rolagem lateral, nada
sobreposto, alvos ≥ 44 px, nenhum texto cortado nas fileiras), aba certa em
cada rota, Criar inteiro (admin e jogador), Meu Império inteiro, barra
lateral, topo e fileiras, links diretos (`?tab=`/`?id=`/`?postId=`/`?acao=`
desconhecido, `/social?postId=` abrindo o post, `/tv?sala=` com a tela
abaixo da fileira), Vendo como (inclusive tocar em "Voltar a ser admin", e a
cópia do login ilegível), sino (número, "9+", abrir a tela Notificações, voltar,
tocar numa notificação), a troca de versão com música e texto, o mini player
sem cobrir o conteúdo (390/768/1300) e o puxar para atualizar (celular,
tablet, Charts; não no computador nem num item de fileira). Os erros de
console "ERR_FAILED" só são ignorados quando vêm de um host de fora (os
bloqueados). A tabela vai para
`scripts/navegador/saida/casca-beta-resultado.md` (a única coisa de `saida/`
que vai para o git) e um print por falha para `saida/falhas/`.

## Pendências conhecidas (fase 1b)

A 1c resolveu: Premiações (pílula e "Abrir Premiações"), Para você, boas-vindas, tutorial novo, aviso "onde ficou", barra de player de ponta a ponta, tocar na aba ativa em Charts/TV, folha que inclina, Notificações sem login, "Post no Social" em News, botões flutuantes e barra do álbum, tela empilhada que desliza (ver "Fase 1c"). Continuam:
- A fileira do Início tem largura máxima de 1100 px e a TV ocupa a largura toda no computador (fase **1d**, sala/TV).
- `PuxarParaAtualizar` lê `getComputedStyle` de cada ancestral no começo do gesto.
- Rolagem: `/empire-play` rolado → `/` pode chegar com `scrollTop` 448 (igual na versão anterior).
- Social › "Imprensa" (fileira) a 390 px: às vezes o roteador registra `TypeError … '_nonReactive'` no console (a tela abre certa). É corrida interna do roteador entre o pré-carregamento por intenção (`defaultPreload: "intent"`, 30 ms, disparado pelo "passar por cima" do roteiro) e a navegação do clique; intermitente, com ou sem post no feed, e não vem da casca — investigar na fase do Social/roteador.
- Criar no computador com janela baixa (≈ 750 px): o painel alto chega a 1 rem do topo e "Painel do catálogo" pede um pouco de rolagem dentro dele (no protótipo, com a mesma altura, o cabeçalho do painel passa do topo).
- Primeira pintura do Beta pode mostrar Inter por um instante antes da classe `casca-beta`.

Diferenças da casca em relação ao protótipo que continuam (capturas lado a lado da Task 9, 390 e 1300 px):
- Meu Império: já é a tela empilhada do protótipo ("‹ tela anterior | Meu Império", sem o topo; no celular sem a barra de baixo; trilho/barra lateral no tablet/computador), na mesma URL `/perfil`, com a Biblioteca em duas linhas (Salvos · N faixas, Minhas playlists · N) antes de Premiações. Linhas de apoio dinâmicas com dados que o app já lê: "1 leilão em andamento", "Indicar ao {premiação} · Aberto até …", "Votação · {premiação} · Aberto até …", festival "Aberto até {prazo}", "N pendente(s)" no Performance Award. Desde a 1c também o nome do festival (`FESTIVAL_NOME`), "N categorias" da votação e a 1ª linha "Abrir Premiações". "Aparência" é fase 5 e a linha "Beta test" do grupo App do protótipo não entrou (o selo BETA fica no topo das outras telas).
- Criar: rótulos, ícones e blocos sem "›" iguais ao protótipo; no computador é o painel alto (vai até 1 rem do topo, "Só admin" à vista sem rolar). O protótipo deixa o cabeçalho do painel passar do topo da moldura (efeito da altura da moldura dele); o app não corta.
- Sino: número no lugar do ponto vermelho (decisão do usuário); o selo fica ~4 px deslocado em relação ao ponto do protótipo.
- Nome "EMPIRE HUB" no topo só a partir de 420 px de topo (o protótipo mostra a partir de 370; regra aprovada para não empurrar a foto).

Para as telas (fases 2–5) — vistos na auditoria da Task 9, são do interior das telas, não da casca:
- Início: "Nenhum lançamento recente…"/"Nenhum evento agendado…" com 3,34:1 (texto 12 px a 60 % de opacidade; AA pede 4,5:1) e o rodapé "EMPIRE HUB • EST. 2026" com 2,06:1; dois "VER TUDO" com o mesmo peso de ação principal.
- Peso: 83–85 % do texto visível na primeira tela é 700 ou mais (títulos 600 sem itálico/caixa alta vêm com cada tela, 6.17); Charts ainda força Fjalla no Beta (fase 2).
- Telas sem estado vazio útil com a API vazia (ex.: TV "O catálogo ainda não chegou").
- `BackButton` compartilhado com 24 px de altura.

Para a fase **6**:
- O modal "Identidade Imperial" da raiz (`__root.tsx`, aberto por `window.setShowIdModal`) ainda existe: nesta fase só o placeholder virou "DIGITE SEU ID" (sem "Telegram"). Remover o modal e quem chama `setShowIdModal`.
- "Telegram" ainda aparece em mensagens de erro do proxy de vídeo (`src/server.ts`), que o jogador pode ver.

Outras:
- Fonte Geist (`@fontsource-variable/geist`, `.casca-beta` em `styles.css`): sem `<link rel="preload">` do woff2 latino, para não gastar banda de quem está na versão anterior; o `font-display: swap` do pacote cobre o carregamento.
- O anel de foco da casca é o padrão do navegador (`outline: auto`; no Chromium, branco de 2 px, bem visível sobre o fundo escuro); não há anel próprio desenhado.

---

# Fase 1c (2026-12-02): Para você, Premiações, boas-vindas, tutorial e player

Quem está no **Beta** passa a ter o Início › **Para você** do protótipo, a
pílula **Premiações** (`/?aba=premiacoes`), o popup de **boas-vindas** com
"onde ficou cada coisa", o **Como usar** novo (tela empilhada, 13 temas com
atalhos "Abrir …"), o **player** do protótipo (mini flutuante no celular e no
tablet, barra de ponta a ponta no computador, "Tocando agora", ⋯ da faixa e
equalizador), o **Ponto** como tela empilhada e as pendências da 1b (abaixo).
A versão anterior continua **idêntica** (byte a byte no `<body>` e pixel a
pixel; conferido com `anterior-igual.mjs`).

Spec: 5.1, 5.2, 5.8, 6.6, 6.8, 6.10–6.14, 6.23, U8, U9, U11, U12. Plano:
`docs/superpowers/plans/2026-12-01-fase-1c-beta.md`. Roteiro:
`scripts/navegador/casca-1c.mjs` (tabela em
`scripts/navegador/saida/casca-1c-resultado.md`).

## Mapa dos arquivos

| Arquivo | O que faz |
|---|---|
| `src/routes/index.tsx` | no Beta: `ParaVoce` sem `?aba`, `PremiacoesInicio` com `?aba=premiacoes` (os dois sob demanda); na versão anterior, sempre o `Index` de hoje (JSX igual; regras extraídas para `src/lib/inicio/leituras.ts` e `plataformas.ts`) |
| `src/components/Inicio/ParaVoce.tsx` | "Olá, {nome}" e as seções na ordem de `ordemParaVoce`, cada uma `data-secao`/`data-estado`, cascata pela posição fixa |
| `src/components/Inicio/Secao.tsx`, `Prateleira.tsx`, `PrateleiraBanners.tsx`, `FaixaAoVivo.tsx`, `ListaPraFazer.tsx`, `CronometroSemana.tsx` | título de seção (`.h2`), prateleira (`ScrollRow setas="largo"`, `Cartao`, esqueletos, `Vazio`), banners Spotlight + Pre-save, faixa Ao vivo, linhas `.todo`/`.row` (`Linha`), faixa da semana com cronômetro |
| `src/components/Inicio/PremiacoesInicio.tsx`, `src/components/Premiacoes/PosterAward.tsx` | aba Premiações: Abertas agora, Awards (4 pôsteres + "Ver todos" → `/awards`), Seus prêmios ("Registrar prêmios já ganhos" → `/premiacoes`) |
| `src/hooks/useDadosInicio.ts` | leituras do Início (abaixo): `useDadosInicio`, `useAbertasAgora`, `useAbertasAgoraComEstado` (mesmas chaves no Meu Império) |
| `src/lib/inicio/praFazer.ts`, `aoVivo.ts`, `ordem.ts`, `leituras.ts`, `plataformas.ts`, `degrades.ts` | puro: `montarPraFazer` (8 fontes), `abertasAgora`, `programaAoVivo`/`formatarEspectadores`, `ordemParaVoce`, regras de posts/acervo/eventos, plataformas e degradês do protótipo |
| `src/lib/semana.ts`, `src/lib/relogio.ts` | semana Empire (UTC-3, `TEXTO_FECHA_SEMANA`) e hora do servidor (cabeçalho `Date` das respostas `/api/`, diferença só em memória) |
| `src/lib/artistas/pendenciasPerfil.ts`, `src/lib/presave/missoes.ts` | "Complete o perfil" e as missões do pre-save, extraídos (mesmo DOM na Gestão) |
| `src/components/Beta/BoasVindasBeta.tsx` | popup de boas-vindas (ver "Popup de boas-vindas", acima) |
| `src/components/Tutorial/TutorialBeta.tsx`, `src/lib/tutorial/md.ts`, `atalhos.ts`, `estado.ts` | Como usar do Beta: lê `docs/tutorial/tutorial-beta-test.md` e `tutorial-versao-anterior.md` (`?raw`), atalhos dos 13 temas, imagens `public/tutorial/{beta,anterior}/*.webp`, estado (versão escolhida, temas abertos, rolagem) por entrada |
| `src/components/Player/MiniPlayerBeta.tsx`, `PlayerExpandidoBeta.tsx`, `MenuFaixa.tsx`, `Equalizador.tsx`, `src/lib/player/layout.ts` | player do Beta (desenho só; `<audio>` e o contêiner do YouTube continuam no mesmo lugar do `MusicPlayer`) |
| `src/components/Premiacoes/AwardsBeta.tsx`, `src/routes/awards.index.tsx`, `src/routes/awards.$nome.tsx` | Awards empilhados (abaixo): vitrine do Beta e detalhe de hoje dentro da casca empilhada; `AwardsAnterior` = a vitrine de hoje |
| `src/components/Ponto/PontoInicioBeta.tsx`, `src/lib/ponto/resumo.ts` | início do Ponto no Beta (cartão "Semana da divulgação", 3 linhas) e a regra do saldo |
| `src/components/Casca/EntradaEmpilhada.tsx` | deslize da direita da tela empilhada (`/perfil`, `/tutorial`, `/ponto`, `/awards`, `/awards/$nome`) |
| `src/lib/casca/telasPorEntrada.ts`, `src/hooks/useVoltarPara.ts` | tela por entrada do histórico (sessionStorage) e "Voltar" de subtela que volta uma entrada |
| `src/lib/casca/abas.ts`, `fileiras.ts`, `criar.ts`, `arrasto.ts` | `paginaEmpilhada` (`/perfil`, `/tutorial`, `/ponto`, `/awards`, `/awards/$nome`), `destinoSemAnterior`, `fileiraDaRota`, `varsDaCasca` com o player, `itemSelecionado(f, pathname, search)`, `proximaAbaInicio`/`ehDeslizeLateral`, `buscaSemAcao`/`atalhoGestao`, `EVENTO_ABRIR_CRIAR`, `inclinacaoPorVelocidade` |
| `backend/src/controllers/betaController.ts`, `festivaisController.ts`, `marketController.ts` | `POST /api/beta/boas-vindas`; `FESTIVAL_NOME` no GET da inscrição; semana do Market por `src/lib/semana.ts` |

## Leituras e tempos do Início (e por que nenhuma repete sozinha)

- Cada fonte é uma consulta própria do React Query, chave `["inicio", fonte, jogadorId]` (as dependentes somam o id do award ou os nomes). Uma fonte que falha vira `null` e só a seção dela mostra o erro (`LoadErrorState` compacto, "Tentar de novo" relê só ela); as outras aparecem.
- Tempos: tudo com `opcoesConsulta("catalogo")` (5 min, sem reler no foco), menos a faixa **Ao vivo** com `opcoesConsulta("aoVivo")` (30 s, relê ao voltar à tela). Todas `retry: false`.
- **Nenhuma tem `refetchInterval`**: o Início é a tela mais aberta do app, e uma releitura periódica por pessoa estouraria o plano gratuito (orçamento em `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`). Dado novo chega ao abrir/voltar à tela depois do tempo, ao puxar para atualizar ou no "Tentar de novo".
- Fontes do "Pra fazer hoje": turnê (`/api/turnes/missoes`), pre-save (`/api/presave/minhas-campanhas`), Performance Award (`/api/premiacoes/performance/pendentes`), "Complete o perfil" (`/api/artistas/perfil` por artista), Ponto (`/api/ponto`), indicar/votação (`/api/premiacoes/{indicar,votacao}/awards`; `minhas` e `categorias` só com um award aberto) e festival (`/api/festivais/inscricao`). **Nunca** `/popup-status` (marca "exibido hoje").
- `/api/tv/programas` é lido uma vez para o Ao vivo e para Próximos eventos. Indicação, votação e festival usam as mesmas chaves no Meu Império (sem leitura a mais).
- `CronometroSemana` atualiza a cada 1 s só com a aba visível, pela hora do servidor (`agoraServidor`), sem pedir nada à rede.
- Ordem das seções (U8, `ordemParaVoce`): banners, Ao vivo, semana, Pra fazer, Meus artistas, Lançamentos, Global 100, Top por plataforma, Próximos eventos, ticker, No Social agora, Da Imprensa. O `homeFlags` do admin liga/desliga cada uma; uma **ordem personalizada** salva pelo admin vale como **rotação** sobre as vagas de U8: a chave na posição *i* da ordem salva ocupa a vaga de U8 da chave que estava na posição *i* da ordem padrão (ex.: ordem salva começando por `billboard` põe o Global 100 na 3ª vaga). A regra está isolada em `src/lib/inicio/ordem.ts`.

## `POST /api/beta/boas-vindas`

Marca `boas_vindas_em` do jogador (1 escrita, sem ler a config). 401 sem sessão, 503 sem banco, 405 para outro método. No "Vendo como" o app não chama este POST (o servidor não distingue o admin do jogador visto: o token é o do jogador), então nem o jogador visto nem o admin são marcados. O caminho está em `IGNORADOS` (`coletor.ts`). Detalhes do popup: seção "Popup de boas-vindas", acima.

**Reabrir o "o que mudou":** link **"Ver de novo o que mudou"** no topo do Como usar do Beta, que dispara `EVENTO_ABRIR_BOAS_VINDAS` (`"empire:abrir-boas-vindas"`): abre em revisão, sem "Prefiro a versão anterior" e sem POST. Qualquer tela pode reabrir com `window.dispatchEvent(new Event("empire:abrir-boas-vindas"))`.

## Como atualizar o tutorial

1. Editar `docs/tutorial/tutorial-beta-test.md` (Beta) ou `tutorial-versao-anterior.md` (alternância "Versão anterior" dentro do tutorial do Beta). `## ` = tema, `### ` = subtítulo, `- `/`1. ` = itens, `> ` = caixa "Importante", `**x**`/`*x*`. O texto conta **só o que o Beta tem hoje**; cada fase que muda uma tela atualiza o seu tema (P4).
2. Os 13 temas casam pela ordem com `ATALHOS_TUTORIAL` e `IMAGENS_TUTORIAL` (`src/lib/tutorial/atalhos.ts`). Tema novo = atalho e imagem novos lá.
3. Tela mostrada no tutorial mudou: `bun run build`, wrangler na :8799 e `node scripts/navegador/tutorial-capturas.mjs` (ou `SO=criar,beta`). Grava `public/tutorial/{beta,anterior}/*.webp` (480 px, q70, cada uma ≤ 60 KB, total < 1 MB; o script falha se passar).
4. `bun test scripts/tutorial-md.test.ts` e `SO=tutorial node scripts/navegador/casca-1c.mjs`.

A versão anterior continua com o `/tutorial` de hoje (P3).

## Medidas do player (Beta)

| | Celular (< 700) | Tablet (700–999) | Computador (≥ 1000) |
|---|---|---|---|
| Player | mini flutuante 54 px, 8 px dos lados, 6 px acima da barra de abas (12 px da borda na tela empilhada), raio 14, `#1e293b` | mini flutuante 54 px, `--casca-esquerda` + 12 à esquerda, 12 à direita e embaixo | barra de ponta a ponta 84 px, `border-t`, capa 56, progresso no centro (36 %) |
| "Tocando agora" | tela inteira | à direita do trilho | à direita da barra lateral e acima da barra do player |
| Variáveis (`varsDaCasca`) | `--casca-rodape` + 60px+1rem, `--casca-tela-baixo` + 60px, `--casca-acima-player` + 60px+12px | idem | rodapé `calc(84px + 1rem)`, tela-baixo 84px, acima-player `calc(84px + 12px)` |

Mini: capa 38, título 13/700, artista 11,5, ⏸/▶ e ⋯ com alvo 44 (visual 36). "Tocando agora": camada `useHistoryOverlay` (1 voltar fecha só ela), capa `min(260px,70vw)`, ▶/⏸ de 64 `#10b981` com ícone `#03140d`, pílulas Letra · Ver no Fórum · ⋯ (34 visíveis, alvo 44). ⋯ da faixa (`itensMenuFaixa`): Adicionar à playlist, Salvar nos Salvos, Abrir discussão no Fórum, Reportar conteúdo errado, Próxima faixa, Fechar player, Cancelar (sem Compartilhar, P9). Equalizador: 3 barras 3×12 px (`eq-beta`), paradas em 8 px com a música pausada ou com "reduzir movimento". O ＋ do Social/Imprensa e o mini da TV ficam em `--casca-acima-player` + 1rem; a barra do álbum em `--casca-tela-baixo`.

## Tela empilhada: `EntradaEmpilhada`, `telasPorEntrada` e `useVoltarPara`

- `/perfil` (Meu Império), `/tutorial` (Como usar), `/ponto`, `/awards` e `/awards/$nome` são **telas empilhadas** (`paginaEmpilhada`): cabeçalho "‹ {tela anterior}", sem a barra de abas no celular, Início marcado no trilho/barra lateral. O "‹" diz a aba da tela de antes; "Voltar" se ela não tem aba **ou também é empilhada** (protótipo: Awards › pôster = "‹ Voltar"). Aberta direto (sem tela antes), o "‹" vai ao Início; os Awards, a `/?aba=premiacoes` (`destinoSemAnterior`).
- `EntradaEmpilhada` envolve o ramo Beta delas (com o esqueleto) e faz a tela **entrar deslizando da direita** por animação CSS (`casca-entrar-direita`, `DURACAO.folha` 0,26 s, `CURVA_SAIDA`, `backwards`: não sobra `transform`). "Reduzir movimento": só opacidade, 0,15 s. **Sem deslize no voltar/avançar**: a Navigation API avisa `traverse` e a tela aparece parada. Limite: a detecção é uma janela de 1 s depois do `traverse` (navegador sem Navigation API, ou montagem que demore mais, desliza também no voltar). A animação não fica no wrapper do `<Outlet />` (que só anima opacidade, para não prender `position: fixed`).
- `telasPorEntrada.ts` guarda no `sessionStorage` qual tela está em cada entrada do histórico (`__TSR_index`); a casca usa para o rótulo "‹ {anterior}" e `useVoltarPara(alvo)` para o **"Voltar" de subtela**: no Beta, se a entrada anterior é o `alvo`, faz `history.back()` (volta uma entrada, sem empilhar outro `/ponto`); se não (aberta direto pela URL, entrada desconhecida, sem storage), navega como hoje. Na versão anterior não faz nada. Usado nas subtelas e planilhas do Ponto. Limite: o registro pode ficar desatualizado depois de navegar na versão anterior ou numa aba duplicada (o mesmo limite do rótulo "‹").
- Para fazer o mesmo numa tela nova: `const { aoClicar, voltar } = useVoltarPara("/rota-mae")` e `<Link to="/rota-mae" onClick={aoClicar}>` (ou `voltar() || navigate(...)` num botão).

## Awards no Beta (Task 13)

- `/awards` (protótipo `awardsAll()`): tela empilhada "Awards", sem a fileira do Início. `AwardsBeta`: texto de apoio (13 px) e grade de `PosterAward variante="beta"` com **2 colunas no celular, 3 no tablet (≥ 700) e 4 no computador (≥ 1000)**, gap 12, padding 0 16. Mesma leitura **e a mesma chave** do Início › Premiações (`chaveInicio("awards")`, `opcoesConsulta("catalogo")`, `retry: false`): vindo de lá, nada é lido de novo. Estados: esqueleto de 6 pôsteres, vazio com "Ver premiações abertas" (→ `/?aba=premiacoes`) e erro com "Tentar de novo".
- `/awards/$nome` (protótipo `award(id)`): tela empilhada com o **nome da premiação** (decodificado da URL; o nome vem da aba mestre "Awards" da planilha, texto livre) no cabeçalho. O conteúdo é a página de hoje; só o "‹" redondo da capa sai no Beta (o da casca faz o papel). Pílulas dos anos (32 px) e o resto do interior ficam como hoje até a fase das Premiações.
- Nome longo no pôster quebra (hífen onde o navegador sabe, `overflow-wrap: anywhere`), nunca passa da borda; no cabeçalho corta com "…".
- Voltar: Premiações › Ver todos › pôster: voltar → Awards → voltar → `/?aba=premiacoes`, cada passo UMA entrada (roteiro `SO=awards`). Nenhum "Voltar" interno empilha entrada (o da capa sumiu no Beta), então não há `useVoltarPara` aqui.
- Versão anterior: `/awards` e `/awards/$nome` de hoje (o "‹" da vitrine vai ao `/acervo`, o da capa a `/awards`).

## Ponto no Beta

`/ponto` é tela empilhada (`PontoInicioBeta`, protótipo `ponto()`): cartão "Semana da divulgação" com **Saldo** e **% distribuído**, chips dos artistas, faixa da semana, "O que você quer fazer?" e 3 linhas (Distribuir, Playlists, Valores). Mesma leitura de hoje (`api.listarPontos`, uma vez ao abrir).

Regra do saldo (`src/lib/ponto/resumo.ts`): a coluna F de cada música vem como texto de fórmula **"U pontos utilizados de D pontos disponíveis."** (milhar com ponto; vazia sem pontos). **Saldo = soma de D** de todas as músicas do jogador; **% distribuído = U/(U+D)** com as somas, arredondado. Sem músicas: "Saldo: —". **Confirmado pelo dono (2026-12-02):** na coluna F, "pontos disponíveis" é o que ainda resta para distribuir, então o saldo é a soma de D.

## Pendências da 1b que a 1c resolveu

`?acao=` sai da URL da Gestão no Beta (sem reabrir o editor ao recarregar), deslizar entre as abas do Início (U11), tocar na aba ativa sobe Charts/TV (`data-rolagem-tela`), "Post no Social" estando em News, Notificações do Meu Império só com login, folha Criar que inclina com a velocidade (6.23), ＋ do Social/Imprensa e barra do álbum acima da barra e do player, ＋ do Social escondido no computador (o post sai pelo Criar), telas empilhadas que deslizam, folha que volta à origem do gatilho ao fechar.

## Conferência (como subir a base)

```bash
bun test scripts/beta-*.test.ts scripts/casca-*.test.ts scripts/inicio-*.test.ts scripts/semana.test.ts scripts/relogio.test.ts scripts/tutorial-md.test.ts scripts/player-layout.test.ts scripts/navegador-comum.test.ts scripts/ponto-resumo.test.ts
bash scripts/rodar-testes-isolados.sh      # 2 FAIL conhecidos: testar-espelho-*-d1 pedem CSV_ALBUNS/CSV_VIDEOS
bunx tsc --noEmit -p .                     # 1 erro antigo em adminAlbunsD1Controller.ts
bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
node scripts/navegador/casca-1c.mjs        # ou SO=paravoce,premiacoes,boasvindas,tutorial,player,pendencias,fixos,awards,ponto,entradas,medidas
```

- **Base para comparar** (`anterior-igual.mjs`): um worktree no commit de antes da fase (para a 1c, `628dd07`), construído e servido na :8798:
  `git worktree add <pasta> 628dd07 && cd <pasta> && bun install && bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8798`.
  Depois `ROTAS=/,/perfil,... node scripts/navegador/anterior-igual.mjs` (opcional `LARGURAS=390,1300`, `PLAYER=mini|aberto`, `/album/a1` simulado). Compara jogador (chave desligada) e admin na versão anterior: HTML normalizado (sem hashes, build id, ids do React e **sem a lista de `<link rel="modulepreload">`**, que muda quando um pedaço passa a ser compartilhado com o Beta, sem mudar nada visível) e PNG com 0 pixel diferente. Diferenças em `saida/anterior-diff/`.
- **Protótipo | app** (`lado-a-lado.mjs`): `CENAS=para-voce,premiacoes FOTOS=pasta LARGURAS=390,768,1300 node scripts/navegador/lado-a-lado.mjs` (app na :8799; o protótipo abre de `docs/superpowers/prototipos/` sem rede). `LEGENDAS=arquivo.json` escreve no alto de cada captura o que ela confere e o que ainda é diferente.
- Se o wrangler cair no meio de um roteiro longo ("Network connection lost"), suba de novo (ou num laço) e rode só a parte com `SO=`.
- `casca-1c.mjs` parte `entradas` toca em toda entrada do Para você e nas pílulas; `medidas` mede cada tela da 1c (Início, Premiações, `/awards`, `/awards/VMA`, tutorial, Meu Império, Ponto, subtelas e planilhas) em 320/360/390/768/1300 e 390 com texto a 130 %, com música tocando.

## Respostas às perguntas do plano (P1–P9)

| | Pergunta | Resposta (aprovada) |
|---|---|---|
| P1 | URL da aba Premiações | `/?aba=premiacoes` (família do Início, sem rota nova; na versão anterior o `?aba` é ignorado). Desde a Task 13 `/awards` é tela empilhada (sem fileira); no Beta o "‹" do `/awards` volta (ou, aberto direto, vai a `/?aba=premiacoes`) |
| P2 | Sininho Lembrar (6.16) | fase **1d**, com a grade da TV; Próximos eventos sem o sino |
| P3 | Tutorial na versão anterior | continua o `/tutorial` de hoje; o texto "Versão anterior" é lido só dentro do tutorial do Beta |
| P4 | Textos de telas das fases 2–4 | o tutorial e o popup contam só o que o Beta tem; "Playlists ao vivo › Charts › Ao vivo" entra na fase 2; busca = lupa do topo |
| P5 | Reabrir "o que mudou" | link "Ver de novo o que mudou" no topo do Como usar |
| P6 | Ponto no Pra fazer hoje | "{N} músicas sem pontos · fecha terça 23:59"; some com N = 0 (o cartão do Ponto mostra o saldo, regra acima) |
| P7 | Nome do festival | `FESTIVAL_NOME` em `festivaisController.ts` (hoje "Festivais"), trocado com as datas a cada edição |
| P8 | Mini player com menos botões | tocar no mini abre o "Tocando agora"; Próxima faixa e Fechar player no ⋯ |
| P9 | Compartilhar no ⋯ | fase **2** (folha Compartilhar, 6.22) |

## Pendências conhecidas (fase 1c)

Menores adiadas nas revisões (com a fase dona):
- Hora do servidor: resposta `/api/` vinda de cache com cabeçalho `Date` antigo pode atrasar o cronômetro; pular quando houver `Age` (**fase 6**).
- Para você: na 1ª visita ao Beta o `Suspense` do pedaço mostra a área vazia por um instante (fallback `null`) (**fase 6**).
- Premiações: vazio de Abertas agora e de Awards (na aba; a tela `/awards` já tem a ação) sem ação (U9 pede "frase + ação") (**fase 6**, junto com os estados vazios das outras telas).
- Geist sem o peso 900 de verdade (o selo BETA e os números 900 do protótipo podem sair sintetizados); caixa do título de seção 28 px contra 26 do protótipo (**fase 5**, tipografia/Aparência).
- Boas-vindas: começar a impersonar sem recarregar pode segurar os popups diários até a próxima carga; `esperaEsgotada` não volta a falso (**fase 6**).
- Cores fixas que não servem ao modo claro: texto `#0b0620` no botão roxo (boas-vindas, tutorial) e o verde/`#03140d` do ▶ (**fase 5**).
- Mini player: `role="button"` com botões dentro (pedido pelo plano); mini da TV (`z-110`) fica acima do "Tocando agora" (**fase 1d**, sala da TV).
- Gestão: recarregar com o editor aberto e voltar pode reabrir o editor (`?acao=` na entrada de baixo) (**fase 3**, Meus lançamentos).
- Deslizar entre abas: um `overflow-x` com sobra de subpixel desliga o gesto numa tela (**fase 6**).
- `EntradaEmpilhada`: janela de 1 s depois do `traverse` (acima) (**fase 6**).
- `useVoltarPara`: sessionStorage desatualizado (acima) (**fase 6**).
- Pergunta ao dono (as duas versões): a barra da planilha de Distribuir aplica `numeroPonto` ao texto da coluna F e deve sair errada com dados reais.
- Subtela Ponto › Valores (tela de hoje, as duas versões): botão "voltar" redondo de 36×36 px (abaixo de 44) — fica para quando as subtelas do Ponto forem redesenhadas.

## Auditoria UX/UI da 1c (Task 11)

Skill `ux-ui-audit` (probes `probe-core`, `probe-perception`, `probe-ltr`, `probe-focus`) no Para você, Premiações, boas-vindas, Como usar e "Tocando agora", em 320, 390 e 1300 px, mais a parte `medidas` do roteiro. Julgado pelo WCAG 2.2 e pelas regras deste manual/CLAUDE.md.

- **Corrigido na 1c:** as ações de título "Charts" (Global 100 e Top por plataforma) e "Abrir" (No Social agora e Da Imprensa) tinham o mesmo nome acessível para destinos diferentes; agora "{ação}: {seção}" (`Secao.tsx`, 2.4.4/2.5.3).
- **Conferido, passa:** contraste do texto escuro `#0b0620` sobre o roxo dos botões (`rgb(149,122,248)`) = 6,05:1 e da pílula selecionada (texto `#020618` sobre `#f8fafc`) = 19,27:1 (o probe acusou 1:1 porque o fundo está no `::before`/indicador, não no elemento); alvos: 0 abaixo de 44 px nas 15 capturas (a escolha de versão do tutorial tem 34 px visíveis e área de 44, conferida tocando); anel de foco branco (`outline: auto`, pixel `#fff` sobre `rgb(2,6,24)`, ~19:1); sem rolagem lateral; 0 erro de console.
- **Fica para outra fase:**
  - Pílulas da fileira (`ScrollRow`): o `overflow-x` corta o anel de foco em cima e embaixo (só os lados aparecem). A `ScrollRow` também desenha telas da versão anterior, que não pode mudar: **fase 6** (ou quando a fileira for migrada).
  - 71 % do texto da primeira tela em 600+ (peso deixa de marcar hierarquia; vem da fidelidade ao protótipo): **fase 5** (tipografia), como já anotado na 1b.
  - Ticker do Para você corta com "…" (linha única, desenho do protótipo; não é fileira de abas).
  - "Votação do VMA aberta" (Pra fazer hoje) e "Votação do VMA" (Abertas agora) para a mesma coisa (textos da tabela da Task 3): uniformizar na **fase 6**.
  - Vazio de Abertas agora/Awards sem ação (U9), listado acima.

## Fase 1d — Sala da Empire TV no Beta

Tudo só no Beta (`useBeta().estado.versao === "beta"`); a versão anterior ficou idêntica fora das diferenças
declaradas (endereço `?sala=ao-vivo`, Arquivo sem contagem de mensagens, correções de G3), conferida por
`anterior-igual.mjs` (0 diferença). Manual da sala (chave fixa, limpeza, reações, denúncias, lembretes, cron,
como testar): `docs/empire-tv-sala-manual.md`, seções 7 e 8 ("Sininho Lembrar"). Plano:
`docs/superpowers/plans/2026-12-03-fase-1d-empire-tv.md`; spec: `docs/superpowers/specs/2026-12-03-fase-1d-empire-tv-design.md`.

### Peças novas (todas em `src/components/EmpireTV/beta/` salvo indicação)
- **Sala:** `SalaBeta` (forma em pé / deitado / coluna por `layoutSala`, `src/lib/tv/chatBeta.ts`), `VideoTopoBeta`,
  `FaixaPrograma`, `FolhasSala` (Red Carpet, Participantes, Enquetes, Sobre, Sua participação; cada uma é uma `Folha`
  com `useHistoryOverlay`; na coluna do computador o item da fileira troca o conteúdo, sem folha).
- **Chat:** `ChatBeta`, `LinhaChatBeta` (memoizada), `MenuMensagem` (`ActionSheet` com 6 reações, Responder, Copiar texto,
  Denunciar), `CaixaMensagemBeta`, `FaixaEnqueteBeta`, dados em `useChatSala.ts`. Peças compartilhadas com a versão anterior
  em `src/components/EmpireTV/ChatPecas.tsx` (`ComposerChat`, `LazyGifVideo`, `useSeletorGif`/`PainelGif`).
- **Aba Início › Empire TV:** `AbaEmpireTV`, `CalendarioTV` (só visualização), Red Carpet guardado por programa
  (`GET /api/tv/red-carpet/galeria`), `RedCarpetCarouselBeta`.
- **Lembrar:** `SinoLembrar` (36 px visuais, toque 44), `FolhaLembrar`, `useLembretesTV`.
- **Notificações:** `src/components/Notificacoes/NotificacoesBeta.tsx` (`/notificacoes`) e `FolhaConfigurar.tsx`.

### Regras que a 1d fixou
- Ao empurrar camada por cima da sala use `useHistoryOverlay`; a entrada da sala em si ainda é a camada antiga de
  `tv.tsx` (`empurrarEntradaDaSala`) — o roteiro `tv-beta-voltar.mjs` prova que as duas convivem (folha → sala → fora, sem entrada órfã).
- Deitado não empurra entrada no histórico (girar o celular é forma da tela, não camada).
- No chat da TV todos comentam como jogador; equipe (admin) tem selo âmbar "equipe"; sem papel "artista".
- Nada por pessoa a cada poucos segundos lendo a sala inteira no D1; nenhum `refetchInterval` novo sem pausa com a página
  escondida; POST automático novo entra em `IGNORADOS` (`src/lib/uso/coletor.ts`) e nunca com conteúdo em `alvo`.
- Toda entrada nova só existe no Beta; `scripts/navegador/casca-1d.mjs` confere as duas versões de uma vez.
- Tocar numa notificação marca só ela como lida; turnê não tem sino.

### Teclado do celular na sala (em pé)
- **iPhone ≠ Android.** No Android (Chrome, `interactive-widget=resizes-content` na meta viewport, já presente) a janela
  encolhe quando o teclado abre. No iOS a janela (`innerHeight`, layout viewport) **não** muda: só `visualViewport.height`
  cai, o iOS rola/"pana" a área visível (`visualViewport.offsetTop` > 0) e `position:fixed` continua preso à janela.
- **Regra da sala (`tecladoAbertoSala`, `src/lib/tv/chatBeta.ts`, via `useLayoutSala(refAreaChat)`):** retrato + campo de
  texto do chat com foco + área visível mais de 100 px menor que a janela cheia → `teclado`. Aí a sala fica só **vídeo 16:9
  no topo, mensagens (roladas até o fim) e a caixa colada no teclado**: cabeçalho, faixa, barra só-admin e fileira ganham
  `hidden` (`data-teclado` na raiz). A sala tem a altura do `visualViewport` e segue o `offsetTop` (transform);
  `html`/`body` ficam sem rolagem e a janela volta a `scrollTo(0, 0)` a cada resize/scroll do `visualViewport`. Com o
  cabeçalho escondido, a sala ganha `padding-top: env(safe-area-inset-top)` (vídeo abaixo do relógio). Deitado e coluna não mudam.
- **Por que só encolher o chat não bastava (bug do dono, 05/12):** admin num iPhone 390×844 tem cabeçalho (56 + 47 do
  entalhe) + vídeo 219 + faixa + barra só-admin + fileira ≈ 470-520 px, e acima do teclado (336 + barra ^ v OK 44) sobram
  ~464 px: o chat ia a 0 e a caixa ficava embaixo do teclado. O roteiro antigo (`tv-beta-formas`, jogador, 500 px, sem entalhe) não pegava.
- Enviar não tira o foco do campo (`onMouseDown` com `preventDefault` no enviar): o teclado fica aberto.
- Roteiro: `scripts/navegador/tv-beta-teclado-ios.mjs` (no `conferir-tv.sh`) emula o teclado do iOS sem encolher a janela
  (`visualViewport` falso com `offsetTop`, `scrollTo` que mexe no pan, variante em que o iOS mantém o pan), admin, 390×844 e 375×667.

### Limites conhecidos
- Reações dependem de a tabela `tv_chat_reacoes` existir no Supabase (migração manual, aplicada pelo dono em 04/12; ver manual da sala, seção 6); sem ela as
  reações só não aparecem. Reação feita entre a 1ª leitura e o 1º `SUBSCRIBED` pode faltar até a próxima volta do segundo plano.
- Política de inserção de reações aberta (igual à do chat): quem chamar o Supabase direto põe reação com o `user_id` de outra pessoa; tirar passa pelo servidor.
- A família `/api/notificacoes/*` confia no `tgId` do corpo (pré-existente) — endurecer pela sessão.
- Lembrete: o sino pode atrasar até 10 min (cron); até 200 por rodada numa chamada só, acima disso na rodada seguinte (nenhum é descartado). O push sai 8 por rodada, até 1 h depois do início (depois, descartado: o sino já chegou).
- Com o player da Kick os controles do vídeo não somem (o toque no iframe não chega ao app).
- Jogador que abre/volta de `/notificacoes` faz ~2 leituras do sino (não é periódico); "Marcar todas" × POST individual falho pode reabrir 1 não lida por ≤ 60 s.
- 18 falhas de `presave` quando os testes rodam juntos e 2 testes de espelho que pedem CSV local: pré-existentes na base.

### Auditoria UX/UI da 1d (Task 16)
(Desde a 1d.2 a sonda é o roteiro fixo `scripts/navegador/tv-beta-auditoria.mjs`, etapa do `conferir-tv.sh`: mede toque efetivo, contraste AA, rolagem lateral e "…" em 320/390/1300 px na aba, na sala, em Notificações e no menu da mensagem. As pendências abaixo viram **exceções nomeadas** (`EXCECOES`, no alto do roteiro) e qualquer item novo reprova; acrescentar exceção é decisão do dono. Exceções atuais: `calendario-320`, `campo-mensagem-40`, `responder-so-mouse`, `apoio-cartao-320` (`dica-menu-320` saiu: o dono decidiu em 05/12 que a dica do `ActionSheet` quebra em até 2 linhas). A barra só-admin saiu da lista (já tem 44 px de toque). O roteiro ainda não cobre o cartão Nota, a folha "Nova enquete" nem a versão anterior.)
Sonda no navegador (alvos, contraste WCAG, texto cortado) em 320, 390 e 1300 px (e deitado 844×390/667×375), com
capturas reais, na sala (em pé, coluna e menu da mensagem), na aba Empire TV e em Notificações.
- **Corrigido (só Beta):**
  - botões do vídeo (minimizar, tela cheia, trocar player, "Ativar som" da Kick) com 40 px passam a 44 px de toque (área invisível);
  - faixa do programa (38 px) passa a 46 px de toque;
- **Conferido, passa:** 0 texto abaixo de AA nas três telas; 0 rolagem lateral; Notificações com todos os alvos ≥ 44 px;
  nenhuma aba cortada com "…" (fileiras são `ScrollRow`).
- **Pendência / decisão do dono (não mudei):**
  - linha de apoio do cartão da aba ("Próximo: … · 01/12 21:30") corta em "…" a 320 px e esconde a hora; quebrar em 2 linhas faz o texto encostar no sino com título longo (o roteiro `tv-beta-lembrar` G reprova), então ficou como está — resolver junto com o desenho do cartão (ex.: tirar o ano/mês do apoio ou subir o sino);
  - (resolvidas na 1d.2: chips de reação com toque de 44 px; 768 em pé agora é retrato como no celular, cobrindo o trilho; o protótipo mantém o trilho à vista);
  - dias do calendário 40×44 em 320 px (7×44 não cabe em 280 úteis; aceito);
  - campo "Mensagem" com 40 px de altura (campo de texto);
  - "Responder" por botão de 24 px só no computador com mouse (≥ 1024 px); no celular responde-se arrastando;
  - "Início do evento"/"Término" (barra só de admin, `tv.tsx` compartilhado com a versão anterior) com 36 px — não mexer sem decidir mudar as duas versões;
  - botão "Beta test" e ícones do topo (36 px) são da casca da 1b (já anotados lá).

### Pendências conhecidas (fase 1d) — menores adiadas nas revisões
- Lógica do player/presença duplicada entre `VideoTopoBeta`/`SalaBeta` e `WatchView`; lógica do chat duplicada entre antigo e Beta; carrossel Beta duplica ~90 linhas do antigo (deliberado, versão anterior intacta) → extrair na **fase 6**.
- Folha "Sua participação" sem "de Y min", mensagens e linha do tempo (o servidor não manda) e limiar de 90 % fixo no código.
- Citação do chat invade ~4 px a linha do nome e o avatar (custo dos 44 px); vão citação→nome ~13 px contra 2 px do protótipo.
- Tokens de modo claro do selo "equipe" → **fase 5**.
- Recarga ao voltar à aba do chat troca a lista pelas 150 mais novas (herdado da versão anterior); janela de 600 ms depois de redimensionar desfaz a rolagem da própria pessoa; "‹ Chat" com nome acessível só "Chat".
- Calendário: segmentos do mesmo evento em grupos separados; galeria do Red Carpet até 5 min sem look novo; `agoraServidor` por render; tela cheia da foto fecha só por ✕/fundo (igual ao antigo).
- Lembrete: se a execução do cron cair entre marcar `enviado_em` e gravar o sino (raríssimo), aquele lote fica sem sino (a marca vem antes para duas rodadas nunca avisarem a mesma pessoa duas vezes).
- **Perguntas ao dono (formas do Beta):** forma do calendário (mês inteiro; no computador mês à esquerda e lista à direita), setas ‹ › de programa e "Grade de hoje" do cartão (saíram), fotos do Red Carpet em retrato 4:5 e a capa do cartão.

## Catálogo no Beta (fase 2+3, Tasks 8 a 11)

Telas: `CatalogoBeta` (`src/components/Catalogo/beta/`) é a casca: título "Catálogo" + fileira de pílulas **Início · Buscar ·
Biblioteca** (`ScrollRow`), e escolhe o miolo. A versão anterior continua nas rotas de hoje, sem uma linha mudada no DOM
dela: o Beta entra por `useBeta().estado.versao === "beta"` (índice `/empire-play`) ou pelo desvio (`DesvioCatalogo`).

| Tela | Rota | Miolo |
|---|---|---|
| Início | `/empire-play` | `InicioCatalogo` (banners, Continue ouvindo, Lançamentos, Mais comentados no Fórum, Playlists da comunidade, Clipes novos, Charts ao vivo) |
| Buscar | `/empire-play/buscar?tipo=&q=&filter=` | `BuscarCatalogo` + `ListasBuscar` (Músicas, Vídeos, Álbuns = catálogo único, Artistas) |
| Gênero | `/empire-play/genero/$genero` | `PaginaGenero` (tela empilhada: título do cabeçalho = gênero; ‹ sem tela antes vai ao Buscar) |
| Biblioteca | `/empire-play/biblioteca?lista=` | `BibliotecaCatalogo` (seis listas em folhas `useHistoryOverlay`, Tocadas recentemente, Nova playlist) |

Regras que ficaram:
- **Cada lista usa as MESMAS rotas e chaves de cache** (`src/lib/catalogo/leituras.ts`, 5 min, sem intervalo, sem foco): abrir
  Buscar depois do Início, ou o gênero depois do Buscar, não pede de novo. Nenhuma rota nova de catálogo.
  Pedidos ao abrir (frio): Início 7, Buscar Tudo 1, Músicas 1, Vídeos 2, Álbuns 3, Artistas 2, Biblioteca 3, gênero 5
  (vindo do Buscar: só o índice do painel). Tetos em `scripts/navegador/tetos-2-3.json`.
- **Biblioteca (P2)**: `GET /api/biblioteca`, `POST /api/biblioteca/salvar`, `POST /api/biblioteca/remover`. O jogador vem
  SEMPRE da sessão (nunca do corpo). Tabela `biblioteca_item` (`WITHOUT ROWID`, chave `(jogador_id, tipo, ref)`), criada
  também sob demanda; limite de 500 itens por jogador (409 "Biblioteca cheia"). Custo por uso: leitura = 1 consulta por
  chave primária (até 500 linhas, em média poucas dezenas), 1 por abertura em 5 min; salvar = 1 consulta de existência
  (1 linha) + 1 contagem (até 500 linhas do jogador) + 1 escrita; remover = 1 escrita. Nada automático escreve; nada
  repete sozinho. Estimativa: 300 jogadores × 10 aberturas × 30 linhas = 90 mil linhas lidas/dia e 300 × 5 salvamentos ×
  ~250 = 375 mil, contra 5 milhões; escritas ~1.500/dia contra 100 mil.
- **"Vendo como"** não grava (o token é o do jogador visto e o servidor não distingue o admin); sem login o ♡ só avisa.
- **Camadas**: o player de vídeo e a folha "Adicionar à playlist" de hoje não têm entrada no histórico; nas telas do
  Beta (`CatalogoBeta`, `ListaMusicas`) viram camada `useHistoryOverlay` (voltar fecha só eles). A playlist aberta pelo
  Top do gênero usa a camada antiga (`empireSlidingPlaylist`, a mesma do Charts › Ao vivo): nada de `useHistoryOverlay`
  por baixo dela.
- **Continue ouvindo** é só do aparelho (`localStorage`, 20 itens, sem pedido); registra ao tocar uma playlist ou um álbum
  antigo (`useRegistrarHistorico`, não faz nada na versão anterior). Álbum atual ainda não registra: abrir o tópico não é
  "ouvir"; fecha na Task 17, com o Tocar da página do lançamento.
- Roteiro: `scripts/navegador/catalogo-2-3.mjs` (blocos `inicio,buscar,genero,biblioteca`; `PARADO_S` = espera sem pedidos).

## Lista do Fórum no Beta (fase 2+3, Task 12)

`/empire-play/forum` no Beta = `ForumBeta` (`src/components/Forum/beta/`), protótipo `forum()`; a versão anterior continua
com o `Forum` de hoje, sem mudança (a rota escolhe por `useBeta().estado.versao === "beta"`).

- **Regras puras** em `src/lib/forum/lista.ts` (com `bun test`): `montarLista` (junta músicas, vídeos e álbuns; ordem = último
  comentário mais recente, o resto na ordem de hoje), `filtrarLista` (categoria, "Não comentei", tipo de vídeo só em Vídeos,
  busca por título/artista/álbum, artista, de/até), `tiposDeVideo`, `artistasDaLista`, `tempoRelativo`.
- **Leituras** (`useListasForum`): as MESMAS rotas de hoje (`/api/empire-play/{musicas,videos,albuns}`,
  `/api/forum/meus-comentarios`, `/api/awards/todos`) + `useResumoForum` (`/api/forum/resumo`, Task 7). 6 pedidos ao abrir
  (teto 6), cache de 5 min, nada repete sozinho, nenhuma rota nova.
- **Falhas**: resumo (ou premiações) falhando = a lista abre igual, sem número de comentários nem último comentário (nunca
  "0 comentários"); `meus-comentarios` falhando ou sem login = nunca "você ainda não comentou", "Não comentei" desabilitado
  com aviso; uma lista falhando = as outras aparecem com aviso e "Tentar de novo"; as três = erro com "Tentar novamente".
- **Regra das notas**: só vídeo tem Likes (`notaLikes`); música e álbum nunca (testado com nota na fonte).
- **Tópico dentro da casca (até a Task 17)**: tocar numa linha monta o `Forum` de hoje (UMA vez, no 1º tópico; depois só troca
  o `initialItemId` dele) e esconde a lista (`hidden`, sem desmontar: busca, categoria, filtros e rolagem voltam como estavam;
  a rolagem de `#app-scroll` é guardada ao abrir e devolvida ao voltar). Abrir 3 tópicos de Músicas custa 15 pedidos, não 21
  (teto em `tetos-2-3.json`). Ele
  reescreve a URL e empurra uma entrada de histórico própria (`useBackClose`); a lista volta quando o `?id=` some da barra
  (voltar do aparelho, "Voltar para lista" ou ação de admin). O `ForumBeta` lê o id de `window.location` (o estado do
  roteador fica para trás da barra nesse fluxo) e, ao fechar pelo botão, sai da entrada que o Fórum de hoje deixou
  órfã, para um "voltar" a mais não ficar parado.
- **Pre-save (🚀)**: o dado não vem de nenhuma lista de hoje; ligá-lo pede `/api/presave/banners-ativos` (+1 pedido, 7 > teto 6).
  `montarLista` já aceita `presaveIds`; a tela não passa nada até o dono decidir.
- Link direto (`?id=`) na versão anterior não espera o servidor do Beta quando o aparelho já tem o estado guardado
  (`useBeta().versaoConhecida`); só o 1º uso num aparelho novo espera (até 3 s). Prova: `ATRASO_ESTADO_MS=2000` no `anterior-igual`.
- Roteiro: `scripts/navegador/forum-2-3.mjs` (blocos `lista,filtros,topico,volta,falhas`), ids `FO-1` a `FO-17`.

## Fase 2 + 3 — Entrega 1 (Charts, Catálogo e lista do Fórum no Beta)

Estado: **Entrega 1 pronta**, esperando o OK do dono para ir ao main (Tasks 1–13 do plano
`docs/superpowers/plans/2026-12-05-fase-2-3-charts-catalogo-forum.md`; design em
`docs/superpowers/specs/2026-12-05-fase-2-3-charts-catalogo-forum-design.md`; inventário "o que aparece hoje" em
`docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md`, 162 ids, todos conferidos por script). A versão
anterior ficou idêntica (`anterior-igual.mjs`, 0 pixel e HTML igual; veja "Conferência" abaixo). A **Entrega 2** (Tasks 14–20:
página do lançamento, `/meus-lancamentos`, editor e Pre save) está na seção "Fase 2 + 3 — Entrega 2" abaixo.

### O que existe e onde fica
| O quê | Onde | Notas |
|---|---|---|
| Charts em 8 abas (Ao vivo, Global 100, Paradas, Spotify, Apple Music, YouTube, Álbuns, Sales) | `src/components/Charts/beta/ChartsBeta.tsx`, `FileiraPilulas.tsx` (`ScrollRow`), `ChartPlaylist.tsx`, `LinhaChart.tsx`; regras em `src/lib/charts/*` (abas, movimento, fila, catálogo, leituras) | `/charts?tab=`; cada chart semanal vira playlist (Tocar, Aleatório, busca, data, estilo, visões Global / Por país / Artistas do mês); mesmas rotas `/api/charts` de hoje, nenhum cálculo novo |
| Ao vivo | `AoVivoBeta.tsx` + `TelaPlaylistAoVivo.tsx` (cópia de `TelaPlaylist` com a barra proporcional AV-11, decisão do dono) | o painel é o de hoje (`PlaylistsInicio`), reaproveitado; a cópia sai na fase 6 |
| Compartilhar (6.22) | `src/components/Compartilhar/FolhaCompartilhar.tsx`, `src/lib/compartilhar/cartao.ts`, `src/lib/charts/cartao.ts`; item "Compartilhar" no ⋯ da linha do chart e do player | cartão em canvas 1080×1350 (Feed) e 1080×1920 (Stories); Postar envia a imagem (upload do Social), guarda o rascunho em `sessionStorage` e abre `/social?novo=1`; Baixar; Copiar link |
| ▲N / NEW / ▼ | `src/lib/charts/movimento.ts` (`movimentoDoSt`), `variacao` em `api.topCharts`, selo no #1 do Para você | o `st` real do D1 traz só seta/NEW/=, sem o número; "▲N" só aparece quando a fonte trouxer "+3" |
| Catálogo: Início, Buscar, gênero, Biblioteca | `src/components/Catalogo/beta/*`, `src/lib/catalogo/*` (detalhes na seção "Catálogo no Beta") | foto do artista no gênero = capa do single mais recente dele (decisão do dono, sem pedido a mais) |
| Biblioteca no servidor | `backend/src/services/bibliotecaService.ts`, `GET /api/biblioteca`, `POST /api/biblioteca/{salvar,remover}`, tabelas `biblioteca_item` e `biblioteca_gravacao_dia` (`d1/schema.sql`) | jogador sempre da sessão; 500 itens; **200 gravações por jogador por dia** (1 linha por jogador, 429 depois); texto aparado igual no app e no servidor |
| Resumo do Fórum | `backend/src/services/forumResumo.ts`, `GET /api/forum/resumo`, tabela `forum_resumo` | trava `gerando_ate`, cache de 60 s, reconstrói no máximo a cada 10 min; só tópico, autor, trecho de 80 caracteres e data (nunca nota). Se `Comentarios_MV` passar de ~1.000 linhas, subir `INTERVALO_MS` para 30 min |
| Lista do Fórum | `src/components/Forum/beta/ForumBeta.tsx`, `src/lib/forum/lista.ts` (seção "Lista do Fórum no Beta") | prêmio com o texto inteiro (decisão do dono); a lista não desmonta ao abrir tópico |
| Desvios entre versões | `src/lib/catalogo/rotas.ts`, `DesvioCatalogo`/`comDesvio` nas rotas antigas | só navega sem camada aberta; link antigo no Beta cai na tela nova |

### Regras que a Entrega 1 fixou
- **Teto de pedidos por tela** (`scripts/navegador/tetos-2-3.json`, medido por `medir-pedidos.mjs`): tela do Beta ≤ tela de hoje + 2;
  telas novas têm teto fixo (Biblioteca 5, gênero 5, Catálogo › Início 7, `/charts` 7). Inclui o cenário "abrir 3 tópicos
  seguidos" no Fórum (teto 16 e 19). `scripts/checar-custo-beta.sh` reprova `refetchInterval` sem pausa em segundo plano,
  `setInterval` sem checar `visibilityState` e rota nova fora da lista.
- **`useBeta().versaoConhecida`** (= carregado ou estado do Beta já guardado neste aparelho): a rota do Fórum e o link `?id=` não
  esperam o servidor quando o aparelho já tem o estado; só o 1º uso num aparelho novo espera (até 3 s).
- **Recaptura do `anterior-igual`** só quando a diferença é de 1 a 50 px com HTML igual (ruído de pintura, conhecido: 9 px);
  acima disso reprova direto. `anterior-igual-prova.mjs` prova o mecanismo (igual passa, CSS diferente reprova, diferença grande
  intermitente reprova) e roda no `conferir-tv.sh`.
- **Roteiros novos procuram só elementos visíveis**: com tópico aberto a lista do Beta fica escondida (`hidden`) atrás dele, então
  `h1`/texto "primeiro" do DOM pode ser o do elemento escondido (`forum-link-notificacao.mjs` e `inventario-2-3.mjs` já filtram).
- **`casca-movimento.mjs`**: quando só a duração de Criar, troca de tela ou ⋯ passa de 0,3 s por pouco (até 0,45 s), refaz a
  medição até 2 vezes e aprova se alguma passar. O limite não mudou; acima de 0,45 s reprova direto.

### Conferência (como rodar)
`scripts/conferir-tv.sh` completo (precisa do `:8799` reconstruído do HEAD, da base `:8798` e da sala fixa `:8797`; ver "Conferência
(como subir a base)"). Roteiros novos: `charts-2-3.mjs`, `catalogo-2-3.mjs`, `forum-2-3.mjs`, `forum-link-notificacao.mjs` (nas duas
versões), `links-2-3.mjs` (62 links), `inventario-2-3.mjs` (`ENTREGA=1` exige zero pendente), `tetos-2-3.mjs`, `anterior-igual`
(catálogo, charts, fórum; `?id=` com estado lento) e a auditoria `tv-beta-auditoria.mjs` nas telas novas em 320/390/1300 e deitado
(374/374, nenhuma exceção nova). Servidores só pelo cabeçalho do script; o `wrangler dev` local cai às vezes: rodar em laço.
**Capturas protótipo | app** com legenda (o que confere, o que ainda é diferente e em qual task): pasta
`docs/superpowers/capturas/fase-2-3-entrega-1/` (legendas em `legendas.json`; refazer com
`LEGENDAS=docs/superpowers/capturas/fase-2-3-entrega-1/legendas.json FOTOS=<pasta> LARGURAS=390 CENAS=charts-aovivo,... node scripts/navegador/lado-a-lado.mjs`;
dados de teste em `scripts/navegador/dados-capturas-2-3.mjs`).

### Limites conhecidos (decididos ou herdados)
- O tópico aberto a partir da lista do Fórum (Beta) ainda é o `Forum` de hoje dentro da casca; vira `PaginaLancamento` na Task 17.
- **O primeiro tópico do Fórum no Beta ainda custa 3 pedidos duplicados** (lista, `meus-comentarios`, premiações): só some mexendo
  no `Forum` de hoje, o que a regra da versão anterior idêntica não permite. Os tópicos seguintes custam 2.
- **O 🚀 de pre-save** na lista do Fórum fica para a Entrega 2 (precisa de `/api/presave/banners-ativos`, +1 pedido acima do teto).
- **"Continue ouvindo" com álbum atual** fica para a Task 17 (o Tocar da página do lançamento registra).
- **`casca-movimento` oscila por amostragem de quadros**: cada rodada falha uma animação diferente (⋯ 0,369 s, troca de tela) e
  nenhum CSS de animação mudou na fase. Agora refaz a medição até 3 vezes (ver acima); se ainda aparecer, rodar isolado.
- Charts: `Tocar`/`Aleatório` ficam apagados quando nenhuma linha vira faixa tocável do catálogo; "Atualiza toda quinta" aparece em todo chart.
- Músicas de álbuns antigos não entram em Músicas (leitura extra não provada).

### Pendências (Minor da revisão final, não corrigidas; Critical e Important foram corrigidos e provados)
1. `anterior-igual` não visita `/empire-play/albuns-antigos`, `/albuns`, `/empire-play/albuns-antigos/<id>`, `/empire-play/playlists/pl1`,
   `/artistas/<nome>` e `/social?novo=1`: acrescentar à etapa "catálogo, charts, fórum" do `conferir-tv.sh`.
2. `DesvioCatalogo` pode ficar em branco: com camada aberta o efeito não navega e não roda de novo quando ela fecha (depende de
   `__overlays`). Tentar no `popstate` ou mostrar os filhos.
3. "Ver todas" das playlists da comunidade (Início) abre a Biblioteca já com a folha: o 1º voltar mostra a Biblioteca e só o 2º volta
   ao Início; `?lista=` fica na URL e recarregar reabre a folha.
4. Biblioteca: `capa` aceita qualquer texto (hoje só vai para `<img src>` da própria pessoa); aceitar só `https://`, `/` ou id do Drive.
5. Compartilhar: se Postar cai no aviso "sem perfil no Social", o rascunho fica no `sessionStorage` e o próximo "Criar → Post" da aba
   abre com a imagem antiga (e a imagem já foi enviada).
6. Resumo do Fórum: o intervalo adaptativo conta só comentário de vídeo com tópico (linhas sem tópico também são lidas); com milhares de
   tópicos o JSON pode passar do tamanho de linha do D1 e o `UPDATE` falharia sempre. Registrar o tamanho e cortar `ultimoTrecho`.
7. (resolvido nas Tasks 17 e 18) `/empire-play/album/$id` e `/meus-lancamentos` agora desenham a página do lançamento e Meus lançamentos.
8. Charts: falha em meses/artistas do mês mostra o mesmo que "vazio"; `ChartPlaylist` lê `/api/empire-play/musicas` com chave de cache
   própria (`charts-beta`): 1 pedido repetido vindo do Catálogo.
9. `PaginaGenero` abre o Top com a camada antiga (`empireSlidingPlaylist`) dentro do `CatalogoBeta`, que tem `useHistoryOverlay`;
   hoje nenhum caminho abre uma por cima da outra. Migrar na fase 6.
10. **Achados nas capturas** (sem task marcada, decisão do dono): título de Charts, Catálogo, Fórum e gênero ainda na fonte antiga
    (Fjalla, itálico, caixa alta) em vez da fonte do Beta; cartão do Compartilhar e rótulos dos botões diferentes do protótipo
    ("Postar", "Baixar"); filtros de data e estilo de hoje no lugar de "Semana 47 / Estilo"; em 320 px o texto de ajuda do campo de
    Buscar (`Buscar músicas, vídeos, álbuns, artistas`) fica cortado no fim; "1 faixas" no singular errado em Biblioteca › Salvos.
11. Uma classe inexistente (`bg-fundo`) deixou a folha das listas da Biblioteca transparente; corrigida (`bg-background`). Falta uma
    checagem automática que ache classe de cor sem token (ver "Aprendizados de processo").

## Fase 2 + 3 — Meus lançamentos (Task 18) e 🚀 do Fórum (Task 18b)

- **Rota** `/meus-lancamentos` (só Beta; a versão anterior desvia para `/empire-play`): `src/components/Lancamento/beta/MeusLancamentos.tsx`
  (`ScrollRow` `Músicas · Vídeos · Álbuns · Pre-save` + artista), `FolhaPublicarFaixa.tsx` (Publicar), `AbaPreSave.tsx`; regras puras testadas em
  `src/lib/lancamento/meusLancamentos.ts`.
- **Entradas** (3): Criar › "Editar meus lançamentos" (`src/lib/casca/criar.ts`), Meu Império › Estúdio › "Meus lançamentos" e ⋯ "Editar lançamento"
  da página do lançamento. "Sincronizar letra" do Criar continua indo ao editor de hoje na Gestão.
- **Leituras** (as de hoje, 3 ao abrir, nada repete): `/api/user/me` (artistas do jogador; jogador comum só vê os vinculados a ele, admin também
  escreve outro artista), `/api/editar?artist=&tipo=` (a mesma do `EditModal`), `/api/gestao/faixas-pendentes?artista=` (só na aba Músicas) e
  `/api/albuns-antigos` (só em Álbuns, "Material antigo": Editar leva à tela de hoje do álbum legado, onde está o Excluir).
- **Publicar** uma faixa pendente: `POST /api/gestao/faixa/publicar` (mesmo corpo do `EditModal`; foco do lançamento obrigatório fora de TRACKLIST ALBUM).
- **Editar** abre o editor novo (`EditorLancamento`, Task 19) como camada por cima, direto no item tocado (mesmas rotas e corpos do `EditModal`).
  O `EditModal` de hoje só sobrou no ⋯ "Editar tópico" (admin) da página do lançamento, marcado `navega: true` (monta só depois que a folha saiu do histórico).
- **Aba Pre-save** = `GestaoPreSave` de hoje dentro da tela (mesmas rotas `/api/presave/*`). Task 22 (decisão do dono, 07/12): alvos de 44 px, cores do
  botão ativo/primário em hex **com o mesmo sRGB do Tailwind 4 que valia antes** (emerald-500 `#00bc7d`, emerald-400 `#00d492`, fuchsia-500 `#e12afb`, fuchsia-400 `#ed6aff`, conferidos em `node_modules/tailwindcss/theme.css`), porque a sonda de contraste não lê `oklch`; missão do dia, editar faixa e o compositor de post também são camadas, subtítulo da campanha quebra em vez de cortar com "…", e o formulário de nova campanha,
  o detalhe da campanha e a capa em tela cheia são camadas `useHistoryOverlay` (voltar do celular fecha só a de cima; passo `presave voltar` em
  `meus-lancamentos-2-3.mjs`). A auditoria padrão já mede a aba (`meus-lancamentos-presave`). Mudança vale também para `/empire-play/gestao-presave` (versão anterior).
- **🚀 na lista do Fórum** (`FO-18`): `useListasForum` lê `/api/presave/banners-ativos` (a leitura do carrossel/Para você, cache de 5 min) e
  `presaveIdsAtivos` (`src/lib/forum/lista.ts`) marca só álbum com campanha ativa. +1 pedido na abertura da lista: teto do `/empire-play/forum` 6 → 7
  (`tetos-2-3.json`, campo `extra`).
- Roteiros: `meus-lancamentos-2-3.mjs` (blocos `entradas,lista,publicar,editar,presave,jogador,larguras`; ids `ED-lista-*` e `PS-*`) e `forum-2-3.mjs` (bloco `presave`).

## Fase 2 + 3 — Entrega 2 (página do lançamento, Meus lançamentos, editor e 🚀 do Fórum)

Estado: **Entrega 2 pronta** (Tasks 14–20, commits `5b2ae36..` até o `docs(2+3): fase concluída`), esperando o OK do dono para ir ao
main. Branch `claude/brave-hopper-ltcfs6`. Plano e design como na Entrega 1. Inventário "o que aparece hoje": 64 ids novos (TP, ED, PS),
todos conferidos por `inventario-2-3.mjs` com `ENTREGA=1` e `PENDENTES_ATE` vazio. A versão anterior continua idêntica nas telas que já
existiam (`anterior-igual`).

### O que existe e onde fica
| O quê | Onde | Notas |
|---|---|---|
| Página do lançamento (álbum, música, vídeo) | `src/components/Lancamento/beta/PaginaLancamento.tsx` + `ConteudoAlbum/Musica/Video.tsx`, `CabecalhoLancamento`, `CartaoComentarios`, `ListaComentarios`, `LetraAcompanhando` | abre por tocar na lista do Fórum ou pelo link `?id=`; regras puras em `src/lib/lancamento/*`; leitura do tópico em `useTopicoBeta.ts` |
| Pilha de páginas (álbum → música → álbum) | `usePilhaLancamento.ts` | "Ver tópico" e "Do álbum" abrem a outra página POR CIMA; voltar fecha só ela |
| ⋯ da página | `itensMenuLancamento` (+ `ActionSheet`) | jogador comum: Compartilhar e Reportar conteúdo errado; dono do artista soma Editar lançamento; admin soma Editar tópico, Marcar como pendente e Excluir tópico. "Editar tópico" é `navega: true` |
| Comentar | `CommentModal` de hoje, reaproveitado, com "Com/Sem avaliação" | nota de música e álbum nunca aparece (vai só para o Metacritic da Imprensa); resposta não conta como comentado |
| Meus lançamentos | `src/components/Lancamento/beta/MeusLancamentos.tsx`, `FolhaPublicarFaixa.tsx`, `AbaPreSave.tsx`; rota `/meus-lancamentos` | detalhes na seção "Meus lançamentos (Task 18)" acima |
| Editor de lançamento | `EditorLancamento.tsx` + `useEditorLancamento.ts`, `EditorCampos`, `EditorCapaMidia`, `EditorTracklist`, `EditorEncarte`, `EditorLetraExtra`, `FolhaAdicionarFaixa`, `PecasEditor` | camada por cima de Meus lançamentos (`useHistoryOverlay`); o editor manda os MESMOS pedidos, com o MESMO corpo, do `EditModal` de hoje |
| 🚀 pre-save na lista do Fórum | `useListasForum`, `presaveIdsAtivos` em `src/lib/forum/lista.ts` | só álbum com campanha ativa; +1 pedido (teto 6 → 7) |
| "Continue ouvindo" com álbum atual | o Tocar da página do álbum registra o álbum | |

### Regras que a Entrega 2 fixou
- **Todo caminho de "fechar" tem de provar "mais um voltar cai na tela anterior".** Roteiro que só olha a barra de endereço não vê
  entrada de histórico sobrando. Foi assim que a revisão final achou I1 (seta "‹ Fórum" de uma página aberta por link) e I2 (Editar
  tópico do admin): `lancamento-2-3.mjs` agora faz o voltar seguinte depois de cada fechamento (seta, X, EditModal, encarte).
- **Nada de `router.navigate({ replace: true })` com camada aberta**: o replace apaga o estado das camadas e deixa entrada órfã. O
  `ForumBeta` espera a entrada da camada sair e só então troca a URL (`history.replaceState` com `router.buildLocation`).
- **Ação de menu que muda de tela é `navega: true`** (o EditModal só monta depois que a folha saiu do histórico).
- **A EDIÇÃO CHARTS só recebe A:Q**, nunca apagar linha (teste do controlador com planilhas falsas, `scripts/editor-edicao-charts.test.ts`;
  na música exige escrita não vazia).
- **Troca de tela mantendo a rota se prova comparando o corpo dos pedidos** (`editor-2-3.mjs`, `PERTURBAR=titulo|letra` tem de reprovar).
- Teto de pedidos: `/empire-play/forum` passou de 6 para 7 por causa do 🚀 (campo `extra` em `tetos-2-3.json`; decisão R5, aprovada pelo dono).

### Conferência (como rodar)
`scripts/conferir-tv.sh` completo (~65 min; rodar solto do terminal: `setsid nohup scripts/conferir-tv.sh > log 2>&1 &`). Os roteiros
rodam contra o `dist`: **sempre `bun run build` antes** e subir `bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --port 8799`
(em laço de reinício, ele cai). Roteiros da Entrega 2: `lancamento-2-3.mjs`, `meus-lancamentos-2-3.mjs`, `editor-2-3.mjs`,
`forum-2-3.mjs` (bloco `presave`), `inventario-2-3.mjs`, `tetos-2-3.mjs`, `anterior-igual`, auditoria `tv-beta-auditoria.mjs`
(telas novas: lancamento-musicas/-albuns/-videos, letra, encarte, folha-menu-lancamento, meus-lancamentos, folha-publicar-faixa,
editor-musica/-album/-video e as folhas do editor, em 320/390/1300 e deitado).
**Base da versão anterior (`:8796`)**: a base do `anterior-igual` é SEMPRE o **merge-base da branch com o `main`**
(`git merge-base HEAD origin/main`; na fase D, `0e56c0a7`) — base de fase antiga prova "igual à versão de duas fases
atrás", não à de hoje, e foi o que travou o merge da fase D até ser corrigido. Receita:
`git worktree add /home/user/base-faseD $(git merge-base HEAD origin/main) && cd /home/user/base-faseD && bun install && bun run build`,
depois `scripts/laco.sh /home/user/base-faseD 8796`. O `bun install` e o `bun run build` das duas pastas rodam **em
paralelo** (~15 s cada). O worktree **não sobrevive** à conversa (o contêiner é descartado): recriar a cada vez.
`BASE_SALA` aponta para a mesma base desde a fase D — a sala fixa (`?sala=ao-vivo`) já existe no merge-base. Remover
com `git worktree remove` no fim.
**Capturas versão anterior | Beta** com legenda: `docs/superpowers/capturas/fase-2-3-entrega-2/` (legendas em `legendas.json`; refazer com
`LEGENDAS=docs/superpowers/capturas/fase-2-3-entrega-2/legendas.json FOTOS=<pasta> CENAS=lancamento-album,... node scripts/navegador/lado-a-lado-2-3.mjs`;
390 px, deviceScaleFactor 2). Aqui a comparação é com a versão anterior do próprio app (não há protótipo para todas as telas); a
versão anterior vem do mesmo `dist` com o aparelho no estado "anterior".

### Limites conhecidos (decididos ou herdados)
- Auditoria: as telas NOVAS passam em todos os tamanhos; reprovam só peças antigas reaproveitadas (ver "Correções aprovadas pelo dono").
- Popup Shop/Info da página do lançamento não tem entrada de histórico (voltar sai da página) — pendente.
- Álbum antigo (`albuns-antigos`) continua na tela de hoje, com o Excluir.
- O texto do ED-3 promete apagar a capa do Drive; o backend não apaga (igual a hoje).

### Pendências (Minor da revisão final, não corrigidas)
`tirarId` sem limpeza (Minor); `setTimeout(fechar, 1200)` sem limpar; "Editar lançamento" aparece com atraso para o dono (consulta
preguiçosa); vídeo sem `dados.link` mostra play com link falso; filtro "Tipo" de Mais vídeos; `CatalogoBeta tela="album"` talvez sem
uso; guarda do `DesvioCatalogo` sem cobertura observável; `carregarFaixas` engole erro; `fields!.audioUrl` com `!`; refs de linha
"hoje" desatualizadas no inventário (ED-3/8/9/15); `GET /api/presave/minhas-campanhas` sem `jogadorId` (decisão do dono, ver
`proximos-passos.md`).

## Fase D — Desempenho e fluidez (Entrega D-I, 08/12)

Pedido do dono: *"entender por qual motivo há uma lentidão ao carregar os tópicos do fórum… deixá-lo fluido…
garantir a leitura gratuita"*. A fase não otimiza por palpite: **toda correção tem número antes e número depois.**

### Como medir (vale para qualquer tarefa da fase)
- **`bun scripts/medir-custo-servidor.ts`** — roda o backend de verdade em processo, com o Google e o D1 falsos, e
  diz por rota: quantas chamadas ao Google (`sheets`), quantas viagens ao D1 (`d1`) e **qual aba e qual faixa de
  células** cada leitura pediu. `--gravar` grava o "antes" em `scripts/navegador/custo-servidor.json`;
  `--conferir` (no `conferir-tv.sh`) **reprova qualquer rota que fique mais cara que o gravado**. `--rota <prefixo>`
  mede uma só.
- **Por que não pelo navegador:** os roteiros de `scripts/navegador/` respondem `{}` a todo `/api/*`
  (`instalarRotas`), então nenhum deles chega ao servidor. O número de pedidos por tela continua vindo do
  `medir-pedidos.mjs`; o custo de cada pedido vem do medidor acima.
- **`x-custo` na resposta** (`sheets=N;d1=N;ms=N`) só aparece com a chave `medicaoCusto.enabled` ligada no KV
  (`home-config`), e a leitura dessa chave **nunca é esperada** no caminho do pedido (vale um memo por isolate,
  atualizado em segundo plano) — medir não pode deixar o app mais lento.
- O número é um **piso** (com planilha e D1 falsos, sem rede): serve para comparar antes/depois e para achar
  leitura de aba inteira, não para prever latência real.

### Antes → depois da D-I (medido, frio, por rota)
| Rota (tela) | Antes | Depois | O que mudou |
|---|---|---|---|
| `/api/notificacoes` (sino: `/`, `/perfil`, `/tv`) | 1 chamada, aba `Notificacoes` **inteira**, sem cache | **0 chamadas**, 2 consultas D1 por índice | notificações no D1, aba recebe cópia pela fila (Task 2) |
| `/api/empire-play/forum/musicas/<id>` (tópico) | 5 chamadas, 5 abas inteiras | **4 chamadas** | a aba `Usuários` saiu do caminho (mapa compartilhado) |
| `/api/forum/comments` (reserva do tópico) | 4 chamadas, 4 abas inteiras (`A:ZZ`) | **3 chamadas**, 3 abas em `A:G` | sem `Usuários`; só as colunas que a resposta usa (Task 3) |
| `/api/forum/meus-comentarios` ("✓ você comentou") | 3 abas inteiras (`A:ZZ`) | 3 abas em `A:H` | só as 4 colunas que a rota olha |
| Empirefork (`/acervo`) | aba `Usuários` inteira **a cada abertura**, sem cache | do mapa compartilhado | era a 3ª cópia do mesmo mapa |
| **Total das 50 rotas de jogador** | 62 chamadas ao Google | **61** (59 com as duas viradas de estado) | — |

Honestidade sobre o tamanho do ganho: a D-I tirou **uma** leitura de aba inteira do caminho do jogador e estreitou
seis para as colunas usadas. **28 das 50 rotas ainda leem aba de comprimento inteiro** — é o trabalho da D-II, que
ataca por impacto medido. O que a D-I entrega de mais valioso é o **medidor** e a **trava** (`--conferir`): daqui
para frente nenhuma correção pode piorar outra rota calada.

### Regras que a D-I fixou
- **Cache de aba inteira só com invalidação pela ação do jogador.** O mapa `id -> foto do perfil` vale 10 min
  (`backend/src/services/fotoPerfilPorId.ts`), mas quem troca a própria foto limpa o mapa na hora
  (`updateProfileController`) — ninguém vê a própria ação não refletir. TTL curto "por segurança" é o que havia
  antes (20 s) e custava uma leitura da aba inteira a cada 20 s por isolate.
- **Um mapa por informação, não um por arquivo.** O mesmo `id -> foto` existia em três cópias, com três caches
  diferentes. Antes de criar um cache, procurar se a informação já tem um.
- **Faixa de células explícita em toda leitura nova** (`readValues(aba, "A:G")`): a faixa é o contrato do que a
  resposta usa, e um comparador reprova quem estreitar demais.
- **Virada por estado, nunca por deploy.** Trocar a fonte de uma tela (planilha → D1) passa por
  `migrar` → `ligar` (que **recusa se as contagens não baterem**) → `desligar` instantâneo; D1 vazio ou com erro cai
  na planilha. Nada desaparece da tela porque o espelho estava atrás.
- **Comparador obrigatório:** o caminho antigo, copiado, e o novo rodam sobre as mesmas abas falsas e o JSON tem de
  ser igual campo a campo e na mesma ordem (`scripts/forum-comentarios-d1.test.ts`,
  `scripts/notificacoes-d1.test.ts`). Todo comparador vem com prova de mutação: estragar o código novo tem de
  reprovar o teste.

### Conferência (como rodar)
`PULAR=navegador bash scripts/conferir-tv.sh` cobre a fase D sem servidor (inclui `--conferir` do medidor e os
testes do medidor). O completo precisa do `:8799` (este repositório) e do `:8796` (base da fase D, merge-base
`0e56c0a7`, que serve a `BASE_ANTERIOR` e a `BASE_SALA`) — `bun run build` em cada pasta e
`scripts/laco.sh <pasta> <porta>` em laço de reinício (o `wrangler dev` cai sozinho numa conferência de ~1 h; a
etapa que pega a queda é **repetida uma vez** pela peneira `servidor_caiu`, provada por
`scripts/checar-peneira-servidor-caiu.sh`).

### Limites conhecidos (D-I)
- A fonte dos comentários do Fórum **continua a planilha** no caminho de reserva, de propósito: os espelhos de
  música e álbum não guardam a linha da planilha (`comentarios_videos` guarda), então o `id` e o `replyTo` de hoje
  não sairiam iguais, e os espelhos são incompletos por construção (ver `forumD1Incompleto.ts`) — ler só do D1
  poderia **esconder comentário de verdade**. O caminho rápido pelo D1 do tópico (rota principal) já existe e
  continua valendo.
- A foto nova de **outro** jogador pode levar até 10 min para aparecer nos comentários (quem troca vê na hora).
- O sino custa 2 consultas D1 onde antes custava 1 leitura do Google: mais barato em dado lido, não em número de
  viagens.

## Fase D — Entrega D-II (varredura do resto, 08/12)

O dono escolheu os quatro grupos que entram, e no meio da entrega pediu também
a rota do tópico do Fórum, que **deu 503 em produção** em 08/12 ("IT'S OVER",
"Theatrical") e respondia entre 0,3 e 5 s.

### A peça nova: cache compartilhado no KV

`backend/src/services/cacheKv.ts`. O `shortCache` guarda **por isolate** — isso
resolve o pedido repetido do mesmo jogador, mas o isolate do Worker é trocado o
tempo todo, então a cada isolate novo alguém paga a leitura inteira de novo.
Para dado **igual para todos** e que muda só por ação de admin, o lugar certo é
o KV: um `get` barato no lugar de várias leituras do Google, válido para todos
os isolates.

```ts
import { lerOuMontar, TTL_CACHE_COMPARTILHADO_S, invalidarNoKv } from "../services/cacheKv";

const lista = await lerOuMontar("acervo:Revistas", TTL_CACHE_COMPARTILHADO_S, () =>
  googleSheetsService.principal.readValues("Revistas"),
);
```

Três regras, e elas não são negociáveis:

1. **TTL de 30 min (`TTL_CACHE_COMPARTILHADO_S`), nunca menos.** O plano
   gratuito dá **1.000 gravações de KV por dia**. A 10 min, sete chaves já
   encostam no teto (7 × 144 = 1.008). A conta está na seção 8.2 de
   `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md` — TTL mais
   curto obriga a refazer a conta.
2. **Quem precisa de dado fresco invalida, não encurta o TTL.** O cache de
   isolate dentro do `lerOuMontar` vale no máximo 60 s, então o que foi
   publicado aparece para todo mundo em até 1 min mesmo nos isolates que o
   `invalidarNoKv` não alcança.
3. **Nada por jogador no KV.** Dado de uma pessoa só não é cache
   compartilhado — isso é consulta ao D1.

### Invalidação automática: o índice `DERIVADOS_POR_ABA`

Em `cacheKv.ts` existe uma tabela **estática** "aba da planilha → chaves que
derivam dela", e o `invalidateReadCache` do `googleSheetsService` a consulta.
Como essa função é o único ponto por onde **toda** escrita passa
(`updateValues`, `updateValuesBatch`, `appendRow`, `appendRows`,
`clearValues`), nenhum caminho de gravação precisa lembrar de invalidar nada —
inclusive os controllers de admin que ninguém vai reler.

- **Chave nova que derive de aba entra nessa tabela.** Sem isso ela só vence
  pelo TTL. Há um teste estático que reprova se o gancho sair do
  `googleSheetsService`.
- **A tabela é estática de propósito.** Um registro que cada controller
  preenchesse perderia a invalidação justamente no isolate que gravou, se esse
  isolate nunca tivesse carregado o controller.
- **Aba escrita o tempo todo NÃO entra.** A `Usuários` é escrita por sessão,
  prestígio e nome, nada disso ligado a foto, e cada invalidação é uma operação
  de escrita no KV. Só a troca de foto invalida o mapa de fotos
  (`invalidarFotos`).

### Antes → depois da D-II (medido, por rota)

| Rota | Antes | Depois (frio) | Com o KV morno |
|---|---|---|---|
| `/api/awards/todos` | 1 + N leituras (uma por premiação) | igual | **0** |
| `/api/acervo/revistas` | 1 aba inteira | igual | **0** |
| `/api/acervo/pitchfork` | 2 (edição + aba de interações) | igual | **1** (interações ficam ao vivo) |
| `/api/empire-play/forum/musicas/:id` | 5 abas | **4** | **2** |
| `/api/empire-play/forum/videos/:id` | 3 abas | **2** | — |
| `/api/empire-play/forum/albuns/:id` | 3 abas | **2** | — |
| `/api/empire-play/albuns` e `/playlists` | 1 aba `Musicas` inteira | **1** (planilha só com espelho vazio) | **0** com espelho povoado |

"Frio" é isolate novo com o KV vazio — o pior caso. O número que o jogador
sente na prática é o da última coluna.

### Regras que a D-II fixou

1. **Leitura de aba sempre com faixa de células.** As abas de comentário vão a
   `A:H` (A tópico, B jogadorId, C jogador, D texto/nota, E/F reações e data,
   G reply_to, H marca "sem avaliação"). Sem faixa é `A:ZZ`, a largura inteira.
   Catraca: `scripts/leituras-sem-faixa.ts`.
2. **Mapa repetido vira um só, com invalidação de verdade.** O mapa id → foto
   existia em três cópias, cada uma com o seu cache (ou nenhum). Agora é
   `fotoPerfilPorId.ts`, uma vez, no KV.
3. **Espelho do D1 vazio nunca prova "não tem nada".** `musicasDoD1OuPlanilha`
   cai na planilha quando o espelho volta vazio. O `lancamentos-recentes` fazia
   o contrário e devolvia tela vazia — era bug latente, corrigido aqui.
4. **Não trocar lento por caro.** As três rotas que passaram a ler
   `SELECT * FROM musicas` (~1.000 linhas) ganharam cache de 60 s por isolate,
   invalidado dentro de `buildMusicaUpsertStatement` (único ponto por onde todo
   caminho de gravação passa). Sem ele, a conta do D1 subiria de ~560 mil para
   ~3 milhões de linhas/dia.
5. **Aba legada é cacheada, não pulada.** Nada no backend escreve
   `Comentarios`, `Comentarios_EmpirePlay` e `Topicos_EmpirePlay`, mas provar
   que estão **vazias** exigiria ver a planilha do dono. Comentário antigo de
   verdade não pode desaparecer para a tela abrir mais rápido.

### Conferência (como rodar)

```bash
bun scripts/medir-custo-servidor.ts --conferir   # reprova piora por rota
bun scripts/leituras-sem-faixa.ts --conferir
bun scripts/polling-sem-visibilidade.ts --conferir
bun scripts/replace-com-camada.ts --conferir
bun scripts/cor-sem-token.ts --conferir
PULAR=navegador bash scripts/conferir-tv.sh      # tudo acima, 1 linha por etapa
```

### Limites conhecidos (D-II)

- **`Comentarios_Musicas` ainda é lida por tópico aberto** (agora `A:H`, ~90%
  menos payload, mas todas as linhas). Só `Comentarios_Albuns` e
  `Comentarios_MV` têm espelho no D1. Criar o de músicas é do tamanho da
  migração de álbuns (aba espelhada + sync + comparador de admin). Se o 503
  voltar, **esse** é o próximo passo, não mais cache.
- **O filtro "regra 3" de `comentarioPertenceAoTopico` varre todo valor curto
  do registro.** Com `A:H`, um comentário cujo id do tópico só existisse numa
  coluna depois de H deixaria de casar. Não é verificável sem a planilha do
  dono; a `/api/forum/comments` já foi para `A:G` antes, então `A:H` é mais
  largo que o que já está publicado. Se algum comentário "desaparecer", é uma
  linha: `FAIXA_ABAS_COMENTARIO` em `empirePlayController.ts`.
- **`/api/busca` continua lendo 3 abas por busca digitada.** Mover o índice
  para o KV exigiria um ponto de invalidação no fluxo de publicação que não
  existe, e esticar a defasagem de 60 s para 30 min quebraria "buscar o que eu
  acabei de publicar".
- **`/social` continua em 5 leituras de aba inteira, 0 D1.** É a entrega E1 da
  **fase 4**; a fase D não repete o trabalho dela de propósito.
- **O `ms` do medidor não é latência real** (a planilha e o D1 falsos são
  instantâneos). O que ele prova é o número de leituras; o tempo real só
  aparece na prévia publicada.

## Fase D — Entrega D-III (percepção de velocidade, 08/12)

As duas primeiras entregas atacaram **quantas leituras** cada tela paga. Esta ataca o
que a pessoa **vê enquanto espera** — a parte de desempenho que milissegundo nenhum
mede. Pedido do dono na Task 12 do plano: *"esqueleto/placeholder em vez de tela
branca"*.

### O achado: miolo branco em 11 das 18 telas

Medido pelo roteiro novo (`scripts/navegador/percepcao-d.mjs`, `/api/*` a 3 s): aos
700 ms, **11 das 18 telas do caminho de jogador não tinham nem esqueleto nem texto**
dentro do `<main>`. Causa única em todas:

```tsx
<Suspense fallback={<main className="min-h-[50vh]" />}>   // caixa VAZIA
```

enquanto o pedaço (`lazy`) da tela chega. No `/charts` era uma caixa fixa vazia com as
variáveis da casca. Os esqueletos já existiam **dentro** das telas (`EsqueletoLinhas`,
`EsqueletoGrade`) — mas eles só desenham depois de o pedaço chegar, e o branco era
justamente antes disso.

### A peça nova: `EsqueletoTela`

`src/components/Casca/EsqueletoTela.tsx`. É o que aparece **antes de o pedaço da tela
existir**, então:

- **Tem de estar FORA do `lazy()` da tela.** Se estivesse dentro, chegaria junto com o
  pedaço que ela existe para cobrir, e não cobriria nada. Por isso é import estático —
  o empacotador a deixa junto do pai ou num pedaço pequeno à parte, e nos dois casos ela
  chega antes. Em troca ela entra no que o navegador baixa antes, então: nenhum `lazy`,
  nenhum import de peça do Catálogo, nenhum hook, nenhum ícone de biblioteca — só `div`
  com tokens de cor. Peça pesada aqui troca branco por app mais lento.
  **Medido:** 1.058 bytes de JS minificado no app inteiro (0,013%), com dois builds, um
  deles com a peça devolvendo `null` — tabela 8.5 do
  `docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.
- **Props:** `forma` (`"lista"` = linhas, `"grade"` = capas/pôsteres), `abas` (fileira de
  pílulas no topo, que quase toda tela do Beta tem), `n` (quantos itens) e `raiz`
  (`"main"` por padrão; `"div"` para o esqueleto que fica **dentro** de uma tela que já
  tem `<main>` — `<main>` dentro de `<main>` é HTML inválido).
- **Marca:** `aria-hidden="true"` + `data-estado="carregando"`, igual aos esqueletos que
  já existiam. É por essa marca que o roteiro reconhece "está carregando".
- **Movimento:** `animate-pulse motion-reduce:animate-none` — "reduzir movimento"
  desliga a pulsação sem precisar de hook.

Trocada em 10 lugares, **todos no ramo Beta** (a versão anterior não é tocada): `/charts`,
`/empire-play`, buscar, biblioteca, gênero, fórum, meus-lançamentos,
`empire-play/album/$id`, e os dois `Suspense` de **segundo nível** dentro de
`CatalogoBeta` e `ChartsBeta`. Mais o fórum esperando o estado do Beta no 1º uso com link
direto (eram até 3 s de branco).

### As duas checagens (e por que são duas)

| Checagem | O que pega | Custo |
|---|---|---|
| `scripts/navegador/percepcao-d.mjs` | o que a pessoa VÊ: 18 telas × 3 regras, com `/api/*` a 3 s | ~2 min, precisa do `:8799` |
| `bun scripts/suspense-vazio.ts --conferir` | caixa vazia em QUALQUER arquivo, inclusive tela que ninguém pôs no roteiro | ~1 s, estática |

O roteiro tem três regras por tela: (1) aos 700 ms o `<main>` mostra esqueleto **ou**
texto; (2) quando a resposta chega, a tela **muda** (cai esqueleto ou aparece texto); (3)
nenhum erro no console. Hoje: **54/54**.

**A regra 2 compara com o estado ESPERANDO** (pedaço já carregado, resposta ainda não),
não com a 1ª foto. Comparar com a 1ª foto faz o JavaScript chegando contar como "a tela
andou", e a regra nunca morde — foi assim que a primeira versão dela aprovou uma tela
presa no esqueleto. `node scripts/navegador/percepcao-d.mjs --prova` tira a 3ª foto
**antes** de o dado chegar e exige a reprova; é etapa própria do `conferir-tv.sh`.

A catraca estática é estreita de propósito: **não** conta `fallback={null}` (escolha
legítima para o que não ocupa espaço: modal, portal), nem componente em maiúscula, nem
caixa com algo dentro, nem o `fallback` de imagem do `SmartImg`, nem exemplo **citado em
comentário**. A primeira versão dela contava 47 por pegar justamente os `fallback` de
imagem e os comentários que a documentam — catraca larga aprova qualquer coisa, calada.
App inteiro hoje: **0 caixas vazias**.

### Capturas antes | depois

`docs/superpowers/capturas/fase-d-entrega-3/` (legendas em `legendas.json`; refazer com
`node scripts/navegador/capturas-d3.mjs` com os dois servidores de pé). Cada PNG é a MESMA
tela no MESMO instante (700 ms depois de abrir, `/api/*` a 3 s): à esquerda o servidor
`:8796` (merge-base `0e56c0a7`, código publicado antes da fase), à direita o `:8799`. É
antes/depois de verdade — dois commits rodando lado a lado, não simulação. Telas: Charts,
Catálogo › Início, Fórum (lista) e Meus lançamentos, as que mudaram de visual.

### Tela nova do Beta (regra fixada)

Tela que carrega o conteúdo por `lazy` usa `EsqueletoTela` no `fallback`, nunca
`<main className="min-h-[50vh]" />`. Tela nova no caminho de jogador entra na lista
`TELAS` do `percepcao-d.mjs`.

### Limites conhecidos (D-III)

- **Os milissegundos medidos são do `wrangler dev --local` neste contêiner**, com o
  navegador frio e sem cache de HTTP. O que o roteiro prova é a **ordem** das coisas
  (esqueleto antes do dado, dado muda a tela), não o tempo que o jogador vai ver.
- **O roteiro abre 18 telas, não todas.** Detalhe de álbum, playlist, editor e as folhas
  ficam de fora — a catraca estática é que cobre o resto do app.
- **Tempo de cache do React Query por domínio já existia** desde a fase 2+3
  (`src/lib/consultas.ts`: `aoVivo` 30 s, `catalogo` 5 min, `social` 30 s, com
  `refetchOnWindowFocus` só fora do catálogo). As consultas que não declaram domínio caem
  no padrão do `QueryClient` (`staleTime` 60 s, `gcTime` 5 min, sem refetch no foco).
  Varrer o app inteiro para declarar domínio em cada `useQuery` mudaria comportamento de
  muitas telas e **não** está nesta entrega.

## Fase 4 — Entrega E1 (Empire Social no D1, 09/12)

A E1 tira o Social da planilha **por baixo**: nenhuma tela mudou de visual (só a frase da Config de perfil, R8). O que
mudou é de onde sai o dado, quanto custa e como o número de seguidores nasce. A tela nova do Social (Beta) é a E2.

### O que existe e onde fica
| Peça | Arquivo |
|---|---|
| Tabelas (9, com `social_banner`), carga, leitura paginada, escritas, liga/desliga | `backend/src/services/socialDbService.ts` (e `d1/schema.sql`, igual — `scripts/schema-vs-servico.ts` confere) |
| Controllers do Social (D1 quando o estado é `on`, planilha como sempre quando não) | `backend/src/controllers/socialController.ts` |
| Seguidores calculados, pesos, contadores "desde sempre" | `backend/src/services/socialSeguidores.ts` (a conta pura e `formatarSeguidores` ficam em `src/lib/social/seguidores.ts`, usada também pela tela do admin) |
| Admin: `migrar`, `contadores`, `ligar`, `desligar`, `status` | `POST/GET /api/admin/social-d1/<ação>` (`adminMigrarSocialD1Controller.ts`) |
| Admin: pesos dos seguidores | `GET/POST /api/admin/social-pesos` + bloco em `/beta-admin` (`src/components/Beta/BlocoPesosSeguidores.tsx`, aba "Seguidores do Social") |
| Paginação no app (feed, Início, perfil do artista) | `src/routes/social.tsx`, `src/lib/inicio/leituras.ts`, `src/routes/artistas.$nome.index.tsx`, `listarPostsSocial` em `src/lib/api.ts` |
| Tetos de pedidos | `scripts/navegador/tetos-4.mjs` + `tetos-4.json` (+ `progresso-4.json`) |
| Exceção nomeada dos seguidores | `scripts/navegador/anterior-igual.mjs` (prova: `anterior-igual-prova.mjs`) |

Estado por aba em `catalogo_estado_aba` (`Social`: `off` / `on` / `carregando` / `pausado`). **Ordem para ligar:**
`migrar` (carga + conferência de contagem) → `contadores` (monta os contadores "desde sempre", recusa com 409 se a
leitura já está ligada) → `ligar` (409 se a planilha e o D1 têm contagens diferentes). `desligar` volta tudo para a planilha.

### Antes → depois (medido pelo `scripts/medir-custo-servidor.ts`, em processo, Google e D1 falsos)
| Rota | Antes (planilha) | Depois (D1 ligado) |
|---|---|---|
| `GET /api/social/posts?limite=20&ordem=data` (a chamada da tela) | 2 leituras (`SOCIAL_POSTS!A:M`, `SOCIAL_PERFIS!A:H`) | **0** |
| `GET /api/social/posts?autor=…&limite=20` (perfil do artista) | 2 | **0** |
| `GET /api/social/perfis` | 1 (aba inteira) | **0** |
| `GET /api/social/news` | 1 (aba inteira) | **0** |
| `POST /api/social/curtir` | 7 (inclui `SOCIAL_POSTS` inteira, 1 gravação) | **2** (só prestígio e aviso ao dono, que são outras abas) |
| `POST /api/social/comentar` | 5 | **2** |
| `GET /api/social/banners` | 1 (aba inteira) | **0** (Task 7b) |
| **`/social` inteira (posts + perfis + news + banners)** | 5 leituras do Google | **0** |

Pedidos de rede por tela (navegador, `tetos-4.json`, base medida na versão anterior em `:8798`): `/social` 6 → teto 8;
rolar 3 páginas do feed 6 → teto 11 (cada página é 1 pedido, o que a abertura já pediu não se repete); perfil do
artista 9 → teto 11.

### Regras que a E1 fixou
1. **Cada ação é UM `d.batch`** (a mudança no D1 + o item da fila de backup + o contador). `batch` é transacional:
   nada de contador fora do batch da ação.
2. **A fila da planilha nunca usa `delete`** de linha: excluir post/comentário é `clear` do intervalo (mesma razão da
   regra da EDIÇÃO CHARTS — apagar linha desloca tudo abaixo). Escrita da fila só em A:M (posts) etc., como a aba de hoje.
3. **1 curtida por jogador por post é a chave primária** de `social_curtida (post_id, jogador_id)`, no banco, não no
   código (o duplo clique conta uma só). `analytics.likedBy` continua no post para a tela de hoje.
4. **Quem age é a sessão**, nunca o `tgId` do corpo (`donoDaRequisicao`); `tgId` diferente só vale para admin ("Ver como").
5. **Contadores só crescem**: excluir post, apagar comentário ou descurtir não baixam (spec 5.6.6). A curtida soma
   para o **dono do post** (`autor` + rede do post), não para quem curtiu.
6. **Seguidores**: artista = `P·posts + C·curtidas + M·comentários + R·reposts` (padrão `120 / 15 / 40 / 60`; o exemplo
   do spec, 48 / 900 / 210 / 30, dá 29.460 = "29,4 mil"); perfil de mídia (`telegram_id = "Todos"`) mantém o número da
   planilha. Seguindo = o digitado + o que `social_segue` tem. Os pesos ficam no KV `home-config`, campo `socialPesos`
   (valor torto cai no padrão **por campo**; o admin que digita valor torto recebe 400, não um padrão calado) e valem
   na hora depois de **Salvar pesos** em `/beta-admin`, com prévia "antes → depois" de um perfil real.
7. **Exceção nomeada `seguidores-formula`** (R8, decisão do dono): só dentro de elementos com `data-seguidores` o
   `anterior-igual` aceita diferença de texto/pixel; fora deles reprova como sempre. Imprime AVISO quando a rodada
   tinha caixa marcada e a diferença não ocorreu — a fase 6 remove a exceção e o atributo.
8. **Todo teste novo com `mock.module`** entra sozinho na etapa "testes isolados"; os que não usam (conversão, carga,
   paginação, leitura, validação) estão na etapa própria "testes do Social no D1 (fase 4)" do `conferir-tv.sh`.

### Conferência (como rodar)
`PULAR=navegador bash scripts/conferir-tv.sh` cobre a E1 sem servidor (schema, custo `--conferir`, todos os `social-*.test.ts`).
O completo (~65 min) precisa do `:8799` (este repositório) e do `:8798` (`/home/user/base-fase4`, commit `4fbfbf8`, o
main de antes da fase 4 — agora o padrão de `BASE_ANTERIOR`/`BASE_SALA`), cada um com `bun run build` e
`scripts/laco.sh <pasta> <porta>`. Só os tetos: `node scripts/navegador/tetos-4.mjs` (e `--gravar` para remedir a base).

### Limites conhecidos (E1)
- A **planilha segue como cópia**, atrasada pela fila (cron `despachanteFilaBackup`): quem edita a aba à mão com a
  leitura ligada vê a edição **não** aparecer no app até a próxima carga (que exige `desligar` antes).
- **Reposts** passaram a existir na E2 (Task 11, ver "Social do Beta"); antes disso o contador começava em 0.
- Banners (`social_banner`, 9ª tabela) entraram na 7b: cadastrar, editar e remover gravam no D1 e copiam a planilha pela fila no mesmo batch (remover = `clear` A:H, nunca apaga a linha). Com a leitura ligada (R15), a leitura segue o estado: **nenhum banner é um estado legítimo** (resposta `[]`, 0 leituras do Google); só um erro do D1 cai na planilha. A carga (`migrar`) trata aba de banners inexistente como vazia, mas um erro de rede/cota nessa aba aborta a carga.
- **Perfis com o estado `off` (R17)**: `/api/social/perfis` segue lendo o número da coluna G enquanto a tela de Config já
  fala em "uso real": a janela entre publicar e rodar `ligar` é de minutos e foi aceita.
- `d1` de `GET /api/social/posts` na medição vai de 0 para 1: é a leitura do estado do Social (`catalogo_estado_aba`), esperada.
- `ligar` recusa com 409 se `social_contador` está vazia e há posts ou perfis (R16): rode `contadores` antes.
- Os pesos mudam para todos em **até 1 minuto** (cache de isolate de 1 min; o KV é invalidado na hora, mas outros isolates não são alcançados).
- Stories (24 h), posts do artista aberto e o link direto `?postId=` não vêm da página do feed: o app os busca por
  `subtipo`+`desde`, `autor` e `id` (`GET /api/social/posts`), senão a paginação os esconderia.
- Remontar os contadores com a leitura desligada recalcula posts/curtidas/comentários só do que **existe** hoje: post já
  excluído deixa de contar nessa remontagem (por isso o `contadores` só roda antes de ligar).
- `social_segue` passou a ser escrita na E2 (`POST /api/social/seguir`); a tela de perfil que mostra o botão Seguir vem na Task 12.
- O erro de `tsc` em `adminAlbunsD1Controller.ts:175` é antigo e não é desta fase.

## Social do Beta (E2, Tasks 8–11)

- **Tela**: `src/routes/social.tsx` escolhe entre `SocialBeta` (Beta) e `SocialPage` (versão anterior, congelada). Peças em
  `src/components/Social/beta/` (`SocialBeta`, `FeedBeta`, `PostCard`, `FileiraStories`, `FolhaComentarios`, `FolhaRedes`,
  `FolhaInteragirComo`, `VisualizadorFoto`, `useAcoesPost`, `useRepostar`). Lógica pura em `src/lib/social/` (`abas`, `feed`, `interagirComo`).
- **Peças compartilhadas com a versão anterior**: `MidiaSocial`, `TikTokViewer`, `StoriesViewer`, `SocialPostComposer`. Prop
  `visual?: "antigo" | "beta"` (padrão `"antigo"`). Correção **invisível** (alvo de toque de 44 px por `::after`, entrada própria no
  histórico por `useHistoryOverlay`) vale nas duas versões; correção **visível** (contraste AA com hex, texto que quebra em vez de
  "…", tipografia mínima de 12 px) só no Beta, pela classe `.peca-visual-beta` em `styles.css`.
- **Abas**: Feed · Vídeos · Tá na Mídia · Imprensa (leva ao `/acervo`) · Perfis, em `ScrollRow`. Mídia e Perfis ainda usam a tela antiga
  embutida (`SocialPage embutida`); "Redes ▾" só aparece no Feed. `loadStories` roda nas duas versões (R18).
- **Paginação**: 20 por página (`useInfiniteQuery ["social","feed",modo,rede]`), próxima página a 600 px do fim, sem repetir post.
- **Repostar/Seguir**: `POST /api/social/repostar` (alterna) e `/api/social/seguir` (alterna ou `seguir:true|false`); o perfil precisa ser de
  quem pede ou público (`Todos`); perfil de mídia não segue (400). Só com o Social no D1 (senão 409). `social_repost_marca` nunca é
  apagada: o contador de reposts do dono só cresce (1 por artista+post) e o prestígio `repost` conta no máximo 1 por jogador por post.
  O prestígio do repost é **entregue desligado** (R9): sem a linha `repost` na aba Prestígio nada é somado. Não há item de fila: a planilha não tem coluna de repost.
- **Notificação** `repost_social` (sino, push, tela de Notificações do Beta e sino da versão anterior).
- Roteiros: `scripts/navegador/social-4.mjs` (blocos `casca`, `feed`, `repost`), `social-pecas-antigas.mjs`, `dados-social-4.mjs`.

## Fase 4 — Entrega E2 (Social do Beta, Tasks 8–15), o que ficou depois da Task 11

Complementa "Social do Beta (E2, Tasks 8–11)" acima (a frase de lá sobre "Mídia e Perfis na tela antiga embutida" ficou velha: a
Task 14 refez as duas abas e a Task 16 tirou a tela antiga embutida do Beta).

### Mapa dos arquivos (Tasks 12–15)
| Peça | Arquivo |
|---|---|
| Aba **Vídeos** (TikToks em tela cheia, 1 por tela, paginada) | `src/components/Social/beta/AbaVideos.tsx` (usa `TikTokViewer visual="beta" telaFixa`) |
| **Página de perfil única** por artista (`/social/perfil/$artista`, rede por `replaceState`, sem "Mensagem") | `src/routes/social_.perfil.$artista.tsx`, `PaginaPerfil.tsx`, `AbasDoPerfil.tsx`, `SigaTambem.tsx`, `useSeguirPerfil.ts`; lógica pura em `src/lib/social/perfil.ts` |
| Dados do perfil (D1; planilha só A:H no estado `off`) | `GET /api/social/perfil` e `GET /api/social/perfil/atividade` (abas Curtidas e Respostas), índice `idx_social_comentario_autor` |
| Abas **Tá na Mídia** e **Perfis** | `AbaMidia.tsx`, `AbaPerfis.tsx`, `buscarPerfis` (em `perfil.ts`) |
| Contexto compartilhado (quem sou eu, perfis, "Interagindo como") | `useContextoSocial.ts` + `contexto.ts` (usado por `SocialBeta`, `PaginaPerfil` e `AbaNews`) |
| **Configurar meus perfis** (`/social/perfis`, tela única) | `src/routes/social_.perfis.tsx`, `ConfigurarPerfis.tsx`; lógica pura em `src/lib/social/configurarPerfis.ts`; linha "Configurar meus perfis" no Meu Império |
| Roteiro | `social-4.mjs` (blocos `casca`, `feed`, `repost`, `videos`, `perfil`, `midia`, `perfis`, `config`, `link`, `seguir`, `erros`) |

### Regras que a E2 fixou
1. **Peça antiga reaproveitada** (composer, TikTok, Stories, e na E3 os modais da Imprensa): correção **invisível** (alvo de 44 px por
   `.toque-44`, entrada própria no histórico por `useHistoryOverlay`) vale nas **duas** versões; correção **visível** (cores em hex,
   texto que quebra em vez de "…") só no Beta, por `.peca-visual-beta` (R14). Os dois ganchos (`data-peca-social` e `toque-44`) são a
   exceção `ganchos-r24` do `anterior-igual` (aprovada pelo dono).
2. **`useImageCrop(opções, historico = false)`**: o recorte só tem entrada própria no histórico quando o chamador passa `true`, e só os
   caminhos do Beta passam (`ConfigurarPerfis`, `SocialPostComposer` beta, e `CreateModal` da Imprensa com `beta`). Estender à versão
   anterior é decisão do dono (R20).
3. **`?aba=` do Social sobrevive ao voltar**: trocar de aba grava `?aba=` por `replaceState` (sem nova entrada); Vídeos é camada (entrada
   própria) e fechar devolve a aba de antes.
4. **Link antigo `?artist=`** abre a página de perfil e **substitui** a entrada (nenhuma camada aberta ainda).
5. **Sem "Mensagem"** no perfil (decisão do dono); o botão Seguir tem 44 px e o "Seguindo" sobrevive ao recarregar; perfil de mídia não tem botão.

### Conferência (E2)
`node scripts/navegador/social-4.mjs` (todos os blocos, ~15 min), `social-pecas-antigas.mjs`, `social-i1.mjs`, `tetos-4.mjs`; unidades:
`social-perfil`, `social-perfis-busca`, `social-perfil-cache`, `social-perfil-api` (isolado), `social-configurar-perfis`, `social-feed`, `social-abas`.

## Fase 4 — Entrega E3 (Imprensa, Tasks 16 e 17)

A **News** saiu do Social do Beta e virou aba da **Imprensa** (`/acervo`), que no Beta tem 6 abas: **News · Revistas · Entrevistas ·
Forbes · Metacritic · Empirefork** (mais o atalho Awards de hoje, que é link e vem depois delas). A versão anterior fica como estava:
os 5 botões de hoje no `/acervo` e a aba News dentro do `/social`.

### Mapa dos arquivos
| Peça | Arquivo |
|---|---|
| Lógica pura (`ABAS_IMPRENSA`, `abaImprensaDaUrl`, `idInternoDaAba`, `destinoDoPostId`) | `src/lib/social/imprensa.ts` (teste `scripts/social-imprensa.test.ts`) |
| Fileira `ScrollRow` das 6 abas (Beta) e os modais | `src/routes/acervo.tsx` (`BarraImprensaBeta`, `RevistaViewer`, `EntrevistaViewer`, `CreateModal`, `CamadaComVoltar`) |
| Aba News (matérias, "Publicar notícia", ⋯ de quem publicou, leitura, editor, comentários) | `src/components/Social/beta/AbaNews.tsx` (usa `Folha`, `ActionSheet`, `FolhaComentarios`, `useContextoSocial`) |
| Marca da aba certa na fileira do Social | `itemSelecionado` em `src/lib/casca/fileiras.ts` (`/acervo` e o antigo `/social?aba=News` marcam "Imprensa") |
| Roteiro e dados | `scripts/navegador/imprensa-4.mjs` (blocos `abas`, `link`, `modais`), `dados-imprensa-4.mjs` |

### Regras que a E3 fixou
1. **Links antigos não quebram** (Beta): `/social?aba=News` e `/social?postId=<id de News>` (sino e Início mandam) vão para
   `/acervo?aba=News[&postId=<id>]` com `replace` (nenhuma camada aberta ainda, então um voltar a mais cai na tela de onde se veio);
   o `postId` abre a matéria uma vez. `destinoDoPostId(id, ehNews)` decide. Post comum continua nos comentários do Social. A versão
   anterior mantém o comportamento de hoje.
2. **O `/acervo` aceita os dois formatos de `?aba=`**: o novo (`News`, `Revistas`…) e o antigo em minúsculo (`revistas`, `entrevistas`,
   `forbes`, `metacritic`, `pitchfork`) que o Criar, o Início e as notificações já mandam. A versão anterior só reconhece
   `revistas`/`entrevistas`, como sempre. A aba de entrada do Beta é **News**.
3. **Notícia que veio de ação de turnê** continua abrindo os comentários da turnê (`fechar(depois)` + `navigate`).
4. **Consulta do `?postId=`**: devolve `null` (e não `undefined`) quando o id não é de post; antes a consulta falhava e o link de News
   nunca era reconhecido.
5. **Modais da Imprensa** (revista, leitor de páginas, entrevista, criar/editar revista e entrevista, página de texto, comentários do
   Empirefork): `toque-44` + entrada própria no histórico nas duas versões; `peca-visual-beta` só no Beta. Leitor da revista é uma
   **segunda camada** (o voltar fecha o leitor e mostra a capa). O botão de remover página usa `.toque-44-canto` (a área de 44 px fica
   dentro da miniatura, que corta o que passa da borda). **Admin de revista segue por `ehAdminPorIdLegado`** (o servidor só aceita o id
   antigo; trocar por `useIsAdmin()` é mudança de segurança, em entrega própria).
6. **Campo de texto não ganha área de toque invisível** (`::after` não vale em `<input>`): no Empirefork o campo de comentário só
   cresce (44 px) no Beta; na versão anterior o roteiro confere só botões.

7. **Metacritic e Empirefork (conteúdo antigo) entram na auditoria, sem exceção.** O conteúdo das duas abas fica dentro de um
   `div data-peca-social="imprensa-antiga"` com `toque-44` (nas duas versões, invisível) e `peca-visual-beta` (só no Beta). No Beta:
   botões e links com 44 px de altura de verdade (`min-height`), botão ativo das sub-abas com fundo sólido em vez do degradê, cores do
   selo de nota em hex e texto que quebra em vez de cortar com "…". Links (`<a>`) ganham a área de toque pelo seletor do atributo
   (`styles.css`). Nenhum envio, rota ou dado mudou.
8. **Cartão da News no Beta**: voltam o selo **"Exclusivo"** (sobre a capa) e o rodapé **"Leitura 2 min"** que o cartão de hoje mostra.
   São ganhos do Beta, ditos nas legendas das capturas: o botão ⋯ (Editar/Excluir) no cartão das matérias do próprio jogador e a leitura
   numa Folha no lugar do modal.
9. **A matéria do `?postId=` abre uma vez por visita**: o id consumido fica guardado em `AcervoPage` (acima da aba); trocar para
   Revistas e voltar à News não reabre a matéria sozinha (o `postId` continua na URL, de propósito, sem `replace` com camada aberta).

### Conferência (E3)
`node scripts/navegador/imprensa-4.mjs` (~25 min: `BLOCOS=abas,link,modais`; para investigar, `SO=revista,criar-revista LARGURAS=390`),
`env ETAPA=imprensa ANTES=http://localhost:8798 ROTAS="/acervo,/social" node scripts/navegador/anterior-igual.mjs`,
`bun test scripts/social-imprensa.test.ts`, e as telas `imprensa-*` do `tv-beta-auditoria.mjs` (`TELAS=imprensa-news,…`).

## Fase 4 — Fechamento (Task 18)

### Antes → depois (custo; `scripts/medir-custo-servidor.ts`, em processo, Google e D1 falsos)
| Rota | Antes (planilha) | Depois (D1 ligado) |
|---|---|---|
| `/social` inteira (posts + perfis + news + banners) | 5 leituras do Google | **0** |
| `POST /api/social/curtir` (a dívida que a fase D passou para cá) | 7 leituras, 1 gravação | **2** (prestígio e aviso ao dono, outras abas) |
| `POST /api/social/comentar` | 5 | **2** |
| `GET /api/social/perfil`, `/perfil/atividade` (rotas novas, E2) | — | **0** (4 consultas D1 cada) |
| `/acervo` no Beta | 4 leituras (revistas, entrevistas, metacritic, pitchfork) | **5 em `off`** (4 + `/api/social/news`, a aba de entrada: 1 leitura) e **4 em `on`**. O medidor agora enxerga isso (`ROTAS_EMPRESTADAS`: o resumo da tela soma a rota emprestada e o `--conferir` compara o resumo); o gravado de `/acervo` subiu de 4 para 5 (regravado só essa linha) |

Pedidos de rede por tela (`tetos-4.json`): `/social` 6 → teto 8 (medido 7); rolar 3 páginas 6 → 11 (10); perfil 9 → 11 (6).

### Limites conhecidos (decididos pelo dono)
- **R21 — o que NÃO volta da planilha**: `social_repost`, `social_repost_marca` e `social_segue` existem **só no D1**, sem item na fila de
  backup, porque a planilha não tem coluna para repost nem para o grafo de quem segue quem (a coluna H dos perfis é o
  `seguindo_digitado`, número cosmético). Consequência prática: se o D1 do Social for perdido, posts, curtidas e comentários voltam da
  planilha — **reposts e o grafo de seguir não voltam**.
- **R20**: a entrada do recorte de imagem no histórico só vale no Beta (ver regra 2 da E2).
- **R24**: exceção `ganchos-r24` do `anterior-igual` (só os dois ganchos, só no DEPOIS).
- Link antigo de News na versão anterior fica no `/social` (comportamento de hoje); só o Beta leva para a Imprensa.
- `SocialPage embutida` (o código da tela antiga para o Beta) não é mais usado: o Beta não embute mais a tela antiga. O código segue no
  `social.tsx` (a versão anterior é a mesma função); tirar o resto é limpeza da fase 6.

### Pendências (Minor; **nenhuma corrigida** — a revisão de fim de fase decide o que entra antes do merge)
1. `ConfigurarPerfis.salvar` não invalida `["social","feed"]`: avatar e @ velhos por até 30 s nos posts em cache.
2. `AbaVideos` mostra "Nenhum vídeo ainda" se a 1ª página não tiver vídeo, mesmo com `hasNextPage`.
3. Ícone `Play` ao lado do número de curtidas no `Tile` do TikTok (`AbasDoPerfil.tsx`) sugere visualizações.
4. O redirecionamento do `?artist=` roda em efeito: há um quadro do Social antes de ir ao perfil (o mesmo vale para o redirecionamento da
   News, `?aba=News`/`?postId=`, da Task 16).
5. `lerPostsDoD1({ids})` ordena até 40 linhas sem índice dedicado; "Marcados" olha só os 100 posts mais recentes.
6. `social-perfil-api.test.ts` faz `EXPLAIN` com `c.autor = ?` e não com o `IN (...)` novo: o uso do índice pelo `IN` não é provado por teste.
7. O teste da página de perfil confere por texto-fonte (`toContain`), frágil a reformatação.
8. `compararToque` junta ganho de alvo com inversão de empilhamento.
9. O botão Seguir não tem teste a 320 px.
10. `seguindoSocialController` deixa qualquer sessão ler os seguidos de qualquer artista.
11. ~~Da E3: Metacritic e Empirefork fora da auditoria~~ — **resolvida na rodada de correção**: as duas abas foram corrigidas no visual e
    no toque (regra 7) e a auditoria cobre as 6 abas, sem exceção.
12. ~~Da E3: ruído de HTML do `anterior-igual` (framer-motion, `opacity: 1`)~~ — **resolvida (R32)**: o `anterior-igual` ganhou o controle de HTML (`scripts/navegador/html-ruido.mjs`): quando o HTML difere, captura a mesma rota 3 vezes de cada servidor, aprende linha a linha o que muda sozinho e só aceita diferença que seja esse trecho, na mesma linha. Classe, texto ou linha que o controle não viu mudar continua reprovando (prova: `scripts/anterior-igual-html-ruido.test.ts` e mutação de um texto no `/acervo`).
    Também na conferência (R32): a 2ª chance de uma etapa vale quando o PID que escuta a porta mudou durante ela (o servidor reiniciou), com o motivo no log; `scripts/checar-peneira-servidor-caiu.sh` prova os dois sentidos.
13. **Da E3**: na versão anterior o recorte de imagem dentro dos modais da Imprensa (página da revista, capa da entrevista) não tem entrada
    própria no histórico (R20): o voltar com o recorte aberto fecha o modal que está por baixo.

### Passos do dono (publicar e ligar)
1. Publicar a prévia e **conferir o `/social` antes de ligar** (o estado começa `off`: tudo igual a hoje).
2. `POST /api/admin/social-d1/migrar` → ler o `status` (contagens dos dois lados e `ignoradas`).
3. `POST /api/admin/social-d1/contadores` (monta os seguidores "desde sempre").
4. `POST /api/admin/social-d1/ligar` — **recusa** se as contagens não baterem.
5. Se algo estranhar: `POST /api/admin/social-d1/desligar` (instantâneo, volta para a planilha).
6. Olhar os pesos em `/beta-admin` e ajustar se o número não agradar — sem publicar.

## Fase 4b — Social único (12/12)

O desenho do Empire Social no Beta passou a ser o da fusão aprovada pelo dono em 10/12
(protótipo `docs/superpowers/prototipos/2026-12-10-social-unico.html`). A **função** é a da fase 4 (D1,
paginação, repostar, seguir): a 4b trocou **só o desenho**, só no Beta, sem tocar no backend do Social.

### Mapa dos arquivos

| Peça | Arquivo | O que é |
|---|---|---|
| Lógica do cartão | `src/lib/social/cartao.ts` | densidade do post, curtidas de jogador, quem curtiu de verdade, anexos, `PROPORCOES_POST` |
| Cor do artista | `src/lib/social/artistaCor.ts` | anel da pílula e gradiente dos tiles, pelo NOME (10 duplas do protótipo) |
| Trilho de ações | `src/components/Social/beta/TrilhoAcoes.tsx` | curtir · comentar · repostar, em vidro, com o selo da curtida de jogador |
| Legenda | `src/components/Social/beta/LegendaExpansivel.tsx` | 4 linhas com corte limpo (nunca reticência) e "mais"/"menos" |
| Cartão | `src/components/Social/beta/PostCard.tsx` | duas densidades: `alta` (foto, texto por cima) e `rente` (texto, sem moldura) |
| Barra de identidade | `src/components/Social/beta/BarraIdentidade.tsx` | pílula "Interagindo como" + "+" de publicar, grudada sob a casca |
| Grade alta | `src/components/Social/beta/GradeAlta.tsx` | 3 colunas de tiles 9:16 com selo de vidro (Tá na Mídia e galeria do perfil) |
| Folha de curtidas reais | `src/components/Social/beta/FolhaCurtidasReais.tsx` | quem curtiu de verdade, honesta sobre quem não tem perfil |
| Tela do post | `src/components/Social/beta/TelaPost.tsx` | foto inteira como foi enviada, legenda completa, trilho deitado |
| Recorte | `src/components/ImageCropModal.tsx` | campo **opcional** `proporcoes` (1:1, 4:5, 9:16) — ausente, nada muda |
| Vídeos no computador | `src/components/Social/TikTokViewer.tsx` | `PalcoVideo`: palco 9:16 centrado acima de 1000 px, só no Beta |

### Regras que esta fase fixou

1. **Zero reticência no Social do Beta.** Nenhum arquivo de `src/components/Social/beta/` pode cortar texto
   com `truncate`, `line-clamp-` ou `text-ellipsis`: texto que não cabe QUEBRA. Catraca:
   `scripts/social-4b-sem-reticencia.test.ts`, com lista de exceções **vazia** de propósito.
2. **Cor sempre por token.** Os tokens da fase: `--vidro-acoes`, `--vidro-acoes-linha`, `--vidro-selo`,
   `--veu-midia`, `--texto-sobre-midia`, `--texto-sobre-midia-suave` e as 10 duplas `--artista-N-a/b`. Os de
   cima de foto têm o MESMO valor no tema claro, de propósito. Cuidado: a catraca `cor-sem-token` só pega cor
   **arbitrária** (`bg-[#...]`); `text-white` e `bg-black/55` passam por ela e precisam de olho humano.
3. **Nada de botão flutuante no Social.** Publicar mora na barra de identidade, em todas as larguras.
4. **Toda camada nova usa `useHistoryOverlay`** e troca de camada no MESMO toque reaproveita a entrada do
   histórico (medido contando `pushState`, não `history.length`).
5. **Peça compartilhada com a versão anterior só muda atrás de uma trava.** O recorte ganhou um campo
   opcional e o visualizador de vídeo um palco que só existe em `beta` e acima de 1000 px — sem eles, a
   árvore e os pixels da versão anterior ficam idênticos.

### Como conferir

```bash
bun run build && scripts/reiniciar-servidor.sh 8799
LARGURAS=320,390,1300 node scripts/navegador/social-4b.mjs      # todos os blocos
LARGURAS=390,1300,1893 BLOCOS=videos-largo node scripts/navegador/social-4b.mjs
node scripts/navegador/social-4.mjs                              # as funções da fase 4 continuam
VERSAO=anterior node scripts/navegador/social-pecas-antigas.mjs  # a versão anterior, pixel a pixel
bun test scripts/social-cartao.test.ts scripts/social-4b-sem-reticencia.test.ts scripts/social-artista-cor.test.ts scripts/social-4b-recorte.test.ts
bun scripts/cor-sem-token.ts --conferir
```

### Limites conhecidos (aceitos de propósito)

- **Foto mais alta que a janela do cartão aparece aparada no feed** (e inteira em "Abrir o post"): é o preço de
  o feed não dar pulo, porque o dado não guarda as dimensões da imagem.
- **Carrossel na tela do post continua quadrado** (`PostCarousel` é peça compartilhada): a foto inteira (R9)
  vale para foto única.
- **A legenda do visualizador de vídeo continua com 3 linhas e "…"**: é peça compartilhada com a versão
  anterior; tirar o corte ali mudaria os pixels dela.
- **Nome de quem curtiu só sai de quem tem perfil no Social**: a folha diz quantos faltam em vez de inventar.
- **Modo claro é a fase 5.** Os tokens de cima de foto já estão prontos para ela.

## Explorar — a grade no lugar do filtro "Redes ▾" (13/12)

Retoque 3 pedido pelo dono em 13/12: o botão `Redes ▾` e o filtro por rede saíram do
Feed do Beta; no lugar ficou **Explorar**, uma folha com os posts mais recentes que têm
imagem, numa grade de células de tamanhos variados.

Desenho: `docs/superpowers/specs/2026-12-13-explorar-design.md` ·
protótipo: `docs/superpowers/prototipos/2026-12-13-explorar.html` ·
plano: `docs/superpowers/plans/2026-12-13-explorar.md`.

### Mapa dos arquivos

| Arquivo | O que faz |
|---|---|
| `src/lib/social/explorar.ts` | Regras puras: quem entra (`ehPostDoExplorar`), qual célula é grande (`ehCelulaGrande`), o pedido ao servidor (`PEDIDO_EXPLORAR`) |
| `src/lib/social/perfil.ts` | `chaveDePerfil` e `comPerfilDoAutor`: handle e avatar saem dos perfis que o cliente já tem, não do servidor |
| `src/components/Social/beta/GradeExplorar.tsx` | A grade (3 colunas, `row dense`, grande em `span 2`) |
| `src/components/Social/beta/FolhaExplorar.tsx` | A folha, a paginação e os estados (carregando, vazio, erro) |
| `backend/src/services/socialDbService.ts` | `montarSqlPosts`: a consulta por `UNION ALL` |
| `backend/src/controllers/socialController.ts` | Os parâmetros `redes`, `semSubtipo`, `comMidia`, `semPerfis` |

### Quem entra na grade

Instagram e TikTok, com mídia, **que não sejam Story**. Twitter fica de fora (rede de
texto: das 177 guardadas, as poucas com imagem são print de notícia). A regra está em
`ehPostDoExplorar` e é aplicada **duas vezes**: no servidor (barato) e de novo na tela
(cinto e suspensório — Story não aparece nem se a regra do servidor falhar).

### Vídeo entra, mas sem `<video>` (trava de custo)

O dono pediu vídeo "contanto que dê pra exibir uma imagem do vídeo". O quadro vem do
CDN do Google pelo caminho que `resolveImg` já usa
(`lh3.googleusercontent.com/d/<id>=wN-hN-p`), de graça. Um `<video preload="metadata">`
por célula passaria pelo **nosso** Worker: 30 células = 30 pedidos nossos por abertura.

**O roteiro trava isso**: com a folha aberta, nenhum `<video>` dentro de
`[data-grade-explorar]` e nenhum pedido a `/api/media/video`.

### `IN` cega o índice — use `UNION ALL` (aprendizado que vale para o projeto todo)

`lower(tipo) IN ('instagram','tiktok')` **impede** o uso de
`idx_social_post_rede_data(lower(tipo), data_ms DESC, linha ASC)`: medido no D1 de
produção, lê **682 linhas** onde o `=` lê 36. A consulta final faz um ramo por rede com
`lower(tipo) = lower(?)`, cada um com o seu `ORDER BY`/`LIMIT`, e junta com `UNION ALL`.
`EXPLAIN QUERY PLAN` confirma `SEARCH ... USING INDEX` nos dois ramos.

Custo medido por página de 30 células:

| Forma | Linhas lidas |
|---|---:|
| `IN` + consulta de perfis | 798 |
| Filtrar na tela (pedir tudo) | 274 |
| `UNION ALL` + consulta de perfis | 190 |
| **`UNION ALL` sem perfis (a escolhida)** | **75** |

No teto do plano gratuito (5 milhões de linhas/dia) isso dá ~66 mil aberturas de grade
por dia. Os perfis saem do cache que o cliente já tem (`semPerfis=1`).

**A catraca** está em `scripts/social-explorar-d1.test.ts`: o SQL do Explorar tem de
conter `UNION ALL`, **não** pode conter `IN (`, tem de ter dois `lower(tipo) = lower(?)`
e não pode tocar em `social_perfil`. Foi provada por mutação (injetando `IN` no
template do ramo, ela reprova).

### Blocos de 6

A grade vai em blocos de 6 células (uma 2×2 + cinco 1×1), com a grande trocando de lado
a cada bloco. **Bloco incompleto não ganha célula grande** (`ehCelulaGrande` devolve
`false` quando faltam posts para fechar o bloco): senão o `row dense` abre buraco.

### Travas automáticas

| Onde | O que trava |
|---|---|
| `scripts/social-explorar.test.ts` | As regras puras e a concordância dos dois normalizadores de nome |
| `scripts/social-explorar-d1.test.ts` | A catraca do `UNION ALL`, o filtro nos dois caminhos (D1 e planilha) |
| `scripts/navegador/social-explorar.mjs` | Grade, voltar, custo do tile, estados, bloco incompleto, reserva |
| `scripts/navegador/tv-beta-auditoria.mjs` | Cena `social-explorar`: alvo 44 px, contraste AA, zero "…" |

As três etapas estão no `scripts/conferir-tv.sh`.

### Imagem que não carrega

Cai no gradiente do artista com o nome dele por cima (`gradienteDoArtista` + o texto de
reserva do `SmartImg`), nunca num buraco. A célula mantém o tamanho.

## Modo claro (fase 5, 13/12)

O app tem dois temas: **Modo escuro** (o de sempre) e **Modo claro**. Toda tela,
peça, folha, modal, player, card, selo ou produto **novo já nasce funcionando nos
dois** — a regra está no `CLAUDE.md` ("Tela nova nasce nos DOIS temas") e vale mesmo
quando o pedido não falar de tema nenhum.

### Onde mora o tema

| Peça | Arquivo |
|---|---|
| Paleta dos dois temas | `src/styles.css` — bloco escuro (`:root` + `.dark`) e bloco `.tema-claro` |
| Escolha do jogador, `localStorage`, classe no `<html>` | `src/lib/tema.ts` (`temaSalvo`, `salvarTema`, `temaEfetivo`, `classesDoTema`, `sincronizarTemaAtivo`) |
| Linha "Aparência" (onde o jogador troca) | tela de ajustes |
| Script que pinta antes do primeiro quadro | shell do servidor (grava `empire_tema_ativo`) |

O tema efetivo **não é o `:root` sozinho**: o shadcn põe `.dark` por cima (32
tokens) e o app marca `dark` no `<html>` e no `<body>`. No claro a classe `dark` sai
e entra `tema-claro`. Por isso a conta de contraste usa `efetivoEscuro()` /
`efetivoClaro()` de `scripts/tema-css.ts`, nunca o bloco cru.

### As quatro regras

1. **Nunca escrever cor crua.** Nada de `text-white`, `bg-white/5`, `border-white/10`,
   `text-zinc-400`, `#ffffff`, `rgba(255,255,255,.1)` nem `style={{ color: ... }}` com
   cor fixa. Sempre o token (`text-foreground`, `text-texto-secundario`,
   `bg-superficie-1`, `bg-superficie-2`, `border-linha`, `bg-folha`, `text-destaque`).
2. **Token novo nasce nos dois blocos**: valor no escuro, valor no `.tema-claro`, e
   registro em `@theme inline` (`--color-<nome>: var(--<nome>)`). **Um token por valor
   escuro**: o valor escuro do token tem de ser exatamente o da cor crua que ele
   substitui, senão o escuro muda de pixel.
3. **Sobre foto ou vídeo o branco FICA** — a foto não muda de cor quando o tema muda.
   Esses usam `text-texto-sobre-midia` e `text-texto-sobre-midia-suave`, que têm o
   **mesmo valor nos dois blocos**. Vale também para gradiente de artista e cor de
   marca. `.peca-visual-beta` fixa uma paleta escura inteira em hex e **não é por tema**.
4. **Contraste**: no claro, texto precisa de AA (4,5:1); **borda e ícone de controle**,
   de 3:1.

### Borda: `--linha` x `--linha-controle`

A WCAG 1.4.11 só exige 3:1 de pista visual que **identifica um componente** ou o
estado dele. Filete que apenas separa ou enfeita não é componente. Daí dois tokens:

| Token | Para que serve | Claro |
|---|---|---|
| `--linha` (`border-linha`) | contêiner, cartão, divisor — hairline decorativa | `rgba(36,22,78,.13)` = 1,3:1, **isenta** |
| `--linha-controle` (`border-linha-controle`) | contorno que mostra **onde tocar**: botão, campo, aba, item de folha, cartão clicável | `rgba(36,22,78,.5)` = 3,24:1 sobre `#fff`, 3,05:1 sobre `--superficie-2` |

No **escuro os dois valem exatamente a mesma coisa** (`white 10%`), então trocar
`border-linha` por `border-linha-controle` não mexe em um pixel do escuro.

### O que trava isso sozinho (roda sempre, não gasta token)

| Checagem | O que pega |
|---|---|
| `bun scripts/cor-sem-token.ts --conferir` | cor crua nova, por arquivo — o número só pode cair |
| `bun test scripts/tema.test.ts` | contraste da paleta, cobertura do claro sobre o `.dark`, peças do Beta, `--linha-controle` |
| `bun test scripts/tokenizar-cores.test.ts` | o valor escuro de cada token = a classe que ele substitui; rosca da cor crua que sobrou |
| `node scripts/navegador/tema.mjs` | pintura, troca de tema e versão anterior |
| `node scripts/navegador/contraste-nao-texto.mjs` | borda de controle e ícone no claro (3:1) |
| `node scripts/navegador/tv-beta-auditoria.mjs` (com `TEMA=claro`) | contraste de texto (4,5:1) nas cenas do Beta, nos dois temas |

**Cena de tela nova entra nessas auditorias junto com a tela, no mesmo commit** — é o
que impede a próxima feature de nascer só no escuro. As cenas ficam em
`scripts/navegador/cenas-beta.mjs` (`TELAS_NOVAS`), compartilhadas pelas duas
auditorias; a sonda de cor (`scripts/navegador/sonda-cor.mjs`) lê `rgb`, `#hex`,
`oklch`, `oklab` e `color(srgb)` e acha o fundo real por geometria, inclusive camada
irmã `absolute` (a pílula de aba do framer-motion, que nem o pai pinta nem o
`elementsFromPoint` devolve).

**O que a sonda NÃO sabe medir.** A sonda só enxerga cor de CSS, então em duas
situações a razão que ela calcula não diz nada sobre o que o olho vê. Ela mesma
reconhece as duas e as tira da conta (`cobertoPorOpaco` e `fundoNaoMedivel`, em
`sonda-cor.mjs`); o que cai em `fundoNaoMedivel` sai num bloco **"NÃO MEDIDOS"** no fim
do relatório, para conferência a olho:

- **Escondido atrás de camada opaca** (folha de tela cheia, visualizador, `bg-veu-100`):
  o que não se vê não tem contraste — nem falha, nem incerteza.
- **Fundo de foto, vídeo ou degradê**: conta `<img>`, `<video>`, `<canvas>` e
  `background-image`, em qualquer **descendente** (não só filho direto: o cartão do app
  põe a capa dentro de um `absolute inset-0` e o título como irmão desse embrulho) e
  mesmo com `opacity: 0` (crossfade, ou foto que não carregou no roteiro — o lugar É de
  foto). A busca para no primeiro ancestral de fundo opaco: dali para cima não importa.

**Falha "impossível" costuma ser outro elemento com o mesmo texto.** Antes de teorizar,
listar todos os elementos cujo texto bate com o alvo e medir cada um com
`comAjudasDeCor`, imprimindo `cor`, `fundo`, `cr`, `coberto` e `naoMedivel` (foi assim
que «Vidro Quebrado» a 1,00:1 se revelou um `<h3 class="text-white">` do `CommentModal`,
e não o `<h1>` do cabeçalho do lançamento, que mede 16,9:1).

### Peça da versão antiga dentro de tela do Beta

Algumas telas do Beta ainda abrem peças da versão anterior (`CommentModal` na folha de
avaliar, por exemplo). Essas peças usam a paleta legada `--fundo-neutro-*`, que **no
claro vira branca** (`--fundo-neutro-900: #ffffff`): qualquer `text-white` cru dentro
delas fica invisível. Ao mexer numa peça assim, trocar por `text-texto-principal`, cujo
valor escuro é exatamente `var(--color-white)` — mesmo pixel de antes no escuro.

### Tokens de "mesmo valor nos dois temas"

Peça em cima de mídia, cor de marca e gradiente de artista não mudam com o tema. Além
dos `*-sobre-midia`, o `--veu-midia` (`bg-veu-midia`) é o véu escuro que serve de
**reserva por baixo de foto** — é o que o banner do Catálogo usa para a legenda branca
não cair sobre o fundo da página enquanto a imagem não carrega. Uma catraca genérica em
`scripts/tema.test.ts` confere sozinha que **todo** token cujo nome contém
`sobre-midia` tem o mesmo valor nos dois blocos, sem lista para manter.

### Duas exceções do `anterior-igual`

A versão anterior tem de ficar idêntica byte e pixel, mas o HTML mudou de propósito
em duas coisas. Cada uma vira exceção **aplicada aos dois lados** (tirar de um lado só
faz uma base que já tenha a mudança reprovar pela própria exceção):

- `script-tema` (`scripts/navegador/script-tema.mjs`): tira o `<script>` que pinta o
  tema antes do primeiro quadro.
- `tokens-de-cor` (`scripts/navegador/tokens-de-cor.mjs`): aplica o mapa
  `scripts/mapa-cores.mjs` aos dois lados, porque as classes trocaram de nome
  (`bg-white/5` → `bg-superficie-1` etc.). O mesmo arquivo tem a tabela `RENOMES`, dos
  tokens que a fase 5 mintou por cima de uma classe que já existia
  (`border-linha-controle` ← `border-linha`, `text-texto-principal` ← `text-white`,
  `text-sobre-destaque-2` ← `text-[#0b0620]` …). `scripts/tokens-de-cor.test.ts` tem a
  catraca que prova que **cada par pinta o mesmo pixel no escuro** — é o que deixa
  renomear sem o `anterior-igual` reclamar, e o que pega um rename que mudaria o escuro.

---

## Fase 6 — limpeza (14/12)

Saiu código morto: 110 arquivos apagados e 2 editados: **9.284 linhas removidas, 0 acrescentadas** (medido com `git diff --numstat`). A versão anterior
**continua no ar** (caminho B, escolha do dono em 14/12), então nada do que ela usa foi
tocado e as 4 exceções do `anterior-igual` ficam. O dia em que ela for aposentada está
escrito em `docs/superpowers/projetos/aposentar-versao-anterior.md`, e só começa quando o
dono disser **"quero manter apenas o beta e transformá-lo em oficial"**.

**A regra que a fase fixou:** arquivo que ninguém importa não fica. A catraca
`scripts/morto-de-verdade.test.ts` roda um resolvedor de imports de verdade
(`scripts/importados.ts` — resolve `@/`, caminho relativo, extensão implícita e o
`import()` do `lazy`) e reprova **arquivo morto novo**; a base em
`scripts/morto-de-verdade.json` só pode cair. Depois de apagar algo, regravar a base com o
comando que está no cabeçalho do próprio teste.

Duas coisas que essa catraca ensina, e que valem para qualquer limpeza futura:

- **As entradas do framework não são importadas por ninguém.** `src/client.tsx` e
  `src/server.ts` são achadas por convenção pelo TanStack Start; a catraca as permite pelo
  nome (`PERMITIDOS`). Qualquer varredura de imports as daria como mortas.
- **Apagar causa cascata.** Tirar 35 arquivos deixou mais 8 sem ninguém que os importasse.
  A base da catraca registra o que sobrou (10 itens em 14/12, todos fora da lista que o
  dono aprovou); quem for apagá-los pede a decisão ao dono antes.

`scripts/original-intocado.test.ts` também passou a entender arquivo apagado: sem
importador passa, com importador reprova. E carrega agora o motivo escrito da única
edição em arquivo vivo desta fase (o bloco Bolsa de Valores em `src/lib/api.ts`, sem
nenhum chamador).
