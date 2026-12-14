import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";

// 14/12 — varredura do Modo claro pedida pelo dono.
//
// Por que este teste existe: a auditoria de contraste (tv-beta-auditoria.mjs) só mede
// a tela que ALGUÉM LEMBROU de cadastrar em cenas-beta.mjs. Quando o dono abriu o app
// no claro, achou à mão dois erros de leitura (o título da playlist e a letra da música)
// em telas que a auditoria nunca tinha visitado — ela dizia "tudo OK" porque não olhou.
//
// Então a lacuna deixa de ser invisível: o número de rotas sem cena fica registrado aqui
// e só pode CAIR. Rota nova nasce com cena, ou este teste reprova.
//
// O que ele NÃO cobre: camada por cima (folha, player, overlay) não é rota, então não
// entra na conta — essas continuam dependendo de alguém cadastrar a cena. Rota com
// parâmetro ($id, $nome) também fica de fora: precisa de dado de exemplo para abrir.

const urlDaRota = (arquivo: string) =>
  "/" +
  arquivo
    .replace(/\.tsx$/, "")
    .replace(/_/g, "")
    .replace(/\.index$/, "")
    .replace(/\./g, "/")
    .replace(/^index$/, "");

async function rotasSemCena(): Promise<string[]> {
  const mod = await import("./navegador/cenas-beta.mjs");
  const cenas = Object.values(mod).find(Array.isArray) as { url?: string }[];
  const comCena = new Set(cenas.map((c) => (c.url ?? "").split("?")[0]));
  const rotas = readdirSync("src/routes").filter((f) => f.endsWith(".tsx") && f !== "__root.tsx");
  const fora = new Set<string>();
  for (const arquivo of rotas) {
    const u = urlDaRota(arquivo);
    if (/\$/.test(u)) continue; // rota com parâmetro: precisa de dado de exemplo
    if (!comCena.has(u === "/index" ? "/" : u)) fora.add(u);
  }
  return [...fora].sort();
}

// Quantas rotas ainda não têm cena. SÓ PODE CAIR. Ao cadastrar cenas novas, baixe o número
// (o teste diz o valor exato na mensagem de erro).
//
// 14/12: começou em 33 e caiu para 13 ao cadastrar as 20 telas de jogador que faltavam.
// As 13 que sobram são de admin ou de teste (beta-admin, beta-pecas, gestao-usuarios,
// empire-play/gestao*, registro-album-pendente, festivais/inscricao, ponto/*/planilha,
// tv e tv-teste-*) — a sala da TV tem roteiros próprios (tv-beta-*).
const TETO = 13;

describe("cobertura da auditoria de tema", () => {
  test(`no máximo ${TETO} rotas sem cena (o número só pode cair)`, async () => {
    const fora = await rotasSemCena();
    if (fora.length > TETO)
      throw new Error(
        `${fora.length} rotas sem cena na auditoria (teto ${TETO}). Cadastre a cena em ` +
          `scripts/navegador/cenas-beta.mjs ou, se caiu, baixe o TETO para ${fora.length}:\n` +
          fora.map((u) => "  " + u).join("\n"),
      );
    expect(fora.length).toBeLessThanOrEqual(TETO);
  });

  test("as telas que o dono abriu no claro estão cadastradas", async () => {
    const mod = await import("./navegador/cenas-beta.mjs");
    const cenas = Object.values(mod).find(Array.isArray) as { nome: string }[];
    const nomes = new Set(cenas.map((c) => c.nome));
    // A playlist (título branco no branco) e a letra (texto ilegível): os dois achados à mão.
    for (const nome of ["playlist-ao-vivo", "lancamento-musicas", "lancamento-album-letra"])
      expect(nomes.has(nome), `cena "${nome}" sumiu de cenas-beta.mjs`).toBe(true);
  });
});
