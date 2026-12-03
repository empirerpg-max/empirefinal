// Reações do chat (Supabase). Só dados: a interface vem depois (Beta).
// Estado = conjunto de linhas (reduzirLinhas); o resumo é derivado, então `minha`
// também acompanha mudança de `eu`. Sem a tabela: resumo vazio, sem erro, sem retry.
// Leituras (Task 11, correção 1): a carga inicial, as mensagens anteriores (em
// lote) e uma releitura ao voltar do segundo plano / reconectar. Mensagem que
// chega ao vivo não lê: o canal (INSERT/DELETE) entrega as reações dela.
import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { authHeaders } from "@/lib/api";
import {
  EMOJIS_REACAO,
  idsParaLer,
  reduzirLinhas,
  resumirReacoes,
  type LinhaReacao,
  type ResumoReacoes,
} from "@/lib/tv/reacoes";

type Acao = Parameters<typeof reduzirLinhas>[1];

/** Erro do PostgREST/Supabase indicando que a tabela ainda não existe. */
export function tabelaAusente(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const c = String(err.code ?? "");
  return c === "42P01" || c === "PGRST205";
}

let contador = 0;

export function useReacoesTV(
  mensagemIds: string[],
  eu: string | null,
): {
  resumo: ResumoReacoes;
  alternar(mensagemId: string, emoji: string): Promise<void>;
  /** A tabela respondeu (carga ok) e não faltou: dá para reagir (a fileira de emojis aparece). */
  disponivel: boolean;
} {
  const [linhas, despachar] = useReducer(
    (s: Map<string, LinhaReacao>, a: Acao) => reduzirLinhas(s, a),
    undefined,
    () => new Map<string, LinhaReacao>(),
  );
  const resumo = useMemo(() => resumirReacoes([...linhas.values()], eu), [linhas, eu]);
  const linhasRef = useRef(linhas);
  linhasRef.current = linhas;

  const ausente = useRef(false);
  const tabelaOk = useRef(false);
  const idsRef = useRef<Set<string>>(new Set());
  const buscados = useRef<Set<string>>(new Set());
  const pendentes = useRef<Set<string>>(new Set());
  const topico = useRef(`tv-reacoes-${++contador}-${Math.random().toString(36).slice(2, 8)}`);
  const chave = useMemo(() => [...new Set(mensagemIds)].sort().join(","), [mensagemIds]);
  idsRef.current = new Set(chave ? chave.split(",") : []);
  const [, forcar] = useReducer((n: number) => n + 1, 0);

  // Ordem da lista (mais antiga primeiro): decide o que é "ao vivo" e o que é "anterior".
  const ordemRef = useRef<string[]>([]);
  ordemRef.current = mensagemIds;
  // Canal de reações assinado agora (SUBSCRIBED) e janela após voltar/reconectar em que tudo lê.
  const assinado = useRef(false);
  const lerTudoAte = useRef(0);

  /**
   * Uma leitura em lote. `carga` junta (merge; ids ainda não lidos: nunca
   * apaga um toque otimista em andamento); `recarga` troca as linhas dessas
   * mensagens pelo que veio (volta do segundo plano / reconexão: tira o que foi
   * apagado enquanto o canal estava fora).
   */
  const ler = useCallback(async (ids: string[], modo: "carga" | "recarga") => {
    ids.forEach((id) => buscados.current.add(id));
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await (supabase as any)
        .from("tv_chat_reacoes")
        .select("mensagem_id,user_id,emoji")
        .in("mensagem_id", ids);
      if (error) {
        if (tabelaAusente(error)) ausente.current = true;
        else ids.forEach((id) => buscados.current.delete(id));
        return;
      }
      const lidas = (data ?? []) as LinhaReacao[];
      despachar(modo === "carga" ? { tipo: "carga", linhas: lidas } : { tipo: "recarga", ids, linhas: lidas });
      if (!tabelaOk.current) {
        tabelaOk.current = true;
        forcar(); // libera a assinatura do realtime
      }
    } catch {
      ids.forEach((id) => buscados.current.delete(id));
    }
  }, []);

  // Ids novos na lista. Com o canal assinado, mensagem que chegou ao vivo não
  // lê (não tem reação ainda; as próximas vêm pelo canal); só as anteriores
  // carregadas leem, numa leitura. Com a página escondida, nada lê (a volta
  // relê tudo de uma vez). Ids que saíram da lista são esquecidos (e as linhas
  // deles saem): se voltarem, leem de novo.
  useEffect(() => {
    if (ausente.current) return;
    const saiu = [...buscados.current].filter((id) => !idsRef.current.has(id));
    if (saiu.length) {
      saiu.forEach((id) => buscados.current.delete(id));
      despachar({ tipo: "recarga", ids: saiu, linhas: [] });
    }
    if (typeof document !== "undefined" && document.hidden) return;
    const aoVivo = assinado.current && Date.now() >= lerTudoAte.current;
    const ids = [...new Set(ordemRef.current)];
    const { ler: aLer, pular } = idsParaLer(ids, buscados.current, aoVivo);
    pular.forEach((id) => buscados.current.add(id));
    if (aLer.length) void ler(aLer, "carga");
  }, [chave, ler]);

  // Uma leitura em lote de tudo o que está na tela ao voltar do segundo plano
  // ou ao reconectar o canal; por 5 s depois disso, ids novos também leem (o
  // chat recarrega o histórico logo depois de voltar).
  const ressincronizar = useCallback(() => {
    if (ausente.current || !tabelaOk.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    lerTudoAte.current = Date.now() + 5000;
    const emToque = new Set([...pendentes.current].map((k) => k.split("|")[0]));
    const ids = [...idsRef.current].filter((id) => !emToque.has(id));
    if (ids.length) void ler(ids, "recarga");
  }, [ler]);
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === "visible") ressincronizar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [ressincronizar]);

  const ressincronizarRef = useRef(ressincronizar);
  ressincronizarRef.current = ressincronizar;
  // Realtime só depois que a primeira carga confirmou a tabela; tópico único por instância.
  const assinar = tabelaOk.current && !ausente.current;
  useEffect(() => {
    if (!assinar) return;
    let canal: any = null;
    let vivo = true;
    let jaAssinou = false;
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        if (!vivo) return;
        const lidar = (tipo: "INSERT" | "DELETE") => (p: any) => {
          const l = (tipo === "INSERT" ? p.new : p.old) as Partial<LinhaReacao> | undefined;
          if (!l?.mensagem_id || !l.user_id || !l.emoji) return;
          if (!idsRef.current.has(l.mensagem_id)) return;
          despachar({ tipo, linha: l as LinhaReacao });
        };
        canal = supabase
          .channel(topico.current)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "tv_chat_reacoes" }, lidar("INSERT"))
          .on("postgres_changes", { event: "DELETE", schema: "public", table: "tv_chat_reacoes" }, lidar("DELETE"))
          .subscribe((status: string) => {
            if (status === "SUBSCRIBED") {
              // Reconectou (não a 1ª vez): o que mudou enquanto o canal estava fora vem numa leitura.
              if (jaAssinou) ressincronizarRef.current();
              jaAssinou = true;
              assinado.current = true;
            } else {
              assinado.current = false;
            }
          });
      } catch {
        /* sem tempo real */
      }
    })();
    return () => {
      vivo = false;
      assinado.current = false;
      if (canal) void import("@/integrations/supabase/client").then(({ supabase }) => supabase.removeChannel(canal));
    };
  }, [assinar]);

  const alternar = useCallback(
    async (mensagemId: string, emoji: string) => {
      if (!eu || ausente.current || !(EMOJIS_REACAO as readonly string[]).includes(emoji)) return;
      const k = `${mensagemId}|${emoji}`;
      if (pendentes.current.has(k)) return; // toque durante pedido em andamento
      pendentes.current.add(k);
      const linha: LinhaReacao = { mensagem_id: mensagemId, user_id: eu, emoji };
      const ja = linhasRef.current.has(`${mensagemId}|${eu}|${emoji}`);
      despachar({ tipo: ja ? "DELETE" : "INSERT", linha });
      const desfazer = () => despachar({ tipo: ja ? "INSERT" : "DELETE", linha });
      try {
        if (ja) {
          const res = await fetch("/api/tv/reacoes/tirar", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ mensagem_id: mensagemId, emoji }),
          });
          if (!res.ok) desfazer();
        } else {
          const { supabase } = await import("@/integrations/supabase/client");
          const { error } = await (supabase as any).from("tv_chat_reacoes").insert(linha);
          if (error) {
            if (tabelaAusente(error)) ausente.current = true;
            // 23505 = já existia: o estado otimista continua certo.
            if (error.code !== "23505") desfazer();
          }
        }
      } catch {
        desfazer();
      } finally {
        pendentes.current.delete(k);
      }
    },
    [eu],
  );

  return { resumo, alternar, disponivel: tabelaOk.current && !ausente.current };
}
