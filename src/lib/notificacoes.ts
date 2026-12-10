// Notificações (sino): leituras, ações e regras puras usadas pelo painel da
// versão anterior (`NotificationBell`) e pela tela "Notificações" do Beta
// (`/notificacoes`). Extraído do sino sem mudar nada do que ele faz: mesmas
// URLs, mesmos corpos, mesmo intervalo (quem chama é o sino, a cada 60 s).
import { nomeDaTela } from "@/lib/uso/nomes";

// "reporte_beta" e "denuncia_tv" só chegam ao admin: não têm chave em "O que receber no celular".
// "lembrete_tv" (sininho "Lembrar" da Empire TV, só quem pediu no Beta) também não tem chave: sai pedindo/tirando o lembrete.
export type EventoPref = "comentario_forum" | "curtida_social" | "comentario_social";
export type TipoNotificacao = EventoPref | "repost_social" | "reporte_beta" | "denuncia_tv" | "lembrete_tv";

/** Igual à lista do servidor (`TipoNotificacao` em backend/src/services/webPushService.ts). */
export const TIPOS_NOTIFICACAO: readonly TipoNotificacao[] = [
  "comentario_forum",
  "curtida_social",
  "comentario_social",
  "repost_social",
  "reporte_beta",
  "denuncia_tv",
  "lembrete_tv",
];

export interface NotificacaoItem {
  id: string;
  autorNome: string;
  tipoMedia: string;
  tituloMedia: string;
  topicId: string;
  comentario: string;
  data: string;
  lida: boolean;
  evento?: TipoNotificacao;
}

export interface ListaNotificacoes {
  items: NotificacaoItem[];
  unreadCount: number;
}

export type Prefs = Record<EventoPref, boolean>;

export const DEFAULT_PREFS: Prefs = {
  curtida_social: true,
  comentario_social: true,
  comentario_forum: true,
};

export const PREF_LABELS: { key: EventoPref; titulo: string; descricao: string }[] = [
  {
    key: "curtida_social",
    titulo: "Curtidas nas minhas publicações",
    descricao: "Quando alguém curte um post seu no Empire Social",
  },
  {
    key: "comentario_social",
    titulo: "Comentários nas minhas publicações",
    descricao: "Quando alguém comenta um post seu no Empire Social",
  },
  {
    key: "comentario_forum",
    titulo: "Comentários nos meus lançamentos",
    descricao: "Músicas, álbuns e vídeos dos seus artistas no fórum",
  },
];

const TAB_BY_TIPO: Record<string, string> = {
  musica: "musicas",
  album: "albuns",
  video: "videos",
  "music-video": "videos",
};

// ───────────────────────── Regras puras ─────────────────────────

/** Tipo da notificação; sem evento (ou um tipo que esta versão não conhece) = comentário no Fórum, como no sino. */
export function tipoDaNotificacao(n: Pick<NotificacaoItem, "evento">): TipoNotificacao {
  const e = n.evento;
  return e && TIPOS_NOTIFICACAO.includes(e) ? e : "comentario_forum";
}

/** Para onde a notificação leva (os mesmos destinos do painel do sino). */
export function destinoDaNotificacao(n: NotificacaoItem): { to: string; search?: Record<string, string> } {
  const evento = tipoDaNotificacao(n);
  if (evento === "reporte_beta") return { to: "/beta-admin" };
  if (evento === "denuncia_tv" || evento === "lembrete_tv") return { to: "/tv", search: { sala: "ao-vivo" } };
  if (evento === "curtida_social" || evento === "comentario_social" || evento === "repost_social") return { to: "/social", search: { postId: n.topicId } };
  return { to: "/empire-play/forum", search: { tab: TAB_BY_TIPO[n.tipoMedia] || "musicas", id: n.topicId } };
}

export type IconeNotificacao = "forum" | "heart" | "reply" | "repeat" | "bug" | "flag" | "bell";

/**
 * Como a tela mostra uma notificação: ícone por tipo, título (uma frase),
 * origem ("Fórum", "Social"…) e uma linha de detalhe (a publicação e/ou o
 * comentário; vazia quando não há). Mesmos textos do painel do sino.
 */
export function iconeETextoDaNotificacao(n: NotificacaoItem): {
  icone: IconeNotificacao;
  titulo: string;
  origem: string;
  detalhe: string;
} {
  const evento = tipoDaNotificacao(n);
  const aspas = n.comentario ? `“${n.comentario}”` : "";
  const juntar = (...partes: string[]) => partes.filter(Boolean).join(" · ");
  switch (evento) {
    case "curtida_social":
      return { icone: "heart", titulo: `${n.autorNome} curtiu sua publicação`, origem: "Social", detalhe: juntar(n.tituloMedia, aspas) };
    case "comentario_social":
      return { icone: "reply", titulo: `${n.autorNome} comentou sua publicação`, origem: "Social", detalhe: juntar(n.tituloMedia, aspas) };
    case "repost_social":
      return { icone: "repeat", titulo: `${n.autorNome} repostou sua publicação`, origem: "Social", detalhe: juntar(n.tituloMedia, aspas) };
    case "reporte_beta":
      return {
        icone: "bug",
        titulo: `${n.autorNome} enviou um reporte do Beta`,
        origem: "Beta",
        detalhe: juntar(n.tituloMedia ? nomeDaTela(n.tituloMedia) : "", aspas),
      };
    case "denuncia_tv":
      return {
        icone: "flag",
        titulo: `${n.autorNome} denunciou uma mensagem na Empire TV`,
        origem: "Empire TV",
        detalhe: juntar(n.tituloMedia, aspas),
      };
    case "lembrete_tv":
      return { icone: "bell", titulo: `${n.tituloMedia} ${n.comentario}`.trim(), origem: "Empire TV", detalhe: "" };
    default:
      return { icone: "forum", titulo: `${n.autorNome} comentou em ${n.tituloMedia}`, origem: "Fórum", detalhe: aspas };
  }
}

/** Só a notificação `id` passa a lida (número do sino −1 se estava não lida). Id desconhecido ou já lida: igual. */
export function marcarUmaComoLida(lista: ListaNotificacoes, id: string): ListaNotificacoes {
  const alvo = lista.items.find((n) => n.id === id);
  if (!alvo || alvo.lida) return lista;
  return {
    items: lista.items.map((n) => (n.id === id ? { ...n, lida: true } : n)),
    unreadCount: Math.max(0, lista.unreadCount - 1),
  };
}

/** Desfaz `marcarUmaComoLida` (o servidor não gravou): volta a não lida e o número sobe 1. */
export function desmarcarUma(lista: ListaNotificacoes, id: string): ListaNotificacoes {
  const alvo = lista.items.find((n) => n.id === id);
  if (!alvo || !alvo.lida) return lista;
  return {
    items: lista.items.map((n) => (n.id === id ? { ...n, lida: false } : n)),
    unreadCount: lista.unreadCount + 1,
  };
}

/** "Fórum · há 5 min": a linha pequena embaixo do título. */
export function origemEData(origem: string, data: string): string {
  return [origem, data].filter(Boolean).join(" · ");
}

// ───────────────────────── Push (Web Push) ─────────────────────────

export function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function pushSuportado(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// iPhone/iPad só recebem push com o app instalado na Tela de Início (iOS 16.4+).
export function isIosForaDoApp(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
  return ios && !standalone;
}

export async function getPushSubscriptionAtual(): Promise<PushSubscription | null> {
  if (!pushSuportado()) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

// ───────────────────────── Leituras e ações (HTTP) ─────────────────────────

/**
 * Lê as notificações do jogador (GET /api/notificacoes). `null` = o servidor
 * não respondeu com sucesso (quem chama mantém o que já mostra); erro de rede lança.
 * Dois pedidos ao mesmo tempo para o mesmo jogador viram um só (o sino e a tela
 * "Notificações" do Beta não leem em dobro ao abrir).
 */
const lidasPendentes = new Set<string>();
const emVoo = new Map<string, Promise<ListaNotificacoes | null>>();

export function buscarNotificacoes(tgId: string): Promise<ListaNotificacoes | null> {
  const atual = emVoo.get(tgId);
  if (atual) return atual;
  const p = (async () => {
    const res = await fetch(`/api/notificacoes?tgId=${encodeURIComponent(tgId)}`);
    const json = await res.json().catch(() => null);
    if (!json?.success) return null;
    let lista: ListaNotificacoes = { items: json.data.items || [], unreadCount: json.data.unreadCount || 0 };
    // Marcadas na tela e ainda sem resposta do servidor: a leitura que chegou antes não as desfaz.
    for (const id of lidasPendentes) lista = marcarUmaComoLida(lista, id);
    return lista;
  })().finally(() => {
    emVoo.delete(tgId);
  });
  emVoo.set(tgId, p);
  return p;
}

/** POST /api/notificacoes/marcar-lidas: marca TODAS as do jogador como lidas (o servidor não marca uma só). Lança se a rede falhar. */
export async function marcarNotificacoesLidas(tgId: string): Promise<void> {
  await fetch("/api/notificacoes/marcar-lidas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tgId }),
  });
}

/** POST /api/notificacoes/marcar-lida: marca SÓ a notificação `id` do jogador (Beta, tocar numa notificação). Lança se não gravou. */
export async function marcarNotificacaoLida(tgId: string, id: string): Promise<void> {
  lidasPendentes.add(id);
  try {
    await enviarMarcarLida(tgId, id);
  } finally {
    lidasPendentes.delete(id);
  }
}

async function enviarMarcarLida(tgId: string, id: string): Promise<void> {
  const res = await fetch("/api/notificacoes/marcar-lida", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tgId, id }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || "falha");
}

export interface ConfigNotificacoes {
  prefs: Prefs;
  vapidKey: string;
  pushDisponivel: boolean;
  inscritoNoServidor: boolean;
}

/** GET /api/notificacoes/preferencias. `null` = resposta sem sucesso. */
export async function buscarPreferencias(tgId: string, endpoint?: string): Promise<ConfigNotificacoes | null> {
  const qs = new URLSearchParams({ tgId });
  if (endpoint) qs.set("endpoint", endpoint);
  const res = await fetch(`/api/notificacoes/preferencias?${qs.toString()}`);
  const json = await res.json().catch(() => null);
  if (!json?.success) return null;
  return {
    prefs: { ...DEFAULT_PREFS, ...(json.data.prefs || {}) },
    vapidKey: json.data.vapidPublicKey || "",
    pushDisponivel: !!json.data.pushDisponivel,
    inscritoNoServidor: !!json.data.inscrito,
  };
}

/** POST /api/notificacoes/preferencias com uma chave só; devolve as preferências já salvas. Lança se não salvou. */
export async function salvarPreferencia(tgId: string, key: EventoPref, value: boolean): Promise<Prefs> {
  const res = await fetch("/api/notificacoes/preferencias", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tgId, prefs: { [key]: value } }),
  });
  const json = await res.json().catch(() => null);
  if (!json?.success) throw new Error(json?.error || "falha");
  return { ...DEFAULT_PREFS, ...json.data.prefs };
}

export async function enviarInscricaoPush(tgId: string, sub: PushSubscription): Promise<boolean> {
  const res = await fetch("/api/notificacoes/push/inscrever", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tgId, subscription: sub.toJSON() }),
  });
  const json = await res.json().catch(() => null);
  return !!json?.success;
}

export async function enviarDesinscricaoPush(tgId: string, endpoint: string): Promise<void> {
  await fetch("/api/notificacoes/push/desinscrever", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tgId, endpoint }),
  });
}

// ───────────────────────── Último resultado lido (sino ⇄ tela) ─────────────────────────
// O sino do Beta lê a cada 60 s (como sempre) e guarda aqui o último resultado;
// a tela "Notificações" mostra isso na hora e só confirma com UMA leitura ao abrir.
// Marcar como lidas na tela atualiza o número do sino sem esperar a próxima leitura.

let ultimo: ListaNotificacoes | null = null;
const ouvintes = new Set<() => void>();

export function ultimasNotificacoes(): ListaNotificacoes | null {
  return ultimo;
}

export function publicarNotificacoes(lista: ListaNotificacoes): void {
  ultimo = lista;
  ouvintes.forEach((f) => f());
}

export function assinarNotificacoes(f: () => void): () => void {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}
