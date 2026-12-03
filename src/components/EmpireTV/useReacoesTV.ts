// Reações do chat (Supabase). Só dados: a interface vem depois (Beta).
// Estado = conjunto de linhas (reduzirLinhas); o resumo é derivado, então `minha`
// também acompanha mudança de `eu`. Sem a tabela: resumo vazio, sem erro, sem retry.
import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { authHeaders } from "@/lib/api";
import {
  EMOJIS_REACAO,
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

  // Carga dos ids novos: junta (merge) as linhas, nunca substitui; resultado nunca é descartado.
  useEffect(() => {
    if (ausente.current) return;
    const novos = [...idsRef.current].filter((id) => !buscados.current.has(id));
    if (!novos.length) return;
    novos.forEach((id) => buscados.current.add(id));
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data, error } = await (supabase as any)
          .from("tv_chat_reacoes")
          .select("mensagem_id,user_id,emoji")
          .in("mensagem_id", novos);
        if (error) {
          if (tabelaAusente(error)) ausente.current = true;
          else novos.forEach((id) => buscados.current.delete(id));
          return;
        }
        despachar({ tipo: "carga", linhas: (data ?? []) as LinhaReacao[] });
        if (!tabelaOk.current) {
          tabelaOk.current = true;
          forcar(); // libera a assinatura do realtime
        }
      } catch {
        novos.forEach((id) => buscados.current.delete(id));
      }
    })();
  }, [chave]);

  // Realtime só depois que a primeira carga confirmou a tabela; tópico único por instância.
  const assinar = tabelaOk.current && !ausente.current;
  useEffect(() => {
    if (!assinar) return;
    let canal: any = null;
    let vivo = true;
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
          .subscribe();
      } catch {
        /* sem tempo real */
      }
    })();
    return () => {
      vivo = false;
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
