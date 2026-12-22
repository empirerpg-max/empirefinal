// Regras do plano de reconciliação de `musicas` (planilha -> D1). A parte perigosa é
// APAGAR: uma leitura ruim da planilha não pode esvaziar o espelho que o app lê primeiro.
import { describe, expect, it } from "bun:test";
import { alertaDeGravacoes, assinaturaMusica, assinaturasDoD1, planoApagarMusicas } from "./musicasReconciliacaoD1";
import { MUSICAS_UPSERT_COLUNAS, valoresMusicaUpsert, type MusicaUpsert } from "./musicasDbService";

describe("planoApagarMusicas", () => {
  it("apaga só a chave que não existe mais na planilha", () => {
    const p = planoApagarMusicas(["t:a", "c:EMP1|X"], ["t:a", "c:EMP1|X", "c:Data|X"]);
    expect(p.sobrando).toEqual(["c:Data|X"]);
    expect(p.bloqueado).toBe(false);
  });

  it("não apaga nada quando o D1 já é igual à planilha", () => {
    expect(planoApagarMusicas(["t:a"], ["t:a"]).sobrando).toEqual([]);
  });

  it("bloqueia quando a planilha veio curta demais pra ser verdade, mas DIZ o que sobrou", () => {
    // Sem a lista, quem lê a simulação não consegue decidir se o bloqueio é susto ou lixo real.
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1", "t:2"], d1);
    expect(p.bloqueado).toBe(true);
    expect(p.sobrando.length).toBe(198);
    expect(p.motivo).toContain("198");
  });

  it("deixa apagar acima do limite quando quem chamou assumiu (forçar)", () => {
    const d1 = Array.from({ length: 200 }, (_, i) => `t:${i}`);
    const p = planoApagarMusicas(["t:1"], d1, { forcar: true });
    expect(p.bloqueado).toBe(false);
    expect(p.sobrando.length).toBe(199);
  });

  it("chave repetida na planilha não vira apagar nem conta duas vezes", () => {
    const p = planoApagarMusicas(["t:a", "t:a"], ["t:a", "t:b"]);
    expect(p.sobrando).toEqual(["t:b"]);
  });
});

// A parte CARA é GRAVAR: a primeira versão regravava a planilha inteira a cada rodada do
// cron (10 min), e cada linha custa 5 linhas gravadas no D1 (a tabela + 4 índices) — ~738 mil
// por dia, 7x o limite diário do plano gratuito. A regra agora é: rodada sem mudança não grava
// NADA. Quem garante isso é a assinatura, calculada pela MESMA fórmula dos dois lados.
describe("assinaturaMusica (só grava o que mudou)", () => {
  const linha = (over: Partial<MusicaUpsert> = {}): MusicaUpsert => ({
    codigoUnico: "EMP001",
    idTopico: "123",
    titulo: "LOST FREQUENCY",
    artista: "Samantha Cooper",
    album: "WELL, IT'S OVER",
    weeks: 3,
    ordem: 11,
    metacriticMedia: 7.5,
    pendente: false,
    reportadoIncorreto: false,
    ...over,
  });

  /** O que o D1 devolveria pra essa mesma música (o SELECT traz as colunas do upsert). */
  const comoNoD1 = (m: MusicaUpsert): Record<string, unknown> => {
    const v = valoresMusicaUpsert(m);
    return Object.fromEntries(MUSICAS_UPSERT_COLUNAS.map((c, i) => [c, v[i]]));
  };

  it("linha igual nos dois lados tem a mesma assinatura (não vira gravação)", () => {
    const m = linha();
    const noD1 = assinaturasDoD1([comoNoD1(m)]);
    expect(noD1.get(String(valoresMusicaUpsert(m)[0]))).toBe(assinaturaMusica(valoresMusicaUpsert(m)));
  });

  it("qualquer campo diferente muda a assinatura (a mudança não passa batida)", () => {
    const base = assinaturaMusica(valoresMusicaUpsert(linha()));
    for (const mudanca of [
      { titulo: "LOST FREQUENCY (Live)" },
      { album: "OUTRO ÁLBUM" },
      { ordem: 1 },
      { weeks: 4 },
      { metacriticMedia: 7.6 },
      { pendente: true },
      { letra: "agora tem letra" },
      { artista2: "Convidado" },
    ] satisfies Partial<MusicaUpsert>[]) {
      expect(assinaturaMusica(valoresMusicaUpsert(linha(mudanca)))).not.toBe(base);
    }
  });

  it("vazio e ausente não são a mesma coisa (senão some mudança de verdade)", () => {
    const vazio = assinaturaMusica(valoresMusicaUpsert(linha({ album: "" })));
    const ausente = assinaturaMusica(valoresMusicaUpsert(linha({ album: null })));
    expect(vazio).not.toBe(ausente);
  });

  it("número que volta do D1 como texto conta como igual (afinidade do SQLite)", () => {
    // O D1 guarda `weeks` como INTEGER; dependendo do driver o valor volta 3 ou "3".
    const m = linha({ weeks: 3 });
    const comTexto = { ...comoNoD1(m), weeks: "3", ordem: "11", metacritic_media: "7.5" };
    expect(assinaturasDoD1([comTexto]).get(String(valoresMusicaUpsert(m)[0]))).toBe(
      assinaturaMusica(valoresMusicaUpsert(m)),
    );
  });

  it("a assinatura cobre TODAS as colunas que o upsert grava", () => {
    // Se amanhã alguém acrescentar coluna ao upsert e esquecer da comparação, a mudança
    // dessa coluna nunca chegaria ao D1. Os dois lados saem da mesma lista — isto prova.
    expect(valoresMusicaUpsert(linha()).length).toBe(MUSICAS_UPSERT_COLUNAS.length);
  });

  it("atualizado_em não entra na comparação (senão toda rodada seria diferente)", () => {
    expect(MUSICAS_UPSERT_COLUNAS).not.toContain("atualizado_em");
    expect(MUSICAS_UPSERT_COLUNAS).not.toContain("criado_em");
  });
});

describe("alertaDeGravacoes (tripwire de custo)", () => {
  it("rodada normal — quase nada gravado — não alerta", () => {
    expect(alertaDeGravacoes(0, 1000)).toBeUndefined();
    expect(alertaDeGravacoes(12, 1000)).toBeUndefined();
  });

  it("catálogo inteiro regravado (o bug de 09/12) alerta e diz o custo no D1", () => {
    const a = alertaDeGravacoes(1000, 1000);
    expect(a).toContain("1000 de 1000");
    expect(a).toContain("5000"); // 5 linhas gravadas por música (tabela + 4 índices)
  });

  it("não alerta por pouca coisa numa planilha pequena (teto mínimo de 50)", () => {
    expect(alertaDeGravacoes(40, 60)).toBeUndefined();
    expect(alertaDeGravacoes(51, 60)).toBeDefined();
  });
});
