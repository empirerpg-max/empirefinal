import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Archive, ChevronRight, Loader2, Star, Ticket, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { haptic, useTelegramUser } from "@/lib/telegram";
import { PREMIACOES_ABERTAS, SEUS_PREMIOS } from "@/lib/beta/inicio";
import { TituloSecao } from "./ParaVoceBeta";

type Status = "agendado" | "aberto" | "encerrado";
interface Resumo {
  nome: string;
  prazo: string;
}

// Cor de cada linha de "Abertas agora" (protótipo: ouro, rosa-escuro, rosa).
const DESENHO: Record<string, { Icone: LucideIcon; cor: string }> = {
  "/premiacoes/indicar": { Icone: Trophy, cor: "#f59e0b" },
  "/premiacoes/votacao": { Icone: Star, cor: "#e11d48" },
  "/festivais/inscricao": { Icone: Ticket, cor: "#ec4899" },
};

function prazoDe(status: Status, rotuloAberto: string, encerramento: string): string {
  if (status === "agendado") return "Em breve";
  if (status === "encerrado") return "Encerrado";
  return encerramento ? `${rotuloAberto} ${encerramento}` : "Aberto agora";
}

/** Acha a premiação aberta (ou a primeira da lista) e devolve nome + prazo. */
function escolher<T extends { premiacao: string; encerramento: string; status: Status }>(
  lista: T[],
  rotuloAberto: string,
): { item: T; prazo: string } | null {
  const item = lista.find((a) => a.status === "aberto") ?? lista[0];
  return item ? { item, prazo: prazoDe(item.status, rotuloAberto, item.encerramento) } : null;
}

/** Nome do evento e prazo de cada linha, das mesmas listas que as telas de destino usam. */
function useResumos() {
  const { user } = useTelegramUser();
  const telegramId = user?.id ? String(user.id) : (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || "";
  const [r, setR] = useState<Record<string, Resumo>>({});
  useEffect(() => {
    let vivo = true;
    const por = (to: string, v: Resumo) => vivo && setR((a) => ({ ...a, [to]: v }));
    api
      .listarPremiacoesIndicar()
      .then(async (l) => {
        const e = escolher(l, "Indicações até");
        if (!e) return;
        let extra = "";
        if (e.item.status === "aberto" && telegramId) {
          const minhas = await api.listarMinhasIndicacoes(e.item.id, telegramId).catch(() => []);
          if (minhas && minhas.length > 0) extra = ` · ${minhas.length} ${minhas.length === 1 ? "indicação sua" : "indicações suas"}`;
        }
        por("/premiacoes/indicar", { nome: `Indicar ao ${e.item.premiacao}`, prazo: e.prazo + extra });
      })
      .catch(() => {});
    api
      .listarPremiacoesVotacao()
      .then((l) => {
        const e = escolher(l, "Termina em");
        if (e) por("/premiacoes/votacao", { nome: `Votação do ${e.item.premiacao}`, prazo: e.prazo });
      })
      .catch(() => {});
    if (telegramId) {
      api
        .getFestivalInscricao(telegramId)
        .then((d) => {
          if (d) por("/festivais/inscricao", { nome: "Inscrição em festival", prazo: prazoDe(d.status, "Inscrições abertas até", d.deadlineLabel) });
        })
        .catch(() => {});
    }
    return () => {
      vivo = false;
    };
  }, [telegramId]);
  return r;
}

function LinhaAberta({ to, rotulo, resumo }: { to: string; rotulo: string; resumo?: Resumo }) {
  const { Icone, cor } = DESENHO[to] ?? DESENHO["/premiacoes/indicar"];
  return (
    <Link
      to={to}
      onClick={() => haptic.selection()}
      className="p-row min-w-0 py-[11.5px] active:opacity-70"
    >
      <span
        aria-hidden
        className="grid size-[34px] shrink-0 place-items-center rounded-full"
        style={{ background: `${cor}22`, color: cor }}
      >
        <Icone className="size-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[14px] font-bold">{resumo?.nome ?? rotulo}</b>
        <small className="block truncate text-[11.7px] text-[var(--p-muted)]">{resumo?.prazo ?? "Abrir"}</small>
      </span>
      <ChevronRight aria-hidden className="size-[18px] shrink-0 text-[var(--p-muted)]" />
    </Link>
  );
}

/**
 * Início › Premiações no visual do protótipo (fase V): Abertas agora · Awards
 * (a vitrine de hoje, 4 de início e "Ver todos" mostra o resto) · Seus prêmios.
 * Todas as ações de hoje continuam: indicar, votar, inscrever, abrir cada award
 * e registrar prêmios já ganhos.
 */
export function PremiacoesBeta({ awards }: { awards: { nome: string; foto: string }[] | null }) {
  const resumos = useResumos();
  const [todos, setTodos] = useState(false);
  const visiveis = awards && !todos ? awards.slice(0, 4) : awards;
  return (
    <div className="pb-24">
      <div className="-mt-3.5">
        <TituloSecao titulo="Abertas agora" />
      </div>
      <div className="p-group mx-4 mt-3.5">
        {PREMIACOES_ABERTAS.map((a) => (
          <LinhaAberta key={a.to} to={a.to} rotulo={a.rotulo} resumo={resumos[a.to]} />
        ))}
      </div>

      <div className="mx-4 mt-[22px] mb-2.5 flex min-w-0 items-baseline justify-between gap-2.5">
        <h2 className="p-h2 m-0 min-w-0">Awards</h2>
        {awards !== null && awards.length > 4 && (
          <button
            type="button"
            aria-expanded={todos}
            onClick={() => {
              haptic.selection();
              setTodos((v) => !v);
            }}
            className="p-link -my-3 -mr-3 shrink-0 rounded-[10px] py-3 pr-1 pl-2"
          >
            {todos ? "Ver menos" : "Ver todos"}
          </button>
        )}
      </div>
      <p className="mt-px mb-2.5 px-4 text-[12.5px] text-[var(--p-muted)]">
        A vitrine de hoje: vencedores e indicados de cada premiação, todos os anos.
      </p>
      {visiveis === null ? (
        <div className="flex items-center justify-center p-12">
          <Loader2 className="size-8 animate-spin" style={{ color: "var(--p-accent)" }} />
        </div>
      ) : visiveis.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-[var(--p-muted)]">Nenhum award cadastrado ainda.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4">
          {visiveis.map((a) => (
            <Link
              key={a.nome}
              to="/awards/$nome"
              params={{ nome: a.nome }}
              className="group relative block aspect-[4/5] min-w-0 overflow-hidden rounded-[24px] border border-white/10 bg-[#111]"
            >
              {a.foto && (
                <img
                  src={a.foto}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-85"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              )}
              <span
                aria-hidden
                className="absolute inset-0"
                style={{ background: "linear-gradient(0deg,#000,rgba(0,0,0,.4) 45%,rgba(0,0,0,.1))" }}
              />
              <b className="absolute inset-x-3 bottom-3 text-[14px] font-black uppercase leading-[1.1] tracking-[-0.01em] text-white">
                {a.nome}
              </b>
            </Link>
          ))}
        </div>
      )}

      <TituloSecao titulo="Seus prêmios" />
      <div className="p-group mx-4">
        <Link
          to={SEUS_PREMIOS.to}
          onClick={() => haptic.selection()}
          className="p-row min-h-[56px] min-w-0 active:opacity-70"
        >
          <span aria-hidden className="grid size-[30px] shrink-0 place-items-center rounded-lg text-white" style={{ background: "#64748b" }}>
            <Archive className="size-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[14px] font-bold">Registrar prêmios já ganhos</b>
            <small className="block truncate text-[12.5px] text-[var(--p-muted)]">Retroativo</small>
          </span>
          <ChevronRight aria-hidden className="size-[18px] shrink-0 text-[var(--p-muted)]" />
        </Link>
      </div>
    </div>
  );
}
