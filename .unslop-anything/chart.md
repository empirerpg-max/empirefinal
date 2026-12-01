# Chart

Status: pausado: retomar no final (depois das fases 1c–5). Última visita: visits/2026-12-01-1655-casca-beta.md.

Stack: TanStack Start + React 19 + Tailwind 4 (motion/react), rodando no Cloudflare Workers
Platforms: web (sobretudo celular no navegador; tablet e computador também). Não é Telegram.
Visits: on

## Top tasks
1. Abrir o Meu Império (foto no topo › `/perfil`) e chegar a Ponto, Market, Leilão, Biblioteca.
2. Criar um lançamento pelo ＋ (folha Criar).
3. Trocar de aba (Início · Catálogo · Fórum · Charts · Social) e voltar ao ponto onde parou.
4. Selo BETA › Reportar um problema / Voltar para a versão anterior.

## Users and context
Jogadores do Empire (RPG de música), no celular, uma mão, várias vezes por dia; o app é só escuro hoje (modo claro é a fase 5).

## Brand
- Fonte da verdade: o protótipo `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html` e a spec `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (máxima fidelidade; o protótipo é a marca).
- Color: roxo `#957AF8` (`--destaque`, logo); superfícies `#0f172a`/`#1e293b` (`--folha`, `--folha-2`); cor por papel (U13).
- Type: Geist 400–700 só no Beta (`.casca-beta`, spec 6.17); a versão anterior segue com Inter/Fjalla/Poppins.
- Motion: tokens de `src/lib/movimento.ts` (spec 6.23, vídeos de referência do usuário).
- Keep: tudo o que o protótipo dita (lista em Accepted).
- Style: none

## Accepted
- icon-tile: quadrados coloridos de 30 px nas linhas do Meu Império e da folha do selo BETA (protótipo `.gicon`). Protótipo, 2026-12-01.
- tracked-caps-label: selo "BETA" (`.betaTag`/`.betaPill`), "Só admin" no Criar (`.crSec`, spec 6.17), títulos "Sua biblioteca"/"Meu Império" da barra lateral (`.sideExtra small`). Protótipo.
- glow-shadow: brilho roxo do ícone da aba ativa (`.tab[aria-current] svg`). Protótipo.
- glass-everywhere: topo, barra de abas, trilho e barra lateral translúcidos com desfoque 20 px (`.topbar`/`.tabbar`, `--p-bar`). Protótipo.
- Pílulas das fileiras (Para você · Empire TV · Turnês…), indicador que desliza, cascata e desfoque de entrada: protótipo + spec 6.23.
- Degradê roxo→ciano da foto do jogador e da barra de nível: protótipo (`.avatar`, `.lvl`).
- Frase do erro de carga "A fama engoliu os dados…" e o logo balançando: pedido do usuário (LoadErrorState); no Beta o logo só balança sem "reduzir movimento".
- focus-removed no contêiner da folha (`Folha.tsx`): é o `role="dialog"` com `tabIndex=-1`, não um controle.

## Off limits
- A versão anterior inteira ("anterior"): `CascaAnterior.tsx`, `FaixaVersaoAnterior`, e todo ramo `variante="anterior"`/padrão. HTML e pixels iguais em `/`, `/perfil`, `/empire-play/gestao`, `/social` (390 e 1300) — conferir com diff a cada visita.
- Interior das telas (Social, Charts, Acervo, Empire Play, TV, Início › Para você): refeitas nas fases 1c–5.
- `GlobalLinkModal` (Gerenciar artistas) e o modal "Identidade Imperial" da raiz: compartilhados com a versão anterior (fase 6).
- Viewport `maximum-scale=1, user-scalable=no` em `__root.tsx`: compartilhado com a versão anterior; decisão do usuário.
