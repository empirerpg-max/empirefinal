import { test, expect } from "bun:test";
// Task 8 (22/12): fatos dos charts para os comentários de NPC comparar artistas, e a foto que falha.
// Uso: bun test scripts/social-npc-fatos.test.ts
import { fatosDeComparacao, vizinhosDe } from "../src/lib/social/npc/fatos";
import { ELENCO } from "../src/lib/social/npc/elenco";

const linha = (
  chart: string,
  pos: number,
  artistas: string[],
  titulo = `${artistas[0]} - Música`,
) => ({ chart, pos, titulo, artistas });
const base = {
  artista: "Nova Valente",
  rivais: ["Rival Zed"],
  amigos: [] as string[],
  semana: [],
  seguidores: {},
};

test("artista #3 e rival #1 no SPOTIFY: fato com as duas posições e o nome do rival", () => {
  const fatos = fatosDeComparacao({
    ...base,
    semana: [linha("SPOTIFY", 1, ["Rival Zed"]), linha("SPOTIFY", 3, ["nova valente"])],
  });
  expect(fatos).toHaveLength(1);
  expect(fatos[0]).toContain("SPOTIFY");
  expect(fatos[0]).toContain("Nova Valente em #3");
  expect(fatos[0]).toContain("Rival Zed em #1");
});

test("vale o crédito do título, sem ligar para acento e caixa; música juntos vira um fato só", () => {
  const fatos = fatosDeComparacao({
    ...base,
    artista: "Anníbal Páris",
    rivais: [],
    amigos: ["Helenna"],
    semana: [linha("YOUTUBE", 4, ["ANNIBAL PARIS"], "Annibal Paris - Noite (feat. Helenna)")],
  });
  expect(fatos).toEqual(["YOUTUBE desta semana: Anníbal Páris e Helenna juntos em #4."]);
});

test("sem os dois na semana: só seguidores; sem rival nem amigo: nada", () => {
  const semana = [linha("SPOTIFY", 1, ["Outra Pessoa"])];
  const seguidores = { "nova valente": 900_000, "rival zed": 2_340_000 };
  expect(fatosDeComparacao({ ...base, semana, seguidores })).toEqual([
    "No Instagram: Nova Valente tem 900 mil seguidores e Rival Zed, 2,3 milhões.",
  ]);
  expect(fatosDeComparacao({ ...base, semana })).toEqual([]);
  expect(fatosDeComparacao({ ...base, rivais: [], semana, seguidores })).toEqual([]);
});

test("nunca mais de 3 fatos, e os dos charts vêm primeiro", () => {
  const rivais = ["R1", "R2", "R3", "R4"];
  const fatos = fatosDeComparacao({
    ...base,
    rivais,
    semana: ["Nova Valente", ...rivais].map((n, i) => linha("SPOTIFY", i + 1, [n])),
    seguidores: Object.fromEntries(["Nova Valente", ...rivais].map((n) => [n, 1000])),
  });
  expect(fatos).toHaveLength(3);
  expect(fatos.every((f) => f.startsWith("SPOTIFY"))).toBe(true);
});

test("vizinhosDe: rivais e amigos do mapa, pelo peso, sem ligar para acento e caixa", () => {
  expect(vizinhosDe("sa5m")).toEqual({
    rivais: ["Samantha Cooper", "Nathan"],
    amigos: ["TED", "MOON GIRLS"],
  });
  expect(vizinhosDe("ANNIBAL PARIS")).toEqual({ rivais: ["Alexxa Hills"], amigos: ["Helenna"] });
  expect(vizinhosDe("Nova Valente")).toEqual({ rivais: [], amigos: [] });
});

// Review Focus 5: SmartImg tenta a URL e, no erro, o proxy do Drive; foto de fora não tem proxy,
// então o segundo passo já é o fallback (a inicial do AvatarSocial), nunca o ícone quebrado.
test("foto do Picsum que falha cai direto na inicial", async () => {
  const { driveImg, driveRawImg } = await import("../src/lib/api");
  const fotos = ELENCO.map((p) => p.foto).filter(Boolean);
  expect(fotos.length).toBeGreaterThan(0);
  for (const f of fotos) {
    expect(driveImg(f)).toBe(f);
    expect(driveRawImg(f)).toBeUndefined();
  }
});
