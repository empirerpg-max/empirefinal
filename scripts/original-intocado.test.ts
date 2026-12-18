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
  "src/styles.css": "os tokens; o valor de cada um no ORIGINAL é o mesmo de antes (catraca `um token por valor escuro`)",
  "src/routes/__root.tsx": "o script que escolhe o tema antes da primeira pintura; sem tema claro guardado ele não faz nada",
  "src/components/Movimento/TextoTroca.tsx": "a opção `quebra`, que nasce desligada: sem ela o componente é o de antes",
  "src/components/EmpirePlay/BannerCarousel.tsx": "a classe `veu-so-claro`, que não pinta nada no ORIGINAL (ver item 2 desta catraca)",
  "src/components/Inicio/CronometroSemana.tsx": "o #f87171 cru virou `text-texto-perigo`, que no ORIGINAL vale exatamente #f87171",
  "src/lib/forum/lancamento.ts": "os 12 hex de nome viraram `var(--nome-cor-N)`, que no ORIGINAL valem exatamente os mesmos hex",
  "src/routes/acervo.tsx": "o `cardControle`, cujo `--linha-controle` no ORIGINAL vale o mesmo que `--linha` (branco 10%)",
  "src/routes/social.tsx": "DESFAZ uma regressão da própria fase 5: as duas classes mortas que o rename fez ganhar da folha",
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
    "fase 8, pedido do dono (15/12, ampliado em 17/12 para vídeo, álbum e o painel de entrada): a rota passou a escolher entre as telas novas do Beta (TelaNovaMusica, TelaNovoVideo, TelaNovoAlbum, TelaSubstituirAlbum e TelaGestaoInicio) e a Gestao.tsx de hoje. O desvio é um `if` só, depois de todos os hooks, decidido por `telaNovaDoCaso` (src/lib/casca/telaGestao.ts): só no Beta, com ?tab=musica|video sem ?acao=, ou ?tab=album sem ?acao= ou com ?acao=retroativo (Novo álbum), ou ?tab=album&acao=substituir (Substituir nos Charts), ou sem ?tab= e sem ?acao= (painel de entrada); em QUALQUER outro caso — versão anterior, sem tab com ?acao=editar|faixa-album|performance|banners|empiretv — renderiza o mesmo <Gestao> com as mesmas props de antes. Duas guardas, ambas só no Beta: (1) o efeito que tira o ?acao= da URL depois de aplicado agora sai cedo quando há tela nova, porque nas telas novas o ?acao= é estado de tela, não de modal — sem isso `?acao=substituir` sairia da URL e a rota, que decide a cada render, trocaria a tela debaixo do jogador; para a Gestao.tsx o efeito roda exatamente como antes; (2) `travaAtalho` (mesmo arquivo): enquanto a Gestão mostra um atalho do Criar, ela nunca vira tela nova, nem depois de o ?acao= sair da URL — sem isso, fechar o editor de `?tab=video&acao=editar` trocaria a Gestão (e o que o jogador digitou) pela tela de vídeo; a trava solta quando a Gestão remonta ou o ?tab= muda, e aí trocar de aba continua trocando de tela. A versão anterior nunca alcança nada disso (`beta` falso devolve sempre a Gestao.tsx), e o `anterior-igual` prova por pixel que ela não mudou",
  "src/routeTree.gen.ts": "arquivo GERADO pelo router: muda sozinho quando nasce uma rota. Fase 7: /beta-peca-envio, a vista de uma peça só, só admin e sem link em menu nenhum",
  "src/lib/api.ts": "fase 6 (limpeza), aprovada pelo dono em 14/12: saiu o bloco Bolsa de Valores — 3 ações e 2 interfaces com ZERO chamadores em src, backend e scripts. Nenhuma tela chamava, então nenhuma tela muda",
  "src/components/Player/PlayerExpandidoBeta.tsx": "camada do Beta (o `naoEhOriginal` desta catraca só reconhece DIRETÓRIOS Beta/, não o sufixo no nome do arquivo). Conserto de 16/12: a camada nasce visível (sem `opacity: 0` no `initial`, que a deixava invisível para sempre quando a animação de entrada não rodava) e desmonta 1 s depois de fechar se o AnimatePresence a segurar. Só o Beta monta esta camada",
  "src/lib/historicoOverlay.ts": "caçada da camada presa (16/12): abrir camada com o history.go() do desmontador em voo empurrava uma entrada que o go() descartava, e a camada nova fechava sozinha no popstate. Só o Beta usa este módulo (useHistoryOverlay); a versão anterior usa use-back-close.ts, e o anterior-igual confirmou 0 diferenças em 76 combinações",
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
