import { test, expect } from "bun:test";
import {
  limitesSemanaEmpire,
  rotuloSemana,
  textoFechaEm,
  ajustarRelogio,
  agoraCorrigido,
  cabecalhoConfiavel,
} from "../src/lib/semana";
import { mesclarBoasVindas, ESTADO_SEGURO } from "../src/lib/beta/regras";
import {
  programaAoVivo,
  PREMIACOES_ABERTAS,
  SEUS_PREMIOS,
  ITENS_BOAS_VINDAS,
  deveMostrarBoasVindas,
  textoAssistindo,
  contagemCurta,
  type ProgramaTv,
} from "../src/lib/beta/inicio";

test("limitesSemanaEmpire: virada na quarta 00:00 de Brasília", () => {
  const l = limitesSemanaEmpire(Date.UTC(2026, 10, 25, 3, 0, 0));
  expect(l.inicioMs).toBe(Date.UTC(2026, 10, 25, 3, 0, 0));
  expect(l.fimMs).toBe(Date.UTC(2026, 11, 2, 3, 0, 0));
  const antes = limitesSemanaEmpire(Date.UTC(2026, 10, 25, 2, 59, 59));
  expect(antes.inicioMs).toBe(Date.UTC(2026, 10, 18, 3, 0, 0));
  expect(antes.fimMs).toBe(Date.UTC(2026, 10, 25, 3, 0, 0));
});

test("rotuloSemana termina na terça", () => {
  expect(rotuloSemana(Date.UTC(2026, 10, 28, 15, 0, 0))).toBe("Semana 25/11 – 01/12");
});

test("textoFechaEm: dias e contagem regressiva nas últimas 24h", () => {
  expect(textoFechaEm((6 * 24 + 8) * 3600e3 + 6 * 60e3)).toEqual({ texto: "6d 08h 06min", urgente: false });
  expect(textoFechaEm(5 * 3600e3 + 12 * 60e3 + 33e3)).toEqual({ texto: "05:12:33", urgente: true });
  expect(textoFechaEm(24 * 3600e3).urgente).toBe(true);
});

test("ajustarRelogio guarda a diferença com o servidor", () => {
  const T = Date.now();
  ajustarRelogio(new Date(T + 2 * 3600e3).toUTCString(), T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
  ajustarRelogio(null, T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
  ajustarRelogio("lixo", T);
  expect(Math.abs(agoraCorrigido() - Date.now() - 2 * 3600e3)).toBeLessThanOrEqual(1000);
  ajustarRelogio(new Date(T).toUTCString(), T); // zera o desvio pros outros testes
});

// 20:00 e 22:00 de Brasília = 23:00 e 01:00 UTC.
const BRT = (h: number, m = 0) => Date.UTC(2026, 10, 28, h + 3, m, 0);
const prog = (titulo: string, horario: string, duracao_min: number | undefined = 120, extra: Partial<ProgramaTv> = {}): ProgramaTv => ({
  titulo,
  data: "28/11/2026",
  horario,
  duracao_min,
  ...extra,
});

test("programaAoVivo: sem programas, nada no ar", () => {
  expect(programaAoVivo([], BRT(21))).toBeNull();
});

test("programaAoVivo: 20:00–22:00 e agora 21:00 → ele; 22:00 (fim exclusivo) → null", () => {
  const p = prog("Show", "20:00", 120);
  expect(programaAoVivo([p], BRT(21))).toBe(p);
  expect(programaAoVivo([p], BRT(20))).toBe(p);
  expect(programaAoVivo([p], BRT(22))).toBeNull();
  expect(programaAoVivo([p], BRT(19, 59))).toBeNull();
});

test("programaAoVivo: dois no ar → o de início mais recente", () => {
  const a = prog("A", "20:00", 180);
  const b = prog("B", "21:00", 60);
  expect(programaAoVivo([a, b], BRT(21, 30))).toBe(b);
  expect(programaAoVivo([b, a], BRT(21, 30))).toBe(b);
});

test("programaAoVivo: ignora finalizado e data inválida", () => {
  expect(programaAoVivo([prog("X", "20:00", 120, { finalizado: true })], BRT(21))).toBeNull();
  expect(programaAoVivo([prog("Y", "20:00", 120, { data: "lixo" })], BRT(21))).toBeNull();
});

test("programaAoVivo: ao_vivo true sem duração → no ar", () => {
  const p = prog("Live", "20:00", undefined, { ao_vivo: true });
  expect(programaAoVivo([p], BRT(21))).toBe(p);
});

test("programaAoVivo: ao_vivo false dentro da janela → null; sem sinal e sem duração → null", () => {
  expect(programaAoVivo([prog("X", "20:00", 120, { ao_vivo: false })], BRT(21))).toBeNull();
  expect(programaAoVivo([{ titulo: "Y", data: "28/11/2026", horario: "20:00" }], BRT(21))).toBeNull();
});

test("programaAoVivo: finalizado nunca fica no ar, mesmo com ao_vivo", () => {
  expect(programaAoVivo([prog("Z", "20:00", 120, { ao_vivo: true, finalizado: true })], BRT(21))).toBeNull();
});

test("Premiações: rótulos e destinos exatos", () => {
  expect(PREMIACOES_ABERTAS).toEqual([
    { rotulo: "Indicar", to: "/premiacoes/indicar" },
    { rotulo: "Votação", to: "/premiacoes/votacao" },
    { rotulo: "Inscrição em festival", to: "/festivais/inscricao" },
  ]);
  expect(SEUS_PREMIOS).toEqual({ rotulo: "Prêmios já ganhos", to: "/premiacoes" });
});

test("deveMostrarBoasVindas: todas as combinações", () => {
  for (const versao of ["beta", "anterior"] as const)
    for (const boasVindasVistas of [false, true])
      for (const impersonando of [false, true])
        for (const jaFechadaNestaSessao of [false, true])
          for (const pendente of [false, true]) {
            const esperado = versao === "beta" && !boasVindasVistas && !impersonando && !jaFechadaNestaSessao && !pendente;
            expect(deveMostrarBoasVindas({ versao, boasVindasVistas, impersonando, jaFechadaNestaSessao, pendente })).toBe(esperado);
            if (impersonando || pendente) expect(deveMostrarBoasVindas({ versao, boasVindasVistas, impersonando, jaFechadaNestaSessao, pendente })).toBe(false);
          }
  expect(deveMostrarBoasVindas({ versao: "beta", boasVindasVistas: false, impersonando: false, jaFechadaNestaSessao: false, pendente: false })).toBe(true);
});

test("ITENS_BOAS_VINDAS: 5 itens do protótipo, sem Playlists", () => {
  expect(ITENS_BOAS_VINDAS.length).toBe(5);
  expect(ITENS_BOAS_VINDAS.map((i) => i.titulo)).toEqual([
    "Empire TV, Turnês e Premiações",
    "Acervo (agora Imprensa)",
    "Gestão e Pre-save",
    "Perfil, Ponto, Market, Premiações",
    "Fórum",
  ]);
  expect(ITENS_BOAS_VINDAS.map((i) => i.onde)).toEqual([
    "Início › abas no topo",
    "Social › Imprensa",
    "botão ＋ Criar",
    "sua foto, no topo",
    "aba própria na barra de baixo",
  ]);
  for (const i of ITENS_BOAS_VINDAS) {
    expect(`${i.titulo} ${i.onde}`.toLowerCase()).not.toContain("playlists");
    expect(i.icone.length).toBeGreaterThan(0);
  }
});

test("cabecalhoConfiavel: só resposta que não saiu de cache acerta o relógio", () => {
  expect(cabecalhoConfiavel({ cacheControl: null, age: null })).toBe(true);
  expect(cabecalhoConfiavel({ cacheControl: "no-store", age: null })).toBe(true);
  expect(cabecalhoConfiavel({ cacheControl: "no-cache, private", age: null })).toBe(true);
  expect(cabecalhoConfiavel({ cacheControl: "private, max-age=0", age: null })).toBe(true);
  expect(cabecalhoConfiavel({ cacheControl: "public, max-age=86400", age: null })).toBe(false);
  expect(cabecalhoConfiavel({ cacheControl: "max-age=60", age: null })).toBe(false);
  expect(cabecalhoConfiavel({ cacheControl: "s-maxage=300", age: null })).toBe(false);
  expect(cabecalhoConfiavel({ cacheControl: "public", age: null })).toBe(false);
  expect(cabecalhoConfiavel({ cacheControl: "no-store", age: "0" })).toBe(false);
  expect(cabecalhoConfiavel({ cacheControl: null, age: "120" })).toBe(false);
});

test("mesclarBoasVindas: pendente no aparelho vence o false do servidor", () => {
  const servidor = { ...ESTADO_SEGURO, modo: "todos" as const, podeVer: true, versao: "beta" as const, boasVindasVistas: false };
  expect(mesclarBoasVindas(servidor, true).boasVindasVistas).toBe(true);
  expect(mesclarBoasVindas(servidor, true).versao).toBe("beta");
  expect(mesclarBoasVindas(servidor, false)).toBe(servidor);
  const vistas = { ...servidor, boasVindasVistas: true };
  expect(mesclarBoasVindas(vistas, true)).toBe(vistas);
});

test("textoAssistindo: só com gente na sala", () => {
  expect(textoAssistindo(23)).toBe("23 assistindo");
  expect(textoAssistindo(1)).toBe("1 assistindo");
  expect(textoAssistindo(1500)).toBe("1.500 assistindo");
  expect(textoAssistindo(0)).toBeNull();
  expect(textoAssistindo(undefined)).toBeNull();
  expect(textoAssistindo(Number.NaN)).toBeNull();
});

test("contagemCurta: forma curta do protótipo (faixa Ao vivo)", () => {
  expect(contagemCurta(23)).toBe("23");
  expect(contagemCurta(1200)).toBe("1,2 mil");
  expect(contagemCurta(15400)).toBe("15,4 mil");
  expect(contagemCurta(0)).toBeNull();
  expect(contagemCurta(undefined)).toBeNull();
});
