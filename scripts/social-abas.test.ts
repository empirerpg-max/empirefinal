// Fase 4, Task 9: lógica pura das abas do Social no Beta e a lista "Interagindo como".
// O filtro de rede saiu com o Explorar (13/12): o teste abaixo trava a volta dele.
import { beforeEach, describe, expect, test } from "bun:test";
import { ABAS_SOCIAL_BETA, abaDaUrl } from "../src/lib/social/abas";
import {
  perfisPublicos,
  interagirComoOpcoes,
  escolherInteragirComo,
  salvarInteragirComo,
  interagirComoSalvo,
  CHAVE_INTERAGIR_COMO,
} from "../src/lib/social/interagirComo";

function falsoStorage() {
  const m = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
  return m;
}

describe("abas do Social no Beta", () => {
  test("aba da URL: valor conhecido vale, desconhecido cai em Feed", () => {
    expect(abaDaUrl({ aba: "Videos" })).toBe("Videos");
    expect(abaDaUrl({ aba: "Settings" })).toBe("Feed"); // Config saiu (5.6)
    expect(abaDaUrl({ aba: "News" })).toBe("Feed"); // News foi para a Imprensa
    expect(abaDaUrl({})).toBe("Feed");
    expect(abaDaUrl({ aba: 7 })).toBe("Feed");
  });
  test("link antigo ?aba=Industry vira Perfis", () => {
    expect(abaDaUrl({ aba: "Industry" })).toBe("Perfis");
  });
  test("Imprensa não é aba do Social: não entra em ABAS_SOCIAL_BETA (R11)", () => {
    expect([...ABAS_SOCIAL_BETA]).not.toContain("Imprensa");
    expect([...ABAS_SOCIAL_BETA]).toEqual(["Feed", "Videos", "Midia", "Perfis"]);
  });
});

test("o filtro por rede saiu do app", async () => {
  const abas = await import("../src/lib/social/abas");
  for (const k of ["REDES", "CHAVE_REDE", "redeSalvaDoAparelho", "salvarRede", "redeParaServidor"]) {
    expect(abas).not.toHaveProperty(k);
  }
});

// ---- comparador: o código de ANTES (copiado literalmente de src/routes/social.tsx no commit ca183fe) × o novo
function perfisPublicosAntes(profiles: any[]) {
  const vistos = new Set<string>();
  const out: { nome: string; foto: string }[] = [];
  for (const p of profiles) {
    if ((p.telegramId || "").trim().toLowerCase() !== "todos") continue;
    const chave = p.artista.trim().toLowerCase();
    if (!chave || vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({ nome: p.artista, foto: p.avatar_url || p.avatar || p.foto || "" });
  }
  return out;
}
function interagirComoOpcoesAntes(myArtists: any[], perfisPublicos: { nome: string; foto: string }[]) {
  const nomesProprios = new Set(myArtists.map((a) => a.nome));
  return [...myArtists, ...perfisPublicos.filter((p) => !nomesProprios.has(p.nome))];
}
const PERFIS = [
  { artista: "Pitchfork", rede: "Instagram", telegramId: "Todos", avatar_url: "http://x/p.png" },
  { artista: "Pitchfork", rede: "Twitter", telegramId: " todos ", avatar: "http://x/p2.png" },
  { artista: "TMZ", rede: "Twitter", telegramId: "TODOS", foto: "http://x/t.png" },
  { artista: "  ", rede: "Twitter", telegramId: "Todos" },
  { artista: "Kai Moreau", rede: "Instagram", telegramId: "outro" },
  { artista: "Nova Valente", rede: "Instagram", telegramId: "Todos" },
  { artista: "Sem Foto", rede: "TikTok", telegramId: "Todos" },
];
const MEUS = [{ nome: "Nova Valente", foto: "a.png" }, { nome: "Artista Teste" }];

describe("Interagindo como: a lista nova é idêntica à da tela antiga", () => {
  test("perfis públicos (mesma entrada, JSON idêntico)", () => {
    expect(JSON.stringify(perfisPublicos(PERFIS))).toBe(JSON.stringify(perfisPublicosAntes(PERFIS)));
  });
  test("opções (mesma entrada, JSON idêntico), com perfil público repetido de um artista do jogador", () => {
    const antes = interagirComoOpcoesAntes(MEUS, perfisPublicosAntes(PERFIS));
    expect(JSON.stringify(interagirComoOpcoes(MEUS, PERFIS))).toBe(JSON.stringify(antes));
    expect(antes.map((o: any) => o.nome)).toEqual(["Nova Valente", "Artista Teste", "Pitchfork", "TMZ", "Sem Foto"]);
  });
  test("sem artistas e sem perfis: lista vazia nas duas", () => {
    expect(JSON.stringify(interagirComoOpcoes([], []))).toBe(JSON.stringify(interagirComoOpcoesAntes([], [])));
  });
});

describe("escolha do 'Interagindo como' salva no aparelho", () => {
  beforeEach(() => void falsoStorage());
  const ops = [{ nome: "Nova Valente" }, { nome: "Pitchfork" }];
  test("sem salvo: o primeiro", () => expect(escolherInteragirComo(ops, "")?.nome).toBe("Nova Valente"));
  test("salvo que existe vale", () => {
    salvarInteragirComo("Pitchfork");
    expect(interagirComoSalvo()).toBe("Pitchfork");
    expect(escolherInteragirComo(ops, interagirComoSalvo())?.nome).toBe("Pitchfork");
    expect(localStorage.getItem(CHAVE_INTERAGIR_COMO)).toBe("Pitchfork");
  });
  test("salvo que sumiu das opções cai no primeiro; sem opções, null", () => {
    expect(escolherInteragirComo(ops, "Ex-artista")?.nome).toBe("Nova Valente");
    expect(escolherInteragirComo([], "x")).toBeNull();
  });
});
