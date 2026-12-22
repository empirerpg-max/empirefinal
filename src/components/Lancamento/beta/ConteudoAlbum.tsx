// Conteúdo do álbum na página do lançamento (fase 2+3, Task 17, spec 5.3.4): faixas (com "Disco N" se há mais de um
// disco), tocar a linha, letra embaixo da faixa (sincronizada quando ela toca) com "Ver tópico", e o Encarte
// (miniaturas → visualizador de hoje, que é uma camada própria: voltar fecha só ele). Regras: Forum.tsx 1543-1740.
import { Fragment, useMemo, useState } from "react";
import { AudioLines, ChevronDown, ExternalLink, FileText } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { EncarteViewer } from "@/components/EmpirePlay/EncarteViewer";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { faixaEstaTocando, faixasDoAlbum, type FaixaAlbum } from "@/lib/forum/conteudoTipo";
import type { RefLancamento } from "@/lib/forum/topico";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { LetraAcompanhando, useLinhasLrc } from "./LetraAcompanhando";

function EncarteCamada({ paginas, indice, aoFechar }: { paginas: string[]; indice: number; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  return <EncarteViewer paginas={paginas} indiceInicial={indice} onClose={() => fechar()} />;
}

function LetraDaFaixa({ faixa, tocando, aoAbrir }: { faixa: FaixaAlbum; tocando: boolean; aoAbrir: (ref: RefLancamento) => void }) {
  const { currentTrack } = useEmpirePlayer();
  const linhas = useLinhasLrc(tocando ? (currentTrack?.letraSincronizada || faixa.letraSincronizada) : null);
  const acompanhando = tocando && linhas.length > 0;
  return (
    <div data-letra-faixa={faixa.chave} className="mx-4 mb-2 min-w-0 rounded-[14px] border border-linha bg-superficie-1 px-3.5 py-3">
      <div className="mb-1.5 flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[11px] font-extrabold uppercase tracking-wider text-texto-secundario">
          {acompanhando ? "Letra (acompanhando)" : "Letra"} · {faixa.titulo}
        </p>
      </div>
      {acompanhando ? (
        <LetraAcompanhando linhas={linhas} />
      ) : (
        <p className="max-h-60 min-w-0 overflow-y-auto whitespace-pre-wrap break-words text-[15px] leading-relaxed [overflow-wrap:anywhere]">
          {faixa.letra ?? "Letra oficial em processamento no acervo do Empire Hub."}
        </p>
      )}
      {faixa.topicoId && (
        <button
          type="button"
          data-ver-topico=""
          onClick={() => aoAbrir({ tipo: "musica", id: faixa.topicoId!, origem: "atual" })}
          className={`mt-1 inline-flex min-h-11 min-w-0 items-center gap-1 px-1 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`}
        >
          <span className="min-w-0 truncate">Ver tópico da faixa</span>
          <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
        </button>
      )}
    </div>
  );
}

export function ConteudoAlbum({
  topico,
  aoTocarFaixa,
  aoAbrir,
}: {
  topico: Record<string, any>;
  /** Toca a faixa com a fila do álbum (só as que têm áudio). */
  aoTocarFaixa: (faixa: FaixaAlbum) => void;
  aoAbrir: (ref: RefLancamento) => void;
}) {
  const { currentTrack } = useEmpirePlayer();
  const faixas = useMemo(() => faixasDoAlbum(topico), [topico]);
  const [aberta, setAberta] = useState<string | null>(null);
  const [encarteAberto, setEncarteAberto] = useState<number | null>(null);
  const encarte: string[] = Array.isArray(topico.encarte) ? topico.encarte.filter((u: unknown) => typeof u === "string" && u) : [];

  return (
    <>
      <section data-inv="TP-album-1" data-conteudo="album" aria-label="Faixas do álbum" className="mt-7 min-w-0">
        <h2 className="mx-4 mb-1.5 text-[19px] font-extrabold">Faixas do álbum</h2>
        {faixas.length === 0 ? (
          <p className="mx-4 text-[13px] italic text-texto-secundario">Nenhuma faixa vinculada a este álbum ainda.</p>
        ) : (
          faixas.map((f) => {
            const tocando = faixaEstaTocando(currentTrack, f);
            const aberta_ = aberta === f.chave;
            return (
              <Fragment key={f.chave}>
                {f.cabecalhoDisco !== null && (
                  <p data-disco="" className="mx-4 mb-1 mt-3 text-[12px] font-extrabold uppercase tracking-wider text-texto-secundario">
                    Disco {f.cabecalhoDisco}
                  </p>
                )}
                <div data-faixa={f.chave} className="flex min-h-[60px] min-w-0 items-center">
                  <button
                    type="button"
                    disabled={!f.audioUrl}
                    onClick={() => {
                      haptic.selection();
                      aoTocarFaixa(f);
                    }}
                    className={`flex min-h-[60px] min-w-0 flex-1 items-center gap-3.5 pl-4 pr-1 text-left disabled:opacity-50 ${CLASSE_TOQUE}`}
                  >
                    <span className="grid w-5 shrink-0 place-items-center text-[14px] text-texto-secundario">
                      {tocando ? <AudioLines aria-label="Tocando agora" className="size-4 text-destaque" /> : f.numero}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className={`block truncate text-[15px] font-semibold ${tocando ? "text-destaque" : ""}`}>{f.titulo}</b>
                      <span className="block truncate text-[13px] text-texto-secundario">{f.audioUrl ? f.artista : `${f.artista ? `${f.artista} · ` : ""}Sem áudio no catálogo`}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Letra de ${f.titulo}`}
                    aria-expanded={aberta_}
                    onClick={() => setAberta(aberta_ ? null : f.chave)}
                    className={`grid size-11 shrink-0 place-items-center ${aberta_ ? "text-destaque" : "text-foreground"} ${CLASSE_TOQUE}`}
                  >
                    {aberta_ ? <ChevronDown aria-hidden="true" className="size-5 rotate-180" /> : <FileText aria-hidden="true" className="size-5" />}
                  </button>
                </div>
                {aberta_ && <LetraDaFaixa faixa={f} tocando={tocando} aoAbrir={aoAbrir} />}
              </Fragment>
            );
          })
        )}
      </section>
      {encarte.length > 0 && (
        <section data-conteudo="encarte" aria-label="Encarte" className="mt-7 min-w-0">
          <h2 className="mx-4 mb-3 text-[19px] font-extrabold">Encarte</h2>
          <div className="flex min-w-0 snap-x gap-3 overflow-x-auto px-4 pb-1">
            {encarte.map((url, i) => (
              <button
                key={i}
                type="button"
                data-encarte-pagina={i}
                aria-label={`Página ${i + 1} do encarte`}
                onClick={() => {
                  haptic.selection();
                  setEncarteAberto(i);
                }}
                className={`size-[120px] shrink-0 snap-start overflow-hidden rounded-[10px] bg-superficie-2 ${CLASSE_TOQUE}`}
              >
                <SmartImg src={url} size={300} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}
      {encarteAberto !== null && encarte.length > 0 && <EncarteCamada paginas={encarte} indice={encarteAberto} aoFechar={() => setEncarteAberto(null)} />}
    </>
  );
}
