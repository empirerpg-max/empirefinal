import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PaginaEmpilhada } from "@/components/Beta/PaginaEmpilhada";
import { IconeP, type NomeIconePrototipo } from "@/components/CascaBeta/IconesPrototipo";
import { agoraCorrigido } from "@/lib/semana";
import { programaAoVivo, type ProgramaTv } from "@/lib/beta/inicio";

/** Notificação como o NotificationBell recebe de /api/notificacoes. */
export type ItemNotificacao = {
  id: string;
  autorNome: string;
  tipoMedia: string;
  tituloMedia: string;
  topicId: string;
  comentario: string;
  data: string;
  lida: boolean;
  evento?: "comentario_forum" | "curtida_social" | "comentario_social" | "reporte_beta";
};

/** Texto, origem e ícone de uma notificação (mesmas frases do painel de hoje). */
export function descreverNotificacao(n: ItemNotificacao): {
  texto: string;
  origem: string;
  icone: NomeIconePrototipo;
  detalhe?: string;
} {
  const evento = n.evento || "comentario_forum";
  if (evento === "curtida_social") return { texto: `${n.autorNome} curtiu sua publicação`, origem: "Social", icone: "heart", detalhe: n.tituloMedia || undefined };
  if (evento === "comentario_social") return { texto: `${n.autorNome} comentou sua publicação`, origem: "Social", icone: "forum", detalhe: n.tituloMedia || undefined };
  if (evento === "reporte_beta") return { texto: `${n.autorNome} enviou um reporte do Beta`, origem: "Beta", icone: "help" };
  return { texto: `${n.autorNome} comentou ${n.tituloMedia}`, origem: "Fórum", icone: "forum" };
}

/** Botão secundário de 34 px do protótipo dentro de um alvo de 40. */
function BotaoSec({ children, aoTocar, desativado }: { children: ReactNode; aoTocar: () => void; desativado?: boolean }) {
  return (
    <button type="button" onClick={aoTocar} disabled={desativado} className="flex min-h-10 min-w-0 items-center disabled:opacity-60">
      <span className="flex h-[34px] min-w-0 items-center rounded-full bg-[var(--p-surface2)] px-4 text-[12.5px] font-extrabold tracking-normal">
        <span className="truncate">{children}</span>
      </span>
    </button>
  );
}

/**
 * Página Notificações do Beta (protótipo `openPage('notif')`), aberta pelo
 * sino. Mesmos dados e ações do painel de hoje: lista (toque abre o
 * conteúdo), marcar como lidas, configurar o que receber no celular; e o
 * cartão "Ao vivo" do protótipo quando há programa no ar na Empire TV.
 * O estado e as ações ficam no NotificationBell; aqui só o desenho.
 */
export function PaginaNotificacoes({
  titulo,
  rotuloVoltar,
  aoVoltar,
  emConfig,
  itens,
  marcando,
  aoMarcarLidas,
  aoConfigurar,
  aoAbrirItem,
  aoEntrarTv,
  config,
}: {
  titulo: string;
  rotuloVoltar: string;
  aoVoltar: () => void;
  emConfig: boolean;
  itens: ItemNotificacao[];
  marcando: boolean;
  aoMarcarLidas: () => void;
  aoConfigurar: () => void;
  aoAbrirItem: (n: ItemNotificacao) => void;
  aoEntrarTv: () => void;
  /** Tela de configuração de hoje (Web Push + o que receber). */
  config: ReactNode;
}) {
  const [aoVivo, setAoVivo] = useState<ProgramaTv | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch("/api/tv/programas")
      .then((r) => r.json())
      .then((j) => {
        if (vivo && j?.success && Array.isArray(j.data)) setAoVivo(programaAoVivo(j.data as ProgramaTv[], agoraCorrigido()));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") aoVoltar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aoVoltar]);

  return createPortal(
    <PaginaEmpilhada titulo={titulo} rotuloVoltar={rotuloVoltar} aoVoltar={aoVoltar} z={120} idCorpo="notificacoes-corpo" focarVoltar>
      {emConfig ? (
        config
      ) : (
        <>
          <div className="flex flex-wrap gap-x-2 px-4 pt-[11px]">
            <BotaoSec aoTocar={aoMarcarLidas} desativado={marcando}>
              {marcando ? "Marcando como lidas…" : "Marcar todas como lidas"}
            </BotaoSec>
            <BotaoSec aoTocar={aoConfigurar}>Configurar</BotaoSec>
          </div>
          {aoVivo && (
            <div className="mx-4 mt-[9px] flex items-center gap-2.5 overflow-hidden rounded-[calc(var(--p-radius)+4px)] bg-[var(--p-surface)] p-3.5">
              <span className="p-badge shrink-0 bg-[#dc2626] text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
                Ao vivo
              </span>
              <span className="min-w-0 flex-1 text-[12.5px]">
                <b>{aoVivo.titulo}</b> começou na Empire TV
              </span>
              <button type="button" onClick={aoEntrarTv} className="-my-1 flex min-h-10 shrink-0 items-center">
                <span className="flex h-8 items-center rounded-full bg-[var(--p-accent)] px-4 text-xs font-extrabold tracking-normal text-[var(--p-accent-fg)]">
                  Entrar
                </span>
              </button>
            </div>
          )}
          {itens.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-[12.5px] text-[var(--p-muted)]">
                Nenhuma notificação ainda. Quando alguém curtir ou comentar algo seu, aparece aqui.
              </p>
              <div className="mt-2 flex justify-center">
                <BotaoSec aoTocar={aoConfigurar}>Receber no celular</BotaoSec>
              </div>
            </div>
          ) : (
            <ul>
              {itens.map((n) => {
                const d = descreverNotificacao(n);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => aoAbrirItem(n)}
                      className={`flex w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left tracking-normal hover:bg-[var(--p-surface)] ${
                        n.lida ? "" : "bg-[var(--p-surface)]"
                      }`}
                    >
                      <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[var(--p-surface2)] text-[var(--p-fg)]">
                        <IconeP nome={d.icone} className="size-[17px] shrink-0" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block break-words font-bold">{d.texto}</b>
                        {d.detalhe && <small className="block truncate text-[12.5px] italic text-[var(--p-muted)]">{d.detalhe}</small>}
                        {n.comentario && (
                          <small className="line-clamp-2 block break-words text-[12.5px] text-[var(--p-muted)]">"{n.comentario}"</small>
                        )}
                        <small className="block truncate text-[12.5px] text-[var(--p-muted)]">
                          {d.origem} · {n.data}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </PaginaEmpilhada>,
    document.body,
  );
}
