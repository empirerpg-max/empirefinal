// CATRACA DO ESCOPO DA FASE 5 (pedido do dono, 14/12): "desde o início foi claro que eu queria só
// ADICIONAR um modo claro pra quem quer o light mode do app, mas o app já tinha uma identidade
// feita e pronta, sem mexer em nada dele. o que deveria ser mexido é na visualização do modo
// LIGHT/CLARO e não outras coisas".
//
// Então o Modo claro é uma ALTERNATIVA que se soma: o modo de sempre é o ORIGINAL e não muda.
// Esta catraca prova isso de forma mecânica, sem depender de ninguém lembrar:
//
//  (1) Todo arquivo do app que esta branch tocou, depois de traduzir cor crua -> token nos DOIS
//      lados, tem de ficar IGUAL ao da base. Isto é: a única coisa que a fase 5 fez no app foi
//      trocar o NOME da cor (que é o que permite existir um segundo tema). Qualquer outra mudança
//      reprova — a não ser que esteja na lista de exceções abaixo, cada uma com o seu motivo.
//  (2) Classe criada só para o claro (`*-so-claro`) não pode pintar nada no ORIGINAL.
//
// Quem adicionar mudança nova a um arquivo do app original vai ver este teste reprovar, e aí a
// decisão volta a ser do dono — que é onde ela tem de estar.
import { describe, expect, test } from "bun:test";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { temImportador } from "./importados";
// @ts-expect-error - módulo .mjs sem tipos
import { MAPA, RENOMES } from "./mapa-cores.mjs";

const RAIZ = join(import.meta.dir, "..");
// Commit de onde a fase 5 partiu: o app original, antes de qualquer token de cor.
const BASE = "e0a6d9c55b9a521b836f51f66d16a443c43a0e36";
const git = (c: string) => execSync(`git ${c}`, { cwd: RAIZ, maxBuffer: 1 << 28 }).toString();

// Como a comparação é feita: em vez de TRADUZIR cor para cor (o mapa é muitos-para-um e não
// reconcilia dois tokens diferentes que valem o mesmo no ORIGINAL), apaga-se toda palavra de cor
// dos DOIS lados, trocando por `COR`. O que sobrar de diferença não é cor — é outra coisa, e é
// exatamente isso que esta catraca procura. Quem o pixel garante é o `anterior-igual`.
const PREFIXOS = ["text", "bg", "border", "from", "via", "to", "fill", "stroke", "divide", "ring", "shadow", "outline", "decoration", "accent", "caret", "placeholder"];
const PALAVRAS_DE_COR = new Set<string>();
for (const palavra of [
  ...Object.keys(MAPA),
  ...(Object.values(MAPA) as string[]),
  ...Object.keys(RENOMES),
  ...(Object.values(RENOMES) as string[]),
]) {
  PALAVRAS_DE_COR.add(palavra);
  // Um token vale para qualquer propriedade: o mapa lista `text-texto-sobre-midia`, mas
  // `bg-texto-sobre-midia` é a mesma cor noutra propriedade. Sem isto a catraca acusaria
  // falso alarme em todo lugar que pinta fundo com um token que o mapa só viu como texto.
  const corte = palavra.indexOf("-");
  if (corte > 0 && PREFIXOS.includes(palavra.slice(0, corte))) {
    for (const p of PREFIXOS) PALAVRAS_DE_COR.add(`${p}${palavra.slice(corte)}`);
  }
}
const semCor = (fonte: string): string =>
  fonte.replace(/[A-Za-z0-9/[\]#._-]+/g, (palavra) => {
    const corte = palavra.lastIndexOf(":");
    let nucleo = palavra.slice(corte + 1);
    if (nucleo.startsWith("!")) nucleo = nucleo.slice(1);
    // Cor escrita à mão no Tailwind (`text-[#0b0620]`, `bg-[rgba(...)]`) também é cor.
    const crua = /^[a-z-]+-\[(#[0-9a-fA-F]{3,8}|(rgb|hsl|oklch|oklab)a?\()/.test(nucleo);
    return crua || PALAVRAS_DE_COR.has(nucleo) ? palavra.slice(0, corte + 1) + "COR" : palavra;
  });

/** Arquivos do app que mudaram ALÉM da troca de nome de cor, e o motivo de cada um. */
const EXCECOES: Record<string, string> = {
  "src/routes/beta-admin.tsx": "pedido do dono (30/11 a 22/12): comentários automáticos de NPC. A tela de admin do Beta ganha um link para a tela /admin/npcs; só o admin vê, e nenhuma tela dos jogadores muda",
  "src/components/Social/SocialPostComposer.tsx": "pedido do dono (30/11 a 22/12): comentários e curtidas automáticos de NPC. O compositor ganha a escolha \"Comentários automáticos\" (escondida ao editar um post; desde 22/12, com quatro opções e também na versão anterior, a pedido do dono) e manda `npc_modo`/`npc_artista` no post; o visual ORIGINAL do resto fica igual",
  "src/lib/social/tipos.ts": "pedido do dono (30/11 a 22/12): comentários e curtidas automáticos de NPC. O tipo do post ganha o campo opcional `npc`, que vem do servidor; sem ele o tipo é o de antes e o visual ORIGINAL não muda. E o campo opcional `trancado` (post trancado para comentários)",
  "src/components/ImageCropModal.tsx": "fase 8, entrega 2, pedido do dono (17/12): `flex-wrap` no rodapé e no grupo de botões. Medido antes: \"SALVAR ALTERAÇÕES\" ia até x=419 com o cartão do modal terminando em x=374 — escapava 45 px para fora, nos DOIS temas, em tela de 390 (os três botões têm `whitespace-nowrap` e nada podia encolher). Com o wrap, quando não cabe o botão desce em vez de sair do modal; em tela larga nada muda, porque cabe tudo numa linha. A troca da pílula marcada (`bg-white text-black` por `bg-texto-principal text-fundo-neutro-900`) é só cor por token: no escuro o fundo continua `var(--color-white)`, exatamente o mesmo #ffffff",
  "src/components/Social/TikTokViewer.tsx": "pedido do dono (30/11 a 22/12): curtidas automáticas de NPC só no Beta. Os números de curtidas e de comentários somam os de NPC apenas quando a flag `beta` está ligada; sem ela o visual e o número do ORIGINAL ficam exatamente iguais. Em post trancado para comentários o número de comentários some, nas duas versões",
  "src/lib/social/cartao.ts": "pedido do dono (30/11 a 22/12): curtidas automáticas de NPC só no Beta. As funções novas `curtidasExibidas` e `comentariosExibidos` somam curtidas e comentários de NPC apenas para exibição; `curtidasDeJogador` e o resto do arquivo seguem iguais e o visual ORIGINAL não muda",
  "src/styles.css": "os tokens; o valor de cada um no ORIGINAL é o mesmo de antes (catraca `um token por valor escuro`)",
  "src/routes/__root.tsx": "o script que escolhe o tema antes da primeira pintura; sem tema claro guardado ele não faz nada",
  "src/components/Movimento/TextoTroca.tsx": "a opção `quebra`, que nasce desligada: sem ela o componente é o de antes",
  "src/components/EmpirePlay/BannerCarousel.tsx": "a classe `veu-so-claro`, que não pinta nada no ORIGINAL (ver item 2 desta catraca)",
  "src/components/Inicio/CronometroSemana.tsx": "o #f87171 cru virou `text-texto-perigo`, que no ORIGINAL vale exatamente #f87171",
  "src/lib/forum/lancamento.ts": "os 12 hex de nome viraram `var(--nome-cor-N)`, que no ORIGINAL valem exatamente os mesmos hex",
  "src/routes/acervo.tsx": "o `cardControle`, cujo `--linha-controle` no ORIGINAL vale o mesmo que `--linha` (branco 10%)",
  "src/routes/social.tsx": "DESFAZ uma regressão da própria fase 5: as duas classes mortas que o rename fez ganhar da folha. Desde 22/12, também o post \"Trancado para comentários\" (pedido do dono): sem contador e com o aviso \"Comentários desativados\" no lugar do campo; post destrancado fica igual. O post recém-criado já nasce trancado e a recusa do comentário mostra o motivo que o servidor mandou",
  "src/lib/lancamento/uploadsEditor.ts": "fase 7, pedido do dono (15/12): os uploads do editor passaram de `fetch` para XMLHttpRequest, que é o que dá a porcentagem real do envio. Rota, corpos e a ordem das tentativas (FormData e, falhando, Base64) são os mesmos; nada aqui é alcançável pela versão anterior, que não tem o editor de lançamento",
  // Unslop, 15/12, pedido do dono ("pode aplicar tudo"): três telas GRAVAVAM um estado de erro
  // quando a leitura falhava e nunca o DESENHAVAM, então caíam no mesmo ramo do "vazio" e diziam
  // ao jogador que ele não tem nada, quando na verdade o app não conseguiu ler. As três passaram a
  // mostrar <LoadErrorState onRetry>, peça que já existia no projeto. O ramo do vazio de verdade,
  // o do carregando e o da lista cheia ficaram byte a byte iguais: o que mudou só aparece quando a
  // chamada falha, estado que as capturas do `anterior-igual` nunca alcançam (a API responde).
  "src/components/MeuImperio/Biblioteca.tsx": "unslop (15/12): as duas listas (Salvos e Minhas Playlists) gravavam `status: \"error\"` sem nunca o desenhar — \"Nenhuma faixa salva ainda\" e \"Crie sua primeira playlist\" apareciam quando a leitura tinha falhado. Ganharam ramo de erro com <LoadErrorState onRetry>, e a carga virou um `carregar` reaproveitável para o \"Tentar novamente\" ter o que repetir",
  "src/components/MeuImperio/MeusArtistas.tsx": "unslop (15/12): mesmo defeito, nos DOIS ramos (anterior e `variante=\"beta\"`) — a falha aparecia como \"você não tem artista nenhum\". O ramo anterior mostra <LoadErrorState>, o do Beta a versão `compacto`, que é o padrão do Beta",
  "src/components/NotificationBell.tsx": "unslop (15/12): aqui o `catch` não gravava estado nenhum, só `console.error`, então a lista ficava vazia e o painel dizia \"Nenhuma notificação ainda\" — sem estado, a Regra 1 do detector nem conseguia ver. Ganhou `erroLeitura` (gravado na exceção E na resposta vazia, que `buscarNotificacoes` devolve sem lançar) e <LoadErrorState onRetry={fetchNotificacoes}>, mostrado só quando não há nada em cache, para não apagar da tela o que já tinha sido lido",
  // Fase 8 (telas antigas no Beta), aprovada pelo dono em 15/12. O dono abriu
  // /empire-play/gestao?tab=musica pelo Criar do Beta e achou a tela de hoje — que no modo
  // CLARO fica ilegível (título branco em fundo branco, campo cinza com texto branco).
  // Gestao.tsx não pode ser editado, então a tela nova é arquivo novo e a ROTA é que escolhe.
  "src/routes/empire-play.gestao.index.tsx":
    "fase 8, pedido do dono (15/12): a rota passou a escolher entre a tela nova do Beta (TelaNovaMusica) e a Gestao.tsx de hoje. O desvio é um `if` só, depois de todos os hooks, e só vale no Beta com ?tab=musica e sem ?acao=; em QUALQUER outro caso — versão anterior, sem tab, ?tab=video, ?tab=album, qualquer ?acao= — renderiza o mesmo <Gestao> com as mesmas props de antes. A versão anterior nunca alcança o ramo novo, e o `anterior-igual` prova por pixel que ela não mudou. Acréscimo de 21/12 (entrega 2 do ramo paralelo): o painel de entrada (sem `tab` e sem `acao`) também é tela nova no Beta, e a escolha passou a sair de `lib/casca/telaGestao.ts` — `telaNovaDoCaso` (o que a URL pede) mais `travaAtalho`, que mantém a `Gestao.tsx` na tela enquanto um atalho do Criar está em andamento, mesmo depois de o `?acao=` sair da URL (sem ela, o painel engolia o editor de 'Sincronizar letra'). A Gestão de hoje segue atendendo a versão anterior e todo `?acao=`",
  "src/routeTree.gen.ts": "arquivo GERADO pelo router: muda sozinho quando nasce uma rota. Fase 7: /beta-peca-envio, a vista de uma peça só, só admin e sem link em menu nenhum",
  "src/lib/api.ts": "fase 6 (limpeza), aprovada pelo dono em 14/12: saiu o bloco Bolsa de Valores — 3 ações e 2 interfaces com ZERO chamadores em src, backend e scripts. Nenhuma tela chamava, então nenhuma tela muda",
  "src/cronJobs.ts": "fase 8 (16/12): nasceu `ehCicloDiario`, que diz se é o primeiro ciclo das 09h UTC (6h de Brasília). É função NOVA — `ehCronPresave` e `ehCicloDaHora`, as que o app já usava, ficaram byte a byte iguais",
  "src/server.ts": "cópia dos investimentos (30/12): o `scheduled` confere de hora em hora se a planilha dos charts recebeu os investimentos e destrava a cópia congelada, sem tela nenhuma. Antes: comentários de NPC (22/12): o `scheduled` também processa a fila de comentários automáticos do Social (ctx.waitUntil, só loga), sem tela nenhuma. Antes disso, na fase 8 (16/12): o handler do cron ganhou a conferência diária de integridade dos álbuns (álbum que diz ter N faixas e tem menos, faixa sem Código único), que só grava em LOGS quando acha problema e nunca lança. Roda no `scheduled`, dentro de `ctx.waitUntil`, e não é alcançável por tela nenhuma — a versão anterior e o Beta desenham exatamente o mesmo",
  "src/components/Player/PlayerExpandidoBeta.tsx": "camada do Beta (o `naoEhOriginal` desta catraca só reconhece DIRETÓRIOS Beta/, não o sufixo no nome do arquivo). Conserto de 16/12: a camada nasce visível (sem `opacity: 0` no `initial`, que a deixava invisível para sempre quando a animação de entrada não rodava) e desmonta 1 s depois de fechar se o AnimatePresence a segurar. Só o Beta monta esta camada",
  "src/lib/historicoOverlay.ts": "caçada da camada presa (16/12): abrir camada com o history.go() do desmontador em voo empurrava uma entrada que o go() descartava, e a camada nova fechava sozinha no popstate. Só o Beta usa este módulo (useHistoryOverlay); a versão anterior usa use-back-close.ts, e o anterior-igual confirmou 0 diferenças em 76 combinações",
  // Modo claro, 17/12: os 5 ícones do "Pra fazer hoje" sumiam no claro — a auditoria de não-texto
  // mediu âmbar 1,73:1, esmeralda 1,99:1, céu 2,16:1, violeta 2,54:1 e rosa 2,66:1, com 3:1 de
  // mínimo. O motivo foi escrito no próprio arquivo, mas não AQUI, e a catraca reprovava desde
  // então (197 pass / 1 fail no main, antes de qualquer coisa da entrega 3a). O motivo, agora
  // onde a catraca o lê:
  // Clipe "Obsession" (21/12), pedido do dono: "preciso que isso não ocorra mais". A falha era das duas versões.
  "src/lib/casca/criar.ts": "menu Criar da casca do Beta, duas mudanças. HERDADA do main (22/12, d7703f74): o item \"Revista\" passou a levar `?aba=revistas`, porque sem isso a Imprensa do Beta abria em News. DESTA entrega (fase 8, 4a): o item \"Sincronizar letra\" deixou de abrir `/empire-play/gestao?acao=editar` (a lista antiga) e passou a abrir `/meus-lancamentos`, a tela que a substituiu. Só a casca do Beta lê este menu; a versão anterior não muda. Acréscimo de 23/12 (pedido do dono): o item \"Wrapped 2026\", só admin, que abre a fila das Performances guardadas",
  "src/components/EmpirePlay/Gestao.tsx": "caso Obsession (21/12): SÓ o seletor de música do Novo Vídeo passou a ler `?pendentes=1` (lista própria, `mySongsParaVideo`), porque Material Antigo nasce pendente e não aparecia para vincular. Nenhuma classe, texto ou outro seletor mudou. Wrapped 2026 (23/12, pedido do dono): na categoria Performance e só até terça 29/12 às 10:00 de Brasília, nasce o interruptor \"Guardar para o Wrapped 2026\", que guarda o vídeo em vez de publicar (fica invisível e NADA é cadastrado até o Admin publicar). Entrou também na versão anterior de propósito: não dá pra saber quem está em qual versão, e ninguém pode perder a janela por estar na antiga. É exclusivo com o interruptor do programa da Empire TV, e some sozinho depois do prazo (a condição é `mostrarWrapped2026`, a mesma que o servidor usa). Junto, a aba `wrapped2026` e o cartão \"Wrapped 2026\" no painel, os dois só para admin — jogador nenhum vê",
  "src/components/EmpirePlay/GestaoEmpireTv.tsx": "caso Obsession (21/12): a busca de música do Admin da Empire TV ganhou `pendentes=1`, pelo mesmo motivo. Só o endereço da busca mudou",
  "src/lib/uploadVideoDireto.ts": "caso Obsession (21/12): formato que o player não toca (AVI, WMV...) é recusado antes de subir, com a mensagem do que fazer. MP4, WebM e MOV seguem o caminho de sempre",
  "src/components/Inicio/ListaPraFazer.tsx": "Modo claro (17/12): o anel do ícone é a cor do item a 13% (`${cor}22`), então tinta e fundo andam juntos — no claro o anel fica quase tão claro quanto a cor e o ícone some (medido: 1,73:1 a 2,66:1, contra 3:1 de mínimo). Nasceram o mapa TINTA_PRA_FAZER e o `tintaDe`, que trocam a cor crua do ícone por um token: no ESCURO o token resolve para o mesmo hex de hoje, então aquele pixel não muda, e no claro vai para o 800 da mesma família. Cor sem token cai na própria cor, como era antes, e `scripts/tinta-pra-fazer.test.ts` reprova se nascer item com cor fora do mapa",
};

/** Arquivo que não é do app original: nasceu no Beta ou nasceu nesta fase. */
const naoEhOriginal = (f: string) => /(^|\/)(Beta|beta)\//.test(f) || /(^|\/)(useTema\.ts|tema\.ts)$/.test(f);

describe("catraca: o ORIGINAL não muda — a fase 5 só ADICIONA o Modo claro", () => {
  const mudados = git(`diff --name-only ${BASE} HEAD -- src/`).trim().split("\n").filter(Boolean);

  test("a base da fase 5 existe e a branch realmente mexeu no app", () => {
    expect(mudados.length).toBeGreaterThan(50);
  });

  const doApp = mudados.filter((f) => !naoEhOriginal(f));
  test.each(doApp)("%s: só trocou o nome da cor (ou tem exceção escrita)", (f) => {
    let antes: string;
    try {
      antes = git(`show ${BASE}:'${f}'`);
    } catch {
      return; // arquivo novo: não existia no original, não tem como mudá-lo
    }
    // Fase 6: apagado. Sem importador é a própria limpeza; COM importador é quebra.
    if (!existsSync(join(RAIZ, f))) {
      expect(temImportador(f) ? `${f} foi apagado, mas ainda há quem o importe` : "").toBe("");
      return;
    }
    const depois = readFileSync(join(RAIZ, f), "utf8");
    const igual = semCor(antes) === semCor(depois);
    if (igual) return;
    // Mudou além do nome da cor: só passa com motivo escrito nesta catraca.
    expect(EXCECOES[f] ?? `SEM MOTIVO ESCRITO: ${f} mudou além de trocar cor crua por token`).toBe(EXCECOES[f]);
    expect(EXCECOES[f]!.length).toBeGreaterThan(20);
  });

  // Fase 6 (limpeza): arquivo APAGADO. Sem isto o `readFileSync` abaixo estoura com erro
  // confuso e a etapa reprova por motivo que não é o código (aprendizado 33).
  test("arquivo apagado passa só se ninguém o importava", () => {
    expect(temImportador("src/components/ui/sidebar.tsx")).toBe(false);
    expect(temImportador("src/lib/api.ts")).toBe(true);
  });

  test("nenhuma exceção sobrando (arquivo que voltou a ser só-cor sai da lista)", () => {
    const sobrando = Object.keys(EXCECOES).filter((f) => {
      if (!doApp.includes(f)) return true;
      // Fase 6: arquivo APAGADO não tem o que excetuar — a exceção dele sobra. Sem esta
      // linha o readFileSync abaixo estoura com ENOENT e a etapa reprova por motivo que
      // não é o código (aprendizado 33 e 38). Vale no projeto A, que apaga peças antigas.
      if (!existsSync(join(RAIZ, f))) return true;
      const antes = git(`show ${BASE}:'${f}'`);
      return semCor(antes) === semCor(readFileSync(join(RAIZ, f), "utf8"));
    });
    expect(sobrando).toEqual([]);
  });
});

describe("catraca: classe `*-so-claro` não pinta nada no ORIGINAL", () => {
  const css = readFileSync(join(RAIZ, "src/styles.css"), "utf8");
  const nomes = [...new Set([...css.matchAll(/\.([a-z0-9-]+-so-claro)\b/g)].map((m) => m[1]))];

  test("existe pelo menos uma (senão este teste não prova nada)", () => {
    expect(nomes.length).toBeGreaterThan(0);
  });

  test.each(nomes)(".%s: regra base não pinta, e só o .tema-claro pinta", (nome) => {
    const base = css.match(new RegExp(`(^|\\n)\\.${nome}\\s*\\{([^}]*)\\}`));
    const claro = css.match(new RegExp(`\\.tema-claro\\s+\\.${nome}\\s*\\{([^}]*)\\}`));
    expect(base, `.${nome} precisa de uma regra base`).not.toBeNull();
    expect(claro, `.${nome} precisa de uma regra dentro de .tema-claro`).not.toBeNull();
    // No ORIGINAL: só vale `transparent` ou `none`. Qualquer cor de verdade reprova.
    for (const linha of base![2].split(";").map((l) => l.trim()).filter(Boolean)) {
      expect(linha, `.${nome} pinta "${linha}" no ORIGINAL`).toMatch(/:\s*(transparent|none)$/);
    }
    expect(claro![1]).toMatch(/var\(--/);
  });
});
