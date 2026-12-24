// Catálogo › Wrapped: os destaques do ano, por categoria e recorte.
//
// A edição é apurada e congelada no servidor (ver backend/src/services/wrapped),
// então esta tela só lê. Enquanto o dono não libera, o jogador vê "em breve" e
// o admin vê a prévia com um aviso — é o que permite conferir antes de soltar.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Award, Loader2, Lock, Play, Sparkles } from "lucide-react";
import { createPortal } from "react-dom";
import { ScrollRow } from "@/components/ScrollRow";
import { TelaPlaylist } from "@/components/EmpirePlay/TelaPlaylist";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useIsAdmin } from "@/hooks/useJogador";
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import {
  numeroDoPremio,
  wrappedApi,
  type CategoriaWrapped,
  type EdicaoWrapped,
  type ItemWrapped,
} from "@/lib/wrapped";

export const Route = createFileRoute("/empire-play/wrapped")({
  component: WrappedPagina,
});

/** Anos que a aba oferece. Entra um por ano, do mais novo para o mais velho. */
const ANOS = [2026] as const;

/** Medalha do pódio: ouro no primeiro, e os outros dois só com a posição. */
function Medalha({ pos }: { pos: number }) {
  return (
    <span
      className={cn(
        "shrink-0 grid place-items-center size-6 rounded-full text-[11px] font-black tabular-nums",
        pos === 1 ? "bg-ouro text-texto-sobre-ouro" : "bg-superficie-3 text-texto-secundario-4",
      )}
    >
      {pos}
    </span>
  );
}

/** Lista completa de uma categoria, por cima da grade (voltar fecha só ela). */
/**
 * A playlist do pódio, por cima da folha da categoria.
 *
 * `TelaPlaylist` não mexe no histórico sozinha: na Início do Empire Play quem
 * empurra a entrada é a própria rota, com `pushState` do jeito antigo, que troca
 * o `history.state` inteiro. Aqui a folha embaixo usa `useHistoryOverlay`, e
 * misturar os dois quebraria o voltar (ver "Limites conhecidos" em
 * docs/beta-fundacoes.md) — por isso esta camada empurra a dela pelo mesmo
 * `useHistoryOverlay`: voltar fecha só a playlist e deixa a folha aberta.
 */
function CamadaPlaylist({ id, aoFechar }: { id: string; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  if (typeof document === "undefined") return null;
  return createPortal(<TelaPlaylist id={id} onFechar={() => fechar()} />, document.body);
}

function FolhaCategoria({
  ano,
  categoria,
  liberada,
  aoFechar,
}: {
  ano: number;
  categoria: CategoriaWrapped;
  /** Só edição liberada vira playlist; antes disso o pódio é só leitura. */
  liberada: boolean;
  aoFechar: () => void;
}) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const [recorte, setRecorte] = useState("geral");
  const [tocando, setTocando] = useState<string | null>(null);
  const [itens, setItens] = useState<ItemWrapped[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const medida = categoria.medida;

  useEffect(() => {
    let vivo = true;
    setItens(null);
    setErro(null);
    wrappedApi
      .categoria(ano, categoria.id, recorte)
      .then((r) => {
        if (vivo) setItens(r.itens);
      })
      .catch((e: Error) => {
        if (vivo) setErro(e.message);
      });
    return () => {
      vivo = false;
    };
  }, [ano, categoria.id, recorte]);

  return (
    <div className="fixed inset-0 z-50 bg-folha overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 py-5">
        <div className="flex items-start gap-3 mb-4">
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              fechar();
            }}
            aria-label="Voltar"
            className="shrink-0 grid place-items-center size-9 rounded-full bg-superficie-1 hover:bg-superficie-2 text-texto-principal"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black text-texto-principal leading-tight">{categoria.rotulo}</h2>
            <p className="text-xs text-texto-secundario-4 mt-0.5">{categoria.explica}</p>
          </div>
          {/* Artista e álbum não tocam: artista não é faixa e álbum não tem áudio. */}
          {liberada && categoria.tipo === "musica" && !!itens?.length && (
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                setTocando(`wrapped:${ano}:${categoria.id}:${recorte}`);
              }}
              className="shrink-0 min-w-0 flex items-center gap-1.5 px-3 py-2 rounded-full bg-fundo-esmeralda-500 text-texto-sobre-destaque text-[11px] font-black uppercase tracking-wider"
            >
              <Play className="size-3 shrink-0" fill="currentColor" />
              <span className="truncate">Tocar</span>
            </button>
          )}
        </div>

        {categoria.recortes.length > 1 && (
          <ScrollRow rotulo={`Recortes de ${categoria.rotulo}`} selecionado={recorte} className="mb-4">
            {categoria.recortes.map((r) => (
              <button
                key={r.recorte}
                type="button"
                data-scroll-item={r.recorte}
                onClick={() => {
                  haptic.selection();
                  setRecorte(r.recorte);
                }}
                className={cn(
                  "shrink-0 px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-colors",
                  r.recorte === recorte
                    ? "bg-fundo-esmeralda-500 text-texto-sobre-destaque"
                    : "bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4",
                )}
              >
                {r.rotulo}
              </button>
            ))}
          </ScrollRow>
        )}

        {erro && <p className="text-sm text-destructive py-6">{erro}</p>}
        {!erro && itens === null && (
          <div className="flex items-center gap-2 text-texto-secundario-4 py-10 justify-center">
            <Loader2 className="size-4 animate-spin" /> <span className="text-sm">Carregando…</span>
          </div>
        )}
        {itens?.length === 0 && (
          <p className="text-sm text-texto-secundario-4 py-10 text-center">
            Ninguém pontuou neste recorte.
          </p>
        )}

        {tocando && <CamadaPlaylist id={tocando} aoFechar={() => setTocando(null)} />}

        <ol className="divide-y divide-linha">
          {itens?.map((i) => (
            <li key={`${i.pos}-${i.chave}`} className="flex items-center gap-3 py-2.5">
              <span className="shrink-0 w-7 text-right text-xs font-black tabular-nums text-texto-secundario-4">
                {i.pos}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-texto-principal truncate">{i.rotulo}</p>
                {i.detalhe?.nota && (
                  <p className="text-[11px] text-texto-secundario-4 truncate">{i.detalhe.nota}</p>
                )}
              </div>
              <span className="shrink-0 text-xs font-black tabular-nums text-texto-principal">
                {numeroDoPremio(i.valor, medida)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function WrappedPagina() {
  const ehAdmin = useIsAdmin();
  const [ano, setAno] = useState<number>(ANOS[0]);
  const [edicao, setEdicao] = useState<EdicaoWrapped | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aberta, setAberta] = useState<CategoriaWrapped | null>(null);
  const [trabalhando, setTrabalhando] = useState<string | null>(null);

  const carregar = useCallback(
    (qual: number) => {
      setEdicao(null);
      setErro(null);
      return wrappedApi
        .edicao(qual)
        .then(setEdicao)
        .catch((e: Error) => setErro(e.message));
    },
    [],
  );

  useEffect(() => {
    void carregar(ano);
  }, [ano, carregar]);

  const acao = async (nome: string, fn: () => Promise<unknown>) => {
    setTrabalhando(nome);
    try {
      await fn();
      await carregar(ano);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setTrabalhando(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      <header className="mb-5">
        <p className="text-[10px] uppercase tracking-widest text-texto-secundario font-black">Catálogo</p>
        <h1 className="flex items-center gap-2 text-2xl font-black text-texto-principal leading-tight">
          <Sparkles className="size-5 shrink-0 text-ouro" />
          <span className="min-w-0">Wrapped Empire</span>
        </h1>
        <p className="text-xs text-texto-secundario-4 mt-1">
          Os maiores destaques do ano nos charts do Empire.
        </p>
      </header>

      <ScrollRow rotulo="Anos do Wrapped" selecionado={String(ano)} className="mb-5">
        {ANOS.map((a) => (
          <button
            key={a}
            type="button"
            data-scroll-item={String(a)}
            onClick={() => {
              haptic.selection();
              setAno(a);
            }}
            className={cn(
              "shrink-0 px-4 py-2 rounded-xl text-sm font-black tabular-nums whitespace-nowrap transition-colors",
              a === ano
                ? "bg-fundo-esmeralda-500 text-texto-sobre-destaque"
                : "bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4",
            )}
          >
            {a}
          </button>
        ))}
      </ScrollRow>

      {ehAdmin && (
        <div className="mb-5 rounded-2xl border border-linha bg-superficie-1 p-3">
          <p className="text-[11px] font-black uppercase tracking-wider text-texto-secundario mb-2">
            Administração
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={trabalhando !== null}
              onClick={() => void acao("apurar", () => wrappedApi.apurar(ano))}
              className="min-w-0 px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider bg-superficie-2 hover:bg-superficie-3 text-texto-principal disabled:opacity-50"
            >
              {trabalhando === "apurar" ? "Apurando…" : `Apurar ${ano}`}
            </button>
            {edicao && (
              <button
                type="button"
                disabled={trabalhando !== null}
                onClick={() => void acao("liberar", () => wrappedApi.liberar(ano, !edicao.liberada))}
                className={cn(
                  "min-w-0 px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider disabled:opacity-50",
                  edicao.liberada
                    ? "bg-superficie-2 hover:bg-superficie-3 text-texto-principal"
                    : "bg-fundo-esmeralda-500 text-texto-sobre-destaque",
                )}
              >
                {trabalhando === "liberar" ? "Salvando…" : edicao.liberada ? "Recolher" : "Liberar"}
              </button>
            )}
            {edicao?.apuradoEm && (
              <span className="text-[11px] text-texto-secundario-4">
                apurado em {new Date(edicao.apuradoEm).toLocaleString("pt-BR")}
              </span>
            )}
          </div>
        </div>
      )}

      {edicao?.previa && (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-linha-ambar-400 bg-superficie-1 px-3 py-2 text-xs text-texto-ambar-400">
          <Lock className="size-3.5 shrink-0" />
          <span className="min-w-0">Prévia: só a administração vê esta edição até você liberar.</span>
        </p>
      )}

      {erro && <p className="text-sm text-destructive py-6">{erro}</p>}

      {!erro && !edicao && (
        <div className="flex items-center gap-2 text-texto-secundario-4 py-14 justify-center">
          <Loader2 className="size-4 animate-spin" /> <span className="text-sm">Carregando…</span>
        </div>
      )}

      {edicao && edicao.categorias.length === 0 && (
        <div className="py-14 text-center">
          <Award className="size-8 mx-auto text-texto-secundario-2 mb-3" />
          <p className="text-sm font-bold text-texto-principal">O Wrapped {ano} ainda não saiu.</p>
          <p className="text-xs text-texto-secundario-4 mt-1">
            {edicao.estado === "inexistente"
              ? "Nenhuma edição foi apurada para este ano."
              : "A edição está pronta e será liberada em breve."}
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {edicao?.categorias.map((c) => {
          const medida = c.medida;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                haptic.selection();
                setAberta(c);
              }}
              className="min-w-0 text-left rounded-2xl border border-linha bg-superficie-1 hover:bg-superficie-2 transition-colors p-3.5"
            >
              <p className="text-[11px] font-black uppercase tracking-wider text-texto-secundario truncate">
                {c.rotulo}
              </p>
              <ul className="mt-2.5 space-y-1.5">
                {c.podio.map((p) => (
                  <li key={p.pos} className="flex items-center gap-2">
                    <Medalha pos={p.pos} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        p.pos === 1
                          ? "text-sm font-black text-texto-principal"
                          : "text-xs text-texto-secundario-4",
                      )}
                    >
                      {p.rotulo}
                    </span>
                    <span className="shrink-0 text-[11px] font-black tabular-nums text-texto-secundario-4">
                      {numeroDoPremio(p.valor, medida)}
                    </span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      {aberta && (
        <FolhaCategoria
          ano={ano}
          categoria={aberta}
          liberada={!!edicao?.liberada}
          aoFechar={() => setAberta(null)}
        />
      )}
    </div>
  );
}
