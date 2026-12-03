// Reações do chat (Supabase). Só dados: a interface vem depois (Beta).
// Sem a tabela (ainda não criada): resumo vazio, sem erro e sem repetir tentativas.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authHeaders } from "@/lib/api";
import { aplicarEvento, resumirReacoes, EMOJIS_REACAO, type LinhaReacao, type ResumoReacoes } from "@/lib/tv/reacoes";

const VAZIO: ResumoReacoes = {};

export function tabelaAusente(err: { code?: string; message?: string; status?: number } | null | undefined): boolean {
  if (!err) return false;
  const c = String(err.code ?? "");
  return (
    err.status === 404 ||
    c === "42P01" ||
    c === "PGRST205" ||
    c === "404" ||
    /tv_chat_reacoes/.test(err.message ?? "") && /(does not exist|schema cache|not find)/i.test(err.message ?? "")
  );
}

export function useReacoesTV(
  mensagemIds: string[],
  eu: string | null,
): { resumo: ResumoReacoes; alternar(mensagemId: string, emoji: string): Promise<void> } {
  const [resumo, setResumo] = useState<ResumoReacoes>(VAZIO);
  const ausente = useRef(false);
  const idsRef = useRef<Set<string>>(new Set());
  const linhasRef = useRef<LinhaReacao[]>([]);
  const chave = useMemo(() => [...new Set(mensagemIds)].sort().join(","), [mensagemIds]);
  idsRef.current = new Set(chave ? chave.split(",") : []);

  // Carga (só ids ainda não buscados) — sem refetch periódico.
  const buscados = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (ausente.current) return;
    const novos = [...idsRef.current].filter((id) => !buscados.current.has(id));
    if (!novos.length) return;
    novos.forEach((id) => buscados.current.add(id));
    let vivo = true;
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data, error } = await (supabase as any)
          .from("tv_chat_reacoes")
          .select("mensagem_id,user_id,emoji")
          .in("mensagem_id", novos);
        if (error) {
          if (tabelaAusente(error)) ausente.current = true;
          return;
        }
        if (!vivo) return;
        linhasRef.current = [...linhasRef.current, ...((data ?? []) as LinhaReacao[])];
        setResumo(resumirReacoes(linhasRef.current, eu));
      } catch {
        /* sem reações */
      }
    })();
    return () => {
      vivo = false;
    };
  }, [chave, eu]);

  // Canal único, sem filtro; descarta mensagens não carregadas.
  useEffect(() => {
    let canal: any = null;
    let vivo = true;
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        if (!vivo || ausente.current) return;
        const lidar = (tipo: "INSERT" | "DELETE") => (p: any) => {
          const l = (tipo === "INSERT" ? p.new : p.old) as Partial<LinhaReacao> | undefined;
          if (!l?.mensagem_id || !l.user_id || !l.emoji) return;
          if (!idsRef.current.has(l.mensagem_id)) return;
          setResumo((r) => aplicarEvento(r, { tipo, linha: l as LinhaReacao }, eu));
        };
        canal = supabase
          .channel("tv-reacoes")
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
  }, [eu]);

  const alternar = useCallback(
    async (mensagemId: string, emoji: string) => {
      if (!eu || ausente.current || !(EMOJIS_REACAO as readonly string[]).includes(emoji)) return;
      const ja = resumo[mensagemId]?.find((r) => r.emoji === emoji)?.minha ?? false;
      const linha = { mensagem_id: mensagemId, user_id: eu, emoji };
      // Otimista; o eco do realtime não conta de novo (aplicarEvento ignora).
      setResumo((r) => aplicarEvento(r, { tipo: ja ? "DELETE" : "INSERT", linha }, eu));
      const desfazer = () => setResumo((r) => aplicarEvento(r, { tipo: ja ? "INSERT" : "DELETE", linha }, eu));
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
            // 23505 = já existia (duplicada): o estado otimista continua certo.
            if (error.code !== "23505") desfazer();
          }
        }
      } catch {
        desfazer();
      }
    },
    [eu, resumo],
  );

  return { resumo, alternar };
}
