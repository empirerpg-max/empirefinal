// Catálogo › Wrapped: os destaques do ano, por categoria e recorte.
//
// A edição é apurada e congelada no servidor (ver backend/src/services/wrapped),
// então esta tela só lê. Enquanto o dono não libera, o jogador vê "em breve" e
// o admin vê a prévia com um aviso — é o que permite conferir antes de soltar.
//
// O visual segue as 33 referências que o dono trouxe, medidas em
// docs/wrapped/analise-ffmpeg-referencias.md. O que vem de lá, e por quê:
//
//   · cada categoria recebe UM acento, girando entre quatro famílias — é o
//     mecanismo central da identidade, não enfeite (ver Wrapped/acentos.ts);
//   · o conteúdo vive num palco quase preto com aurora e grão, igual nos dois
//     temas, como a capa de um álbum: é mídia, e mídia não muda de cor quando
//     o tema muda (regra 3 do CLAUDE.md). A moldura em volta segue o tema;
//   · colocação é número solto, nunca medalha em círculo;
//   · o campeão de cada categoria aparece como carta inclinada, com as
//     proporções do componente de referência.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, Lock, Play } from "lucide-react";
import { createPortal } from "react-dom";
import { SmartImg } from "@/components/SmartImg";
import { ScrollRow } from "@/components/ScrollRow";
import { TelaPlaylist } from "@/components/EmpirePlay/TelaPlaylist";
import { CartaWrapped, type MetricaCarta } from "@/components/Wrapped/CartaWrapped";
import { VerComo } from "@/components/Wrapped/VerComo";
import { ListaWrapped } from "@/components/Wrapped/ListaWrapped";
import { Palco } from "@/components/Wrapped/Palco";
import { acentoDaCena, TEXTO_ACENTO, type FamiliaAcento } from "@/components/Wrapped/acentos";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { espacoParaMiniPx } from "@/lib/player/sobreposicao";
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
  type MedidaWrapped,
  type PodioWrapped,
} from "@/lib/wrapped";

export const Route = createFileRoute("/empire-play/wrapped")({
  component: WrappedPagina,
});

/** Anos que a aba oferece. Entra um por ano, do mais novo para o mais velho. */
const ANOS = [2026] as const;

/** O que o número de cada medida quer dizer, em uma palavra. */
const ROTULO_DA_MEDIDA: Record<MedidaWrapped, string> = {
  posicao: "Pontos",
  volume: "No ano",
  presenca: "Total",
  estreia: "Na estreia",
  semana: "Na semana",
  salto: "Posições",
};

/**
 * As semanas que a nota da apuração já traz ("47 sem., 19 no top 10, 3× nº1").
 * Vira a segunda métrica da carta quando existe; quando não, a carta mostra uma
 * só, que é como as referências fazem nas cenas de dado único.
 */
function semanasDaNota(nota: string | null | undefined): MetricaCarta | null {
  const m = /(\d+)\s*sem/.exec(nota ?? "");
  return m ? { rotulo: "Semanas", valor: m[1] } : null;
}

/** A foto do campeão, cobrindo o círculo da carta. */
const fotoDaCarta = (p: PodioWrapped) =>
  p.foto ? <SmartImg src={p.foto} alt="" size={480} className="absolute inset-0 size-full object-cover" /> : null;

function metricasDoCampeao(p: PodioWrapped, medida: MedidaWrapped): MetricaCarta[] {
  const principal = { rotulo: ROTULO_DA_MEDIDA[medida], valor: numeroDoPremio(p.valor, medida) };
  const semanas = semanasDaNota(p.detalhe?.nota);
  return semanas ? [principal, semanas] : [principal];
}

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

/** A cena de uma categoria na vitrine: palco com acento próprio e o pódio. */
function CenaCategoria({
  categoria,
  acento,
  aoAbrir,
}: {
  categoria: CategoriaWrapped;
  acento: FamiliaAcento;
  aoAbrir: () => void;
}) {
  const campeao = categoria.podio[0];
  return (
    <button
      type="button"
      onClick={() => {
        haptic.selection();
        aoAbrir();
      }}
      className="min-w-0 text-left"
    >
      <Palco acento={acento} className="h-full rounded-3xl">
        <div className="px-4 pb-4 pt-[104px]">
          <p className={cn("text-sm font-black leading-tight", TEXTO_ACENTO[acento])}>
            {categoria.rotulo}
          </p>
          {campeao ? (
            <p className="mt-2 [overflow-wrap:anywhere] text-xl font-black leading-[1.08] tracking-[-0.025em] text-wrapped-texto">
              {campeao.rotulo}
            </p>
          ) : (
            <p className="mt-2 text-sm text-wrapped-texto-fraco">
              Ninguém pontuou nesta categoria.
            </p>
          )}
          <div className="mt-3">
            <ListaWrapped
              acento={acento}
              compacta
              linhas={categoria.podio.slice(1).map((p) => ({
                pos: p.pos,
                titulo: p.rotulo,
                valor: numeroDoPremio(p.valor, categoria.medida),
              }))}
            />
          </div>
        </div>
      </Palco>
    </button>
  );
}

function FolhaCategoria({
  ano,
  categoria,
  acento,
  liberada,
  aoFechar,
}: {
  ano: number;
  categoria: CategoriaWrapped;
  acento: FamiliaAcento;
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
  const campeao = itens?.[0];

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

  // Tela cheia cobre o player: avisar faz ele subir de camada, e a tela abre espaço embaixo.
  const { currentTrack, registrarTelaCheia } = useEmpirePlayer();
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  const doPlayer = currentTrack ? espacoParaMiniPx(ALTURA_MINI_PLAYER_PX) : 0;

  if (typeof document === "undefined") return null;
  // No <body> e em z-140, como as outras páginas cheias do Beta: dentro da rota
  // ela abria por baixo da barra do topo, que escondia o Voltar e o título.
  return createPortal(
    <div
      data-folha="wrapped-categoria"
      className="fixed inset-0 z-[140] overflow-y-auto overscroll-contain bg-wrapped-palco-fundo"
    >
      <Palco acento={acento} className="min-h-full">
        <div
          className="mx-auto max-w-3xl px-4"
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)",
            paddingBottom: `calc(env(safe-area-inset-bottom) + 1.5rem + ${doPlayer}px)`,
          }}
        >
          {/* Os botões ficam sobre a aurora, com fundo próprio; o texto começa
              abaixo dela, que é onde ele se lê (ver Palco). */}
          <div className="flex h-11 items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                fechar();
              }}
              aria-label="Voltar"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-wrapped-palco/70 text-wrapped-texto backdrop-blur-sm"
            >
              <ArrowLeft className="size-5" />
            </button>
            {/* Artista e álbum não tocam: artista não é faixa e álbum não tem áudio. */}
            {liberada && categoria.tipo === "musica" && !!itens?.length && (
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  setTocando(`wrapped:${ano}:${categoria.id}:${recorte}`);
                }}
                className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-wrapped-texto px-3.5 py-2 text-xs font-black text-wrapped-palco"
              >
                <Play className="size-3 shrink-0" fill="currentColor" />
                <span className="truncate">Tocar</span>
              </button>
            )}
          </div>
          <div className="mb-5" style={{ marginTop: "max(1rem, calc(2.5rem - env(safe-area-inset-top)))" }}>
            <h2 className={cn("text-2xl font-black leading-tight tracking-[-0.025em]", TEXTO_ACENTO[acento])}>
              {categoria.rotulo}
            </h2>
            <p className="mt-1 text-sm text-wrapped-texto-fraco">{categoria.explica}</p>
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
                    "mr-2 shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors last:mr-0",
                    r.recorte === recorte
                      ? "bg-wrapped-texto text-wrapped-palco"
                      : "bg-wrapped-texto/10 text-wrapped-texto-fraco hover:bg-wrapped-texto/20",
                  )}
                >
                  {r.rotulo}
                </button>
              ))}
            </ScrollRow>
          )}

          {erro && <p className="py-6 text-sm text-wrapped-coral">{erro}</p>}
          {!erro && itens === null && (
            <div className="flex justify-center gap-2 py-10 text-wrapped-texto-fraco">
              <Loader2 className="size-4 animate-spin" /> <span className="text-sm">Carregando…</span>
            </div>
          )}
          {itens?.length === 0 && (
            <p className="py-10 text-center text-sm text-wrapped-texto-fraco">
              Ninguém pontuou neste recorte.
            </p>
          )}

          {/* O campeão vem primeiro e vem grande, como nas cenas de referência:
              a carta, e só depois do 2º lugar começa a lista. */}
          {campeao && (
            <div className="mb-6 flex justify-center pt-2">
              <div className="w-full max-w-[18rem]">
                <CartaWrapped
                  acento={acento}
                  ano={ano}
                  nome={campeao.rotulo}
                  foto={fotoDaCarta(campeao)}
                  colocacao="1º lugar"
                  metricas={metricasDoCampeao(campeao, medida)}
                />
              </div>
            </div>
          )}

          {!!itens?.length && (
            <ListaWrapped
              acento={acento}
              linhas={itens.slice(1).map((i) => ({
                pos: i.pos,
                titulo: i.rotulo,
                nota: i.detalhe?.nota ?? null,
                valor: numeroDoPremio(i.valor, medida),
              }))}
            />
          )}

          {tocando && <CamadaPlaylist id={tocando} aoFechar={() => setTocando(null)} />}
        </div>
      </Palco>
    </div>,
    document.body,
  );
}

function WrappedPagina() {
  const ehAdmin = useIsAdmin();
  const [ano, setAno] = useState<number>(ANOS[0]);
  const [edicao, setEdicao] = useState<EdicaoWrapped | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aberta, setAberta] = useState<{ cat: CategoriaWrapped; acento: FamiliaAcento } | null>(null);
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  /** O Liberar abre a premiação para todos: um toque sem querer não pode bastar. */
  const [confirmando, setConfirmando] = useState(false);

  const carregar = useCallback((qual: number) => {
    setEdicao(null);
    setErro(null);
    return wrappedApi
      .edicao(qual)
      .then(setEdicao)
      .catch((e: Error) => setErro(e.message));
  }, []);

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

  const destaque = edicao?.categorias[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      {/* A capa: o ano é o herói, como o número nas cenas de referência. */}
      <Palco acento="coral" className="mb-5 rounded-3xl">
        <div className="px-5 pb-7 pt-[104px]">
          <h1 className="text-sm font-black text-wrapped-coral">
            Wrapped Empire{" "}
            <span className="block text-[4.2rem] leading-[0.86] tracking-[-0.045em] tabular-nums text-wrapped-texto">
              {ano}
            </span>
          </h1>
          <p className="mt-3 max-w-[32ch] text-sm text-wrapped-texto-fraco">
            O ano inteiro nos charts do Empire, categoria por categoria.
          </p>
        </div>
      </Palco>

      {ANOS.length > 1 && (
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
                "mr-2 shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-black tabular-nums transition-colors last:mr-0",
                a === ano
                  ? "bg-fundo-esmeralda-500 text-texto-sobre-destaque"
                  : "bg-superficie-1 text-texto-secundario-4 hover:bg-superficie-2",
              )}
            >
              {a}
            </button>
          ))}
        </ScrollRow>
      )}

      {ehAdmin && (
        <div className="mb-5 rounded-2xl border border-linha bg-superficie-1 p-3">
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-texto-secundario">
            Administração
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={trabalhando !== null}
              onClick={() => void acao("apurar", () => wrappedApi.apurar(ano))}
              className="min-w-0 rounded-xl bg-superficie-2 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-principal hover:bg-superficie-3 disabled:opacity-50"
            >
              {trabalhando === "apurar" ? "Apurando…" : `Apurar ${ano}`}
            </button>
            {edicao?.apuradoEm && !confirmando && (
              <button
                type="button"
                disabled={trabalhando !== null}
                onClick={() =>
                  edicao.liberada
                    ? void acao("liberar", () => wrappedApi.liberar(ano, false))
                    : setConfirmando(true)
                }
                className={cn(
                  "min-w-0 rounded-xl px-3 py-2 text-[11px] font-black uppercase tracking-wider disabled:opacity-50",
                  edicao.liberada
                    ? "bg-superficie-2 text-texto-principal hover:bg-superficie-3"
                    : "bg-fundo-esmeralda-500 text-texto-sobre-destaque",
                )}
              >
                {trabalhando === "liberar" ? "Salvando…" : edicao.liberada ? "Recolher" : "Liberar para todos"}
              </button>
            )}
            {confirmando && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmando(false);
                    void acao("liberar", () => wrappedApi.liberar(ano, true));
                  }}
                  className="min-w-0 rounded-xl bg-fundo-esmeralda-500 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-sobre-destaque"
                >
                  Sim, liberar agora
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmando(false)}
                  className="min-w-0 rounded-xl bg-superficie-2 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-principal hover:bg-superficie-3"
                >
                  Cancelar
                </button>
                <span className="text-[11px] text-texto-secundario">Todos os jogadores passam a ver o resultado.</span>
              </>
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

      {erro && <p className="py-6 text-sm text-destructive">{erro}</p>}

      {!erro && !edicao && (
        <div className="flex items-center justify-center gap-2 py-14 text-texto-secundario-4">
          <Loader2 className="size-4 animate-spin" /> <span className="text-sm">Carregando…</span>
        </div>
      )}

      {edicao && edicao.categorias.length === 0 && (
        <div className="py-14 text-center">
          <p className="text-sm font-bold text-texto-principal">O Wrapped {ano} ainda não saiu.</p>
          <p className="mt-1 text-xs text-texto-secundario-4">
            {edicao.estado === "inexistente"
              ? "Nenhuma edição foi apurada para este ano."
              : "A edição está pronta e será liberada em breve."}
          </p>
        </div>
      )}

      {!!edicao?.categorias.length && <VerComo ano={ano} admin={ehAdmin} apuradoEm={edicao.apuradoEm} />}

      {/* A primeira categoria é a maior do ano, e aparece como carta — o resto
          vem em cenas menores. Hierarquia, não vinte cartões iguais. */}
      {destaque?.podio[0] && (
        <button
          type="button"
          onClick={() => {
            haptic.selection();
            setAberta({ cat: destaque, acento: acentoDaCena(0) });
          }}
          className="mb-5 block w-full text-left"
        >
          <Palco acento={acentoDaCena(0)} className="rounded-3xl">
            <div className="flex flex-col items-center gap-5 px-5 pb-5 pt-[104px] sm:flex-row sm:items-center">
              <div className="w-full max-w-[14rem] shrink-0">
                <CartaWrapped
                  acento={acentoDaCena(0)}
                  ano={ano}
                  nome={destaque.podio[0].rotulo}
                  foto={fotoDaCarta(destaque.podio[0])}
                  colocacao="1º lugar"
                  metricas={metricasDoCampeao(destaque.podio[0], destaque.medida)}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-sm font-black",
                    TEXTO_ACENTO[acentoDaCena(0)],
                  )}
                >
                  {destaque.rotulo}
                </p>
                <p className="mt-1 text-sm text-wrapped-texto-fraco">{destaque.explica}</p>
                <div className="mt-3">
                  <ListaWrapped
                    acento={acentoDaCena(0)}
                    linhas={destaque.podio.map((p) => ({
                      pos: p.pos,
                      titulo: p.rotulo,
                      nota: p.detalhe?.nota ?? null,
                      valor: numeroDoPremio(p.valor, destaque.medida),
                    }))}
                  />
                </div>
              </div>
            </div>
          </Palco>
        </button>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {edicao?.categorias.slice(1).map((c, i) => {
          const acento = acentoDaCena(i + 1);
          return (
            <CenaCategoria
              key={c.id}
              categoria={c}
              acento={acento}
              aoAbrir={() => setAberta({ cat: c, acento })}
            />
          );
        })}
      </div>

      <div className="h-24" aria-hidden />

      {aberta && (
        <FolhaCategoria
          ano={ano}
          categoria={aberta.cat}
          acento={aberta.acento}
          liberada={!!edicao?.liberada}
          aoFechar={() => setAberta(null)}
        />
      )}
    </div>
  );
}
