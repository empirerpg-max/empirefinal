import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Textos visíveis que não podem mais aparecer (o app não roda no Telegram, e o 404 é em português).
// Lê os arquivos como texto; comentários que citam o Telegram não entram nesta lista.
const raiz = join(import.meta.dir, "..");
const ler = (arquivo: string) => readFileSync(join(raiz, arquivo), "utf8");
// Mensagem curta na falha (toContain imprimiria o arquivo inteiro).
const tem = (arquivo: string, texto: string) =>
  expect({ arquivo, texto, achou: ler(arquivo).includes(texto) }).toEqual({
    arquivo,
    texto,
    achou: true,
  });
const naoTem = (arquivo: string, texto: string) =>
  expect({ arquivo, texto, achou: ler(arquivo).includes(texto) }).toEqual({
    arquivo,
    texto,
    achou: false,
  });

const PROIBIDOS: readonly [string, string][] = [
  ["src/routes/__root.tsx", "Page not found"],
  ["src/routes/__root.tsx", "Go home"],
  ["src/routes/__root.tsx", "Canais oficiais Telegram"],
  ["src/routes/__root.tsx", "Conecte seu Telegram primeiro"],
  ["src/components/Casca/CascaAnterior.tsx", "Canais oficiais Telegram"],
  ["src/routes/ponto.index.tsx", "Abra o app pelo Telegram"],
  ["src/routes/ponto.index.tsx", "Seu Telegram ID"],
  ["src/components/EmpirePlay/Gestao.tsx", "Abra o app pelo Telegram"],
  ["src/components/EmpirePlay/Gestao.tsx", "seu usuário do Telegram"],
  ["src/routes/acesso-rapido.tsx", "Canais oficiais no Telegram"],
  ["src/routes/acesso-rapido.tsx", "no Telegram"],
];

describe("casca: textos visíveis", () => {
  for (const [arquivo, texto] of PROIBIDOS) {
    test(`${arquivo} não mostra "${texto}"`, () => {
      let conteudo = "";
      try {
        conteudo = ler(arquivo);
      } catch {
        return; // arquivo ainda não existe: nada a conferir
      }
      expect({ arquivo, texto, achou: conteudo.includes(texto) }).toEqual({
        arquivo,
        texto,
        achou: false,
      });
    });
  }

  test("404 em português", () => {
    tem("src/routes/__root.tsx", "Página não encontrada");
    tem("src/routes/__root.tsx", "A página que você procura não existe ou mudou de lugar.");
    tem("src/routes/__root.tsx", "Voltar ao Início");
  });

  test("textos novos", () => {
    tem("src/routes/__root.tsx", "Entre na sua conta primeiro");
    tem("src/routes/ponto.index.tsx", "Entre na sua conta para acessar o Ponto.");
    tem("src/routes/ponto.index.tsx", "Sua conta não está cadastrada na aba Jogadores.");
    tem(
      "src/components/EmpirePlay/Gestao.tsx",
      "Não foi possível identificar sua conta. Entre na sua conta para continuar.",
    );
    tem("src/routes/acesso-rapido.tsx", "Atalhos para os canais oficiais do Empire.");
    tem("src/routes/acesso-rapido.tsx", "Abrir canal ${l.label}`");
  });

  test("modal de ID: placeholder sem Telegram", () => {
    naoTem("src/routes/__root.tsx", "DIGITE SEU ID TELEGRAM");
    tem("src/routes/__root.tsx", 'placeholder="DIGITE SEU ID"');
  });
});
