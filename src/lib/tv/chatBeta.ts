// Chat compacto da sala da TV no Beta (fase 1d, Task 10) — regras puras.
// Sem React e sem DOM: quem desenha é src/components/EmpireTV/beta/ChatBeta.tsx.
import {
  ENQ_PREFIX_CHAT,
  ENQRES_PREFIX_CHAT,
  RC_ARRIVAL_PREFIX,
  USUARIO_SISTEMA,
  ehMidiaChat,
} from "./chatTexto";

/** Uma mensagem do chat já lida do Supabase (`tv_chat_messages`). */
export interface MensagemChat {
  id: string;
  user: string;
  user_id: string | null;
  userPhoto?: string;
  text: string;
  ts: number;
  /** Cor do nome de hoje (`colorFor`): no Beta, só a inicial do avatar sem foto. */
  color: string;
  reply_to?: { id: string; user: string; text: string };
  /** Mostrada antes de o servidor confirmar (meia opacidade). */
  pending?: boolean;
}

/**
 * Papel no chat da Empire TV. Decisão do dono (Task 12): todos comentam como
 * usuário/jogador, nunca como artista — só fã (cor normal do texto), equipe
 * (âmbar com selo) e sistema (bot `empire-tv`, pílula).
 */
export type PapelChat = "fa" | "equipe" | "sistema";

/** Papel de quem escreveu: bot `empire-tv` = sistema; admin = equipe; o resto, fã (jogador). */
export function papelDaMensagem(
  m: { user_id: string | null },
  ctx: { admins: Set<string> },
): PapelChat {
  const id = m.user_id;
  if (!id) return "fa";
  if (id === USUARIO_SISTEMA) return "sistema";
  if (ctx.admins.has(id)) return "equipe";
  return "fa";
}

/**
 * Item da lista do chat. Todo item leva `chave`, estável entre renders (vem
 * do id da mensagem), para a linha memoizada não remontar quando chega outra.
 */
export type ItemChat =
  | { tipo: "separador"; rotulo: string; chave: string }
  | { tipo: "redcarpet"; nome: string; id: string; programa: string; chave: string }
  | { tipo: "enquete"; enqueteId: string; fechou: boolean; chave: string }
  | {
      tipo: "msg";
      msg: MensagemChat;
      citacao: { id: string; nome: string; texto: string } | null;
      chave: string;
    };

/** Intervalo a partir do qual entra um separador de horário. */
export const INTERVALO_SEPARADOR_MS = 15 * 60_000;

const dois = (n: number) => String(n).padStart(2, "0");
const diaDe = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Hoje · 20:00", "Ontem · 23:58" ou "28/11 · 09:05" (hora do aparelho). */
export function rotuloSeparador(ts: number, agora: Date): string {
  const d = new Date(ts);
  const hora = `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const dias = Math.round((diaDe(agora) - diaDe(d)) / 86_400_000);
  const dia =
    dias === 0 ? "Hoje" : dias === 1 ? "Ontem" : `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
  return `${dia} · ${hora}`;
}

function mesmoDia(a: number, b: number): boolean {
  return diaDe(new Date(a)) === diaDe(new Date(b));
}

/**
 * Monta a lista: separador no início e sempre que a diferença para a mensagem
 * anterior for ≥ 15 min ou o dia mudar; chegada ao Red Carpet vira pílula;
 * aviso de enquete (só do bot `empire-tv`) vira linha de aviso; o resto é
 * mensagem, com a citação montada de `reply_to`.
 */
export function montarItensChat(msgs: MensagemChat[], agora: Date): ItemChat[] {
  const itens: ItemChat[] = [];
  let anterior: number | null = null;
  for (const m of msgs) {
    const ehEnquete = m.text.startsWith(ENQ_PREFIX_CHAT) || m.text.startsWith(ENQRES_PREFIX_CHAT);
    // Aviso de enquete escrito por outra pessoa some (como na versão anterior).
    if (ehEnquete && m.user_id !== USUARIO_SISTEMA) continue;
    if (
      anterior === null ||
      m.ts - anterior >= INTERVALO_SEPARADOR_MS ||
      !mesmoDia(anterior, m.ts)
    ) {
      itens.push({ tipo: "separador", rotulo: rotuloSeparador(m.ts, agora), chave: `sep-${m.id}` });
    }
    anterior = m.ts;
    if (m.text.startsWith(RC_ARRIVAL_PREFIX)) {
      const partes = m.text.slice(RC_ARRIVAL_PREFIX.length).split("::");
      itens.push({
        tipo: "redcarpet",
        id: partes[0] || "",
        nome: partes[1] || m.user,
        programa: partes[2] || "",
        chave: m.id,
      });
      continue;
    }
    if (ehEnquete) {
      const fechou = m.text.startsWith(ENQRES_PREFIX_CHAT);
      const enqueteId = m.text
        .slice(fechou ? ENQRES_PREFIX_CHAT.length : ENQ_PREFIX_CHAT.length)
        .trim();
      itens.push({ tipo: "enquete", enqueteId, fechou, chave: m.id });
      continue;
    }
    const r = m.reply_to;
    itens.push({
      tipo: "msg",
      msg: m,
      citacao: r
        ? { id: r.id, nome: r.user, texto: ehMidiaChat(r.text) ? "GIF/figurinha" : r.text }
        : null,
      chave: m.id,
    });
  }
  return itens;
}

/** "↓ N novas": quantas chegaram desde que a pessoa saiu do fim (0 se está no fim). */
export function contarNovas(totalAntes: number, totalAgora: number, noFim: boolean): number {
  if (noFim) return 0;
  return Math.max(0, totalAgora - totalAntes);
}

/**
 * Aa › Negrito / Itálico: envolve a seleção do campo com `marca` (o chat de
 * hoje usa `*negrito*` e `_itálico_`, que `renderFormattedText` desenha) e
 * devolve o texto e a seleção novos.
 * - Seleção vazia: insere o par com o cursor no meio (`**` vira `****`).
 * - Seleção já marcada (marcas por fora ou dentro dela): desmarca.
 * - Cursor no meio de um par vazio: desfaz o par.
 */
export function envolverSelecao(
  texto: string,
  ini: number,
  fim: number,
  marca: string,
): { texto: string; ini: number; fim: number } {
  const lim = (n: number) => Math.max(0, Math.min(texto.length, n));
  let a = lim(Math.min(ini, fim));
  let b = lim(Math.max(ini, fim));
  const k = marca.length;
  const antes = texto.slice(0, a);
  const depois = texto.slice(b);
  const meio = texto.slice(a, b);
  // Marcas por fora da seleção (ou par vazio em volta do cursor): tira.
  if (k > 0 && antes.endsWith(marca) && depois.startsWith(marca)) {
    return { texto: antes.slice(0, -k) + meio + depois.slice(k), ini: a - k, fim: b - k };
  }
  // Marcas dentro da seleção: tira.
  if (k > 0 && meio.length >= 2 * k + 1 && meio.startsWith(marca) && meio.endsWith(marca)) {
    const dentro = meio.slice(k, -k);
    return { texto: antes + dentro + depois, ini: a, fim: a + dentro.length };
  }
  a += k;
  b += k;
  return { texto: antes + marca + meio + marca + depois, ini: a, fim: b };
}

type ReacaoResumo = { emoji: string; total: number; minha: boolean };

/**
 * Reaproveita o array de reações de cada mensagem que não mudou, para a linha
 * memoizada não rodar de novo a cada reação/mensagem (o resumo do
 * `useReacoesTV` é refeito inteiro a cada mudança). Nada mudou = mesmo objeto.
 */
export function estabilizarReacoes<R extends ReacaoResumo>(
  anterior: Record<string, R[]>,
  novo: Record<string, R[]>,
): Record<string, R[]> {
  const igual = (x: R[], y: R[]) =>
    x.length === y.length &&
    x.every((r, i) => r.emoji === y[i].emoji && r.total === y[i].total && r.minha === y[i].minha);
  const out: Record<string, R[]> = {};
  let mudou = Object.keys(anterior).length !== Object.keys(novo).length;
  for (const [id, lista] of Object.entries(novo)) {
    const ant = anterior[id];
    if (ant && igual(ant, lista)) out[id] = ant;
    else {
      out[id] = lista;
      mudou = true;
    }
  }
  return mudou ? out : anterior;
}

/** Forma da sala do Beta (spec 6.19 itens 9–11 e 6.10). */
export type LayoutSala = "retrato" | "deitado" | "coluna";

/** Largura a partir da qual a sala PODE virar vídeo + coluna (a mesma da versão anterior), desde que a janela seja mais larga que alta. */
export const LARGURA_COLUNA_SALA = 760;
/** Largura a partir da qual a sala é vídeo + coluna mesmo em pé (tablet grande, 1024×1366). */
export const LARGURA_COLUNA_SEMPRE_SALA = 1024;
/**
 * Altura mínima (sem o teclado) da forma coluna: abaixo dela a tela larga é
 * um celular deitado (844×390, 932×430), em que vídeo em tela inteira com o
 * chat por cima cabe melhor que vídeo + faixa + coluna.
 */
export const ALTURA_MIN_COLUNA_SALA = 500;

/**
 * Decide a forma da sala, a única fonte da verdade (Task 12):
 * - `largura`/`altura`: tamanho da janela agora (`innerWidth`/`innerHeight`);
 * - `tecladoPx`: quanto o teclado aberto tirou dessa altura (no Android a
 *   janela encolhe; no iPhone não, e aí é 0). A altura usada é
 *   `altura + tecladoPx`, então abrir o teclado nunca troca a forma.
 *
 * Regra:
 * 1. **coluna** com altura ≥ 500 px e (largura ≥ 1024 px, ou largura ≥ 760 px
 *    e mais larga que alta): tablet deitado e computador; vídeo à esquerda,
 *    coluna com abas à direita. Tablet em pé (768×1024, 820×1180) NÃO entra:
 *    fica "retrato", a sala igual à do celular (decisão do dono, 04/12);
 * 2. **deitado** com a janela mais larga que alta (celular deitado, ou janela
 *    larga e muito baixa): vídeo em tela inteira e chat semitransparente à direita;
 * 3. **retrato** no resto (celular em pé; também antes de medir).
 */
export function layoutSala({
  largura,
  altura,
  tecladoPx,
}: {
  largura: number;
  altura: number;
  tecladoPx: number;
}): LayoutSala {
  const l = Number.isFinite(largura) ? largura : 0;
  const a = (Number.isFinite(altura) ? altura : 0) + (Number.isFinite(tecladoPx) ? Math.max(0, tecladoPx) : 0);
  if (l <= 0 || a <= 0) return "retrato";
  if (a >= ALTURA_MIN_COLUNA_SALA && (l >= LARGURA_COLUNA_SEMPRE_SALA || (l >= LARGURA_COLUNA_SALA && l > a))) return "coluna";
  if (l > a) return "deitado";
  return "retrato";
}

/** Quanto a área visível tem de ser menor que a janela cheia para contar como teclado na tela (barras do navegador e teclado físico ficam abaixo disso). */
export const FOLGA_TECLADO_SALA = 100;

/**
 * Teclado do celular aberto sobre o chat da sala em pé (bug do iPhone, 05/12).
 * No retrato com o teclado, a sala vira "vídeo + chat + caixa colada no
 * teclado" (cabeçalho, faixa, barra só-admin e fileira somem): sem isso, as
 * peças de altura fixa passam da área visível (464 px num 390×844 com a barra
 * ^ v OK) e o chat e a caixa de mensagem ficam embaixo do teclado.
 * - `campoChatComFoco`: um campo de texto do chat (caixa de mensagem, busca de
 *   GIF) tem o foco — o teclado é dele;
 * - `alturaCheia`: altura da janela sem teclado (no iPhone a janela não
 *   encolhe: `innerHeight`; no Android, a de antes de encolher);
 * - `alturaVisivel`: `visualViewport.height` (o que sobra acima do teclado).
 * Deitado e coluna nunca mudam (sempre `false`).
 */
export function tecladoAbertoSala({
  layout,
  campoChatComFoco,
  alturaCheia,
  alturaVisivel,
}: {
  layout: LayoutSala;
  campoChatComFoco: boolean;
  alturaCheia: number;
  alturaVisivel: number;
}): boolean {
  if (layout !== "retrato" || !campoChatComFoco) return false;
  if (!Number.isFinite(alturaCheia) || !Number.isFinite(alturaVisivel) || alturaCheia <= 0 || alturaVisivel <= 0) return false;
  return alturaCheia - alturaVisivel > FOLGA_TECLADO_SALA;
}
