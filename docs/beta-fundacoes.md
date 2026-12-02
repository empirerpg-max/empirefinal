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
| `POST /boas-vindas` | jogador logado | — | `{ ok }`; grava `boas_vindas_em` no id da sessão (com o admin "vendo como", é a sessão do jogador visto; a conta do admin não é marcada). 1 escrita no D1, sem ler a config | 401 sem sessão; 405 método errado; 500; 503 |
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
- Revisão: `window.dispatchEvent(new Event(EVENTO_ABRIR_BOAS_VINDAS))` (`"empire:abrir-boas-vindas"`) reabre sem marcar e sem "Prefiro…" (link "Ver de novo o que mudou" do Como usar).
- Popups diários (VMA, votação, festival): regra pura `segurarPopupsDiarios` (`regras.ts`). Não são desenhados, no Beta, enquanto as boas-vindas (ou a folha de voltar aberta por elas) estão na tela ou vão abrir nesta montagem. Enquanto o estado do Beta não chegou do servidor (`useBeta().confirmando`), esperam só se o estado guardado no aparelho já diz que o jogador vê o Beta, e no máximo `ESPERA_MAX_POPUPS_MS` (1,5 s); quem nunca viu o Beta não espera nada. O estado deles continua e eles aparecem depois, iguais aos de hoje. Nunca dois juntos; voltar fecha só o de cima.
- Roteiro: `SO=boasvindas node scripts/navegador/casca-1c.mjs`; capturas: cena `boas-vindas` do `lado-a-lado.mjs`.

## Pendências conhecidas (fase 1a)

- O botão "Voltar" compartilhado (`BackButton`) tem 24 px de altura (abaixo de 40 px); componente fora desta fase.
- A **casca nova** (topo, barras, telas novas) vem na **fase 1b**.
- O "Como usar" do selo leva ao `/tutorial` **antigo** até a **fase 1c**.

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
- Painel do sino no Beta: camada com entrada no histórico (voltar fecha só
  ele); tocar fora dele só fecha (o clique é engolido, como o fundo de uma
  folha — só o clique que fecha o par com aquele toque; arrastar ou
  selecionar não deixa nada armado); tocar numa notificação tira a entrada
  do painel antes de navegar.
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
| Nova música / Novo vídeo | `/empire-play/gestao?tab=musica` / `?tab=video` |
| Novo álbum › Registrar novo / Substituir nos Charts / Retroativo | `?tab=album` / `?tab=album&acao=substituir` / `?tab=album&acao=retroativo` |
| Pre-save › Nova campanha / Minhas campanhas | `/empire-play/gestao-presave?aba=nova` / `?aba=minhas` |
| Post no Social | `/social?novo=1` (abre o "Lançar Hype"; sem perfil, avisa "Crie ou vincule um perfil…") |
| Faixa de álbum | `/empire-play/gestao?acao=faixa-album` |
| Editar meus lançamentos · Sincronizar letra | `?acao=editar` (o editor é uma camada: 2 voltar até a origem) |
| Material antigo | `/empire-play/gestao/album-antigo` |
| Performance Award | `?acao=performance` |
| Notícia (News) · Revista · Entrevista | `/social?aba=News` · `/acervo` · `/acervo?aba=entrevistas` |
| Nova turnê · Nova playlist | `/acoes/tour` · `/empire-play/playlists/nova` |
| Novo artista | abre o modal "Gerenciar Artistas" (sem mudar de rota; no Beta com entrada no histórico: voltar fecha só ele) |
| Cinema (em breve) | rótulo do protótipo; o toque não faz nada (`aria-disabled`) |
| Só admin: Banners · Grade da TV · Painel do catálogo | `?acao=banners` · `?acao=empiretv` · `?acao=empiretv` |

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
cópia do login ilegível), sino (número, "9+", voltar fecha só o painel,
tocar numa notificação), a troca de versão com música e texto, o mini player
sem cobrir o conteúdo (390/768/1300) e o puxar para atualizar (celular,
tablet, Charts; não no computador nem num item de fileira). Os erros de
console "ERR_FAILED" só são ignorados quando vêm de um host de fora (os
bloqueados). A tabela vai para
`scripts/navegador/saida/casca-beta-resultado.md` (a única coisa de `saida/`
que vai para o git) e um print por falha para `saida/falhas/`.

## Pendências conhecidas (fase 1b)

Para a fase **1c**:
- Aba/fileira **Premiações** (o item entra em `ITENS_INICIO`), "Abrir Premiações" em Meu Império, Para você novo, popup de boas-vindas (feito na 1c, ver "Popup de boas-vindas"), tutorial novo ("Como usar" ainda leva ao `/tutorial` antigo), aviso "mudou de lugar".
- **Barra de player de ponta a ponta** no computador (6.10): em 1b o mini player só respeita a barra lateral.
- Tocar na aba ativa em Charts/TV não sobe ao topo (a rolagem é de um elemento interno da tela).
- Arrastar a folha não inclina com a velocidade (6.23, princípio 8).
- Meu Império › Notificações não faz nada sem login (o sino não existe sem jogador).
- "Post Social" estando na aba News do Social não volta para o Feed.
- A fileira do Início tem largura máxima de 1100 px e a TV ocupa a largura toda no computador.
- `PuxarParaAtualizar` lê `getComputedStyle` de cada ancestral no começo do gesto.
- Elementos fixos do jeito antigo dentro das telas (não usam as variáveis da casca; ficam para as fases 1c+): `src/routes/album.$id.tsx` (~linha 233, `fixed bottom-20 inset-x-0`) e os botões flutuantes (FAB) do Acervo e do Social (`bottom-24`). No Beta eles não sabem da barra/mini player.
- A tela empilhada (Meu Império) troca com a opacidade curta de toda tela; o protótipo a faz deslizar da direita (o wrapper do `<Outlet />` só anima opacidade, para não prender o `position: fixed`).
- Rolagem: `/empire-play` rolado → `/` pode chegar com `scrollTop` 448 (igual na versão anterior).
- Social › "Imprensa" (fileira) a 390 px: às vezes o roteador registra `TypeError … '_nonReactive'` no console (a tela abre certa). É corrida interna do roteador entre o pré-carregamento por intenção (`defaultPreload: "intent"`, 30 ms, disparado pelo "passar por cima" do roteiro) e a navegação do clique; intermitente, com ou sem post no feed, e não vem da casca — investigar na fase do Social/roteador.
- Criar no computador com janela baixa (≈ 750 px): o painel alto chega a 1 rem do topo e "Painel do catálogo" pede um pouco de rolagem dentro dele (no protótipo, com a mesma altura, o cabeçalho do painel passa do topo).
- Primeira pintura do Beta pode mostrar Inter por um instante antes da classe `casca-beta`.

Diferenças da casca em relação ao protótipo que continuam (capturas lado a lado da Task 9, 390 e 1300 px):
- Fileira do Início sem a pílula **Premiações** e Início do computador sem o "Para você" novo nem a barra de player embaixo (tudo 1c).
- Meu Império: já é a tela empilhada do protótipo ("‹ tela anterior | Meu Império", sem o topo; no celular sem a barra de baixo; trilho/barra lateral no tablet/computador), na mesma URL `/perfil`, com a Biblioteca em duas linhas (Salvos · N faixas, Minhas playlists · N) antes de Premiações. Linhas de apoio dinâmicas com dados que o app já lê: "1 leilão em andamento", "Indicar ao {premiação} · Aberto até …", "Votação · {premiação} · Aberto até …", festival "Aberto até {prazo}", "N pendente(s)" no Performance Award. Ficam de fora (pediriam chamada nova ou a do popup diário, que marca "exibido hoje"): o nome do festival ("Festival de Verão") e "6 categorias" da votação. "Abrir Premiações" é 1c, "Aparência" é fase 5 e a linha "Beta test" do grupo App do protótipo não entrou (o selo BETA fica no topo das outras telas).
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
