// "Está ao vivo?" de um canal da Kick (API pública não oficial do site).
// Usado pela grade da TV (GET /api/tv/programas?kick=1), que junta a grade e
// o status num pedido só — antes eram dois pedidos a cada checagem por
// pessoa. A mesma lógica de src/lib/kick.functions.ts.

export type KickStatus = {
  live: boolean;
  channel: string;
  viewers?: number;
  title?: string;
  startedAt?: string;
  playbackUrl?: string;
  /** O endereço veio do KV porque a Kick não respondeu (não prova que está ao vivo). */
  playbackUrlDeCache?: boolean;
};

/** KV mínimo (mesmo formato de `FlagsKvLike` em services/tvGrade.ts). */
interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

/**
 * O `playback_url` é fixo por canal, então vale guardar: a API da Kick é
 * bloqueada por anti-bot (HTTP 403) com frequência, e sem endereço o app
 * cai no iframe da Kick, onde não dá para ativar o som (outro domínio).
 */
const chaveCache = (channel: string) => `tv_kick_playback:${channel.toLowerCase()}`;

/**
 * Grava SÓ quando o endereço mudou. `/api/tv/programas?kick=1` é chamado a cada
 * 12 s por aba aberta fora da sala, e o plano gratuito dá 1.000 gravações de KV
 * por DIA no namespace inteiro -- gravar a cada pedido estoura o teto em horas e
 * derruba junto tudo que grava no mesmo FLAGS, inclusive os eventos reais da TV
 * (que são a base da conta de participação). Leitura é o teto folgado
 * (100 mil/dia), então ler antes de gravar sai de graça.
 */
async function guardarPlayback(kv: KvLike | undefined, channel: string, url: string | undefined) {
  if (!kv || !url) return;
  try {
    if ((await kv.get(chaveCache(channel))) === url) return;
    await kv.put(chaveCache(channel), url);
  } catch {
    /* KV fora do ar nunca derruba a checagem */
  }
}

async function playbackGuardado(kv: KvLike | undefined, channel: string): Promise<string | undefined> {
  if (!kv) return undefined;
  try {
    return (await kv.get(chaveCache(channel))) || undefined;
  } catch {
    return undefined;
  }
}

/** Resposta de quem não conseguiu falar com a Kick: usa o endereço guardado, se houver. */
async function semResposta(kv: KvLike | undefined, channel: string): Promise<KickStatus> {
  const playbackUrl = await playbackGuardado(kv, channel);
  return playbackUrl ? { live: false, channel, playbackUrl, playbackUrlDeCache: true } : { live: false, channel };
}

export function kickChannelFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "");
    if (host !== "kick.com") return null;
    const seg = parsed.pathname.split("/").filter(Boolean);
    return seg.length === 1 ? seg[0].toLowerCase() : null;
  } catch {
    return null;
  }
}

export async function statusKick(channel: string, kv?: KvLike): Promise<KickStatus> {
  try {
    const res = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(channel)}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (!res.ok) return semResposta(kv, channel);
    const j = (await res.json()) as any;
    await guardarPlayback(kv, channel, j?.playback_url);
    const ls = j?.livestream;
    if (!ls) {
      const playbackUrl = j?.playback_url || (await playbackGuardado(kv, channel));
      return playbackUrl ? { live: false, channel, playbackUrl } : { live: false, channel };
    }
    return {
      live: true,
      channel,
      viewers: Number(ls.viewer_count || 0),
      title: String(ls.session_title || ""),
      startedAt: ls.created_at ? String(ls.created_at) : undefined,
      playbackUrl: j?.playback_url || (await playbackGuardado(kv, channel)),
    };
  } catch {
    return semResposta(kv, channel);
  }
}
