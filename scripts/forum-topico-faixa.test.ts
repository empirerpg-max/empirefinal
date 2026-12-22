// Fase D (pedido do dono, 08/12): a rota do tópico
// GET /api/empire-play/forum/:tipo/:id lia as abas de comentário sem faixa
// (A:ZZ, largura inteira) a cada tópico aberto. Agora lê A:H.
//
// Comparador: o comentário montado e o filtro do tópico têm de sair IDÊNTICOS
// com A:H e com a largura inteira. O que está além de H nessas abas não é lido
// por `montarComentarioDoForum` (A tópico, B jogadorId, C jogador, D texto/nota,
// E/F reações e data, G reply_to, H marca "sem avaliação").
import { describe, expect, test } from "bun:test";
import {
  objetosComRowIndex,
  comentarioPertenceAoTopico,
  montarComentarioDoForum,
} from "../backend/src/controllers/empirePlayController";

// Largura inteira: A..L. I/J/K/L são colunas que a aba pode ter e que a tela
// não usa (em produção, sobras de migração).
const LARGURA_INTEIRA = [
  ["ID do tópico", "jogadorId", "Jogador", "Comentário", "Reações", "", "", "", "Sobra1", "Sobra2", "Sobra3", "Sobra4"],
  ["t1", "77", "Ana", "Que faixa boa", '{"🔥":["77"]}', "01/12/2026 10:00", "", "", "x", "y", "z", "w"],
  ["t1", "88", "Bia", "Concordo", "", "01/12/2026 11:00", "2", "Sim", "x", "y", "z", "w"],
  ["t2", "99", "Cau", "De outro tópico", "", "01/12/2026 12:00", "", "", "x", "y", "z", "w"],
];

const ATE_H = LARGURA_INTEIRA.map((r) => r.slice(0, 8));

const CTX = {
  mediaItem: null,
  fotoPorJogadorId: new Map([["77", "https://foto/77.jpg"]]),
  sheetComments: "Comentarios_Musicas",
  replyToColumnKey: "coluna_7",
};

function montarTudo(linhas: string[][]) {
  return objetosComRowIndex("Comentarios_Musicas", linhas)
    .map(({ rec, rowIndex }) => ({ ...rec, __rowIndex: rowIndex }))
    .filter((rec) => comentarioPertenceAoTopico(rec, "t1", "t1", ""))
    .map((rec, idx) => montarComentarioDoForum(rec, idx, CTX));
}

describe("faixa A:H nas abas de comentário", () => {
  test("mesmo número de comentários do tópico", () => {
    expect(montarTudo(ATE_H).length).toBe(montarTudo(LARGURA_INTEIRA).length);
    expect(montarTudo(ATE_H).length).toBe(2);
  });

  test("cada comentário sai idêntico, campo por campo", () => {
    const h = montarTudo(ATE_H);
    const inteira = montarTudo(LARGURA_INTEIRA);
    for (let i = 0; i < inteira.length; i++) {
      expect(Object.keys(h[i]!).sort()).toEqual(Object.keys(inteira[i]!).sort());
      expect(h[i]).toEqual(inteira[i]!);
    }
  });

  test("reação, reply_to, data e foto continuam vindo (não são colunas perdidas)", () => {
    const [primeiro, segundo] = montarTudo(ATE_H);
    expect(primeiro!.jogador).toBe("Ana");
    expect(primeiro!.foto).toBe("https://foto/77.jpg");
    expect(primeiro!.reactions).toEqual({ "🔥": 1 });
    expect(primeiro!.reactedBy).toEqual({ "🔥": ["77"] });
    expect(segundo!.replyTo).toBe("2");
  });

  test("comentário de OUTRO tópico continua fora", () => {
    expect(montarTudo(ATE_H).some((c) => c.comentario === "De outro tópico")).toBe(false);
  });

  test("a faixa declarada no controller é A:H (se alguém trocar, este teste conta por quê)", async () => {
    const fonte = await Bun.file("backend/src/controllers/empirePlayController.ts").text();
    expect(fonte).toContain('const FAIXA_ABAS_COMENTARIO = "A:H"');
  });
});
