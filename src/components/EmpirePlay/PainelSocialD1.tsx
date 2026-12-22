import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Power, PowerOff, Download, Users2, Share2 } from "lucide-react";
import { authHeaders } from "@/lib/api";
import {
  detalheMigracao,
  motivoBloqueio,
  passoAtual,
  resumoStatus,
  type DadosMigracaoSocial,
  type PassoSocialD1,
  type StatusSocialD1,
} from "@/lib/social/painelD1";

// Painel só de admin da virada do Empire Social para o D1 (fase 4).
// A ordem é obrigatória — carregar → contadores → ligar — e o servidor recusa
// quem pula um passo; aqui o motivo aparece ANTES do clique (src/lib/social/painelD1.ts).
// Desligar é instantâneo e volta a leitura para a planilha; a planilha nunca é apagada.
export function PainelSocialD1() {
  const [status, setStatus] = useState<StatusSocialD1 | null>(null);
  const [ocupado, setOcupado] = useState<PassoSocialD1 | "status" | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  // O que a conferência da carga achou (linhas repetidas, o que não bate): a mensagem
  // do servidor manda olhar isto, então tem de aparecer na tela, não só na resposta.
  const [detalhe, setDetalhe] = useState<string[]>([]);

  async function chamar(acao: string): Promise<{ success: boolean; mensagem?: string; error?: string; data?: unknown }> {
    const res = await fetch(`/api/admin/social-d1/${acao}`, {
      method: acao === "status" ? "GET" : "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: acao === "status" ? undefined : "{}",
    });
    const json = await res.json().catch(() => null);
    if (!json) throw new Error(`Erro HTTP ${res.status}`);
    return json;
  }

  async function atualizar() {
    setOcupado("status");
    try {
      const r = await chamar("status");
      if (!r.success) throw new Error(r.error || "Não foi possível ler o status.");
      setStatus(r.data as StatusSocialD1);
    } catch (e) {
      setMensagem((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  async function passo(acao: PassoSocialD1) {
    setOcupado(acao);
    setMensagem(null);
    setDetalhe([]);
    try {
      const r = await chamar(acao);
      // O servidor já devolve a frase pronta, com o número de linhas ou o motivo da recusa.
      setMensagem(r.mensagem || r.error || (r.success ? "Feito." : "Recusado, sem motivo informado."));
      setDetalhe(detalheMigracao(r.data as DadosMigracaoSocial | undefined));
    } catch (e) {
      setMensagem((e as Error).message);
    } finally {
      setOcupado(null);
      atualizar();
    }
  }

  useEffect(() => {
    atualizar();
  }, []);

  const proximo = status ? passoAtual(status) : null;

  function Botao({
    acao,
    rotulo,
    Icone,
    cor,
  }: {
    acao: PassoSocialD1;
    rotulo: string;
    Icone: typeof Power;
    cor: string;
  }) {
    const bloqueio = status ? motivoBloqueio(status, acao) : "Carregando o status…";
    const destaque = proximo === acao && !bloqueio;
    return (
      <div className="min-w-0">
        <button
          type="button"
          disabled={!!ocupado || !!bloqueio}
          onClick={() => passo(acao)}
          title={bloqueio || undefined}
          className={`w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40 min-w-0 ${cor} ${
            destaque ? "ring-1 ring-linha-8" : ""
          }`}
        >
          {ocupado === acao ? (
            <Loader2 className="size-3 animate-spin shrink-0" />
          ) : (
            <Icone className="size-3 shrink-0" />
          )}
          <span className="truncate">{rotulo}</span>
        </button>
        {bloqueio && <p className="mt-1 text-[10px] text-texto-secundario-2 leading-tight">{bloqueio}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-linha bg-veu-25 p-4 mb-6 space-y-3">
      <div className="flex items-center gap-2 min-w-0">
        <Share2 className="size-4 text-texto-violeta-400 shrink-0" />
        <h3 className="text-sm font-black text-texto-principal truncate">Empire Social no D1 (admin)</h3>
        <button
          type="button"
          onClick={atualizar}
          disabled={ocupado === "status"}
          className="ml-auto shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-superficie-1 hover:bg-superficie-2 text-[11px] text-texto-secundario-3 disabled:opacity-50 min-w-0"
        >
          {ocupado === "status" ? (
            <Loader2 className="size-3 animate-spin shrink-0" />
          ) : (
            <RefreshCw className="size-3 shrink-0" />
          )}
          <span className="truncate">Atualizar</span>
        </button>
      </div>

      <p className="text-[11px] text-texto-secundario-3 bg-superficie-1 rounded-lg px-3 py-2">
        {status ? resumoStatus(status) : "Lendo o status…"}
      </p>

      <p className="text-[11px] text-texto-secundario-4">
        Os três passos são em ordem: carregar copia as abas SOCIAL_* para o D1 e confere a contagem; os contadores
        montam os seguidores &quot;desde sempre&quot;; ligar vira a leitura do Social para o D1. Nada é apagado da
        planilha — ela continua como cópia. Desligar volta para a planilha na hora.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Botao acao="migrar" rotulo="1. Carregar no D1" Icone={Download} cor="bg-fundo-ceu-500-15 hover:bg-fundo-ceu-500-25 text-texto-ceu-300" />
        <Botao acao="contadores" rotulo="2. Montar contadores" Icone={Users2} cor="bg-fundo-ambar-500-15 hover:bg-fundo-ambar-500-25 text-texto-ambar-200" />
        <Botao acao="ligar" rotulo="3. Ligar leitura no D1" Icone={Power} cor="bg-fundo-esmeralda-500-15 hover:bg-fundo-esmeralda-500-25 text-texto-esmeralda-300" />
      </div>

      <Botao acao="desligar" rotulo="Desligar (volta para a planilha)" Icone={PowerOff} cor="bg-fundo-vermelho-500-15 hover:bg-fundo-vermelho-500-25 text-texto-vermelho-300" />

      {mensagem && (
        <div className="text-[11px] text-texto-neutro-200 bg-superficie-1 rounded-lg px-3 py-2 space-y-1">
          <p>{mensagem}</p>
          {detalhe.map((linha) => (
            <p key={linha} className="text-texto-ambar-200-90">
              {linha}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
