// As peças de uma categoria do Wrapped: a cena na vitrine, a carta de destaque e
// a página com o pódio inteiro.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Play } from "lucide-react";
import { createPortal } from "react-dom";
import { SmartImg } from "@/components/SmartImg";
import { ScrollRow } from "@/components/ScrollRow";
import { TelaPlaylist } from "@/components/EmpirePlay/TelaPlaylist";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { espacoParaMiniPx } from "@/lib/player/sobreposicao";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import { numeroDoPremio, wrappedApi, type CategoriaWrapped, type ItemWrapped, type MedidaWrapped, type PodioWrapped } from "@/lib/wrapped";
import { CartaWrapped, type MetricaCarta } from "./CartaWrapped";
import { ListaWrapped } from "./ListaWrapped";
import { Palco } from "./Palco";
import { TEXTO_ACENTO, type FamiliaAcento } from "./acentos";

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
export function CenaCategoria({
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

/** A que abre um grupo: a carta do campeão e o pódio com as notas. Hierarquia, não cartões iguais. */
export function DestaqueCategoria({ ano, categoria, acento, aoAbrir }: { ano: number; categoria: CategoriaWrapped; acento: FamiliaAcento; aoAbrir: () => void }) {
  const campeao = categoria.podio[0]!;
  return (
    <button
      type="button"
      onClick={() => {
        haptic.selection();
        aoAbrir();
      }}
      className="block w-full min-w-0 text-left"
    >
      <Palco acento={acento} className="rounded-3xl">
        <div className="flex flex-col items-center gap-5 px-5 pb-5 pt-[104px] sm:flex-row sm:items-center">
          <div className="w-full max-w-[14rem] shrink-0">
            <CartaWrapped
              acento={acento}
              ano={ano}
              nome={campeao.rotulo}
              foto={fotoDaCarta(campeao)}
              colocacao="1º lugar"
              metricas={metricasDoCampeao(campeao, categoria.medida)}
            />
          </div>
          <div className="w-full min-w-0 flex-1">
            <p className={cn("text-sm font-black", TEXTO_ACENTO[acento])}>{categoria.rotulo}</p>
            <p className="mt-1 text-sm text-wrapped-texto-fraco">{categoria.explica}</p>
            <div className="mt-3">
              <ListaWrapped
                acento={acento}
                linhas={categoria.podio.map((p) => ({
                  pos: p.pos,
                  titulo: p.rotulo,
                  nota: p.detalhe?.nota ?? null,
                  valor: numeroDoPremio(p.valor, categoria.medida),
                }))}
              />
            </div>
          </div>
        </div>
      </Palco>
    </button>
  );
}

/** A página da categoria. A moldura fica: Anterior e Próxima trocam só o conteúdo, e um Voltar basta para sair. */
export function FolhaCategoria({
  ano,
  categoria,
  acento,
  liberada,
  anterior,
  proxima,
  aoTrocar,
  aoFechar,
}: {
  ano: number;
  categoria: CategoriaWrapped;
  acento: FamiliaAcento;
  /** Só edição liberada vira playlist; antes disso o pódio é só leitura. */
  liberada: boolean;
  anterior?: CategoriaWrapped;
  proxima?: CategoriaWrapped;
  aoTrocar: (c: CategoriaWrapped) => void;
  aoFechar: () => void;
}) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const moldura = useRef<HTMLDivElement>(null);
  // Com chaves: scrollTo devolve uma promessa nos navegadores novos, e o React a tomaria pela limpeza do efeito.
  useLayoutEffect(() => {
    moldura.current?.scrollTo(0, 0);
  }, [categoria.id]);

  // Tela cheia cobre o player: avisar faz ele subir de camada, e a tela abre espaço embaixo.
  const { currentTrack, registrarTelaCheia } = useEmpirePlayer();
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  const doPlayer = currentTrack ? espacoParaMiniPx(ALTURA_MINI_PLAYER_PX) : 0;

  if (typeof document === "undefined") return null;
  // No <body> e em z-140, como as outras páginas cheias do Beta: dentro da rota
  // ela abria por baixo da barra do topo, que escondia o Voltar e o título.
  return createPortal(
    <div
      ref={moldura}
      data-folha="wrapped-categoria"
      className="sobre-palco fixed inset-0 z-[140] overflow-y-auto overscroll-contain bg-wrapped-palco-fundo"
    >
      <Palco acento={acento} className="min-h-full">
        <div
          className="mx-auto max-w-3xl px-4"
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)",
            paddingBottom: `calc(env(safe-area-inset-bottom) + 1.5rem + ${doPlayer}px)`,
          }}
        >
          <ConteudoCategoria key={categoria.id} ano={ano} categoria={categoria} acento={acento} liberada={liberada} aoVoltar={() => fechar()} />
          {(anterior || proxima) && (
            <nav aria-label="Outras categorias" className="mt-8 grid grid-cols-2 gap-3">
              {[anterior, proxima].map((c, i) =>
                c ? (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      aoTrocar(c);
                    }}
                    className={cn("min-w-0 rounded-2xl bg-wrapped-texto/10 px-4 py-3 hover:bg-wrapped-texto/20", i ? "text-right" : "text-left")}
                  >
                    <span className={cn("flex items-center gap-1 text-xs font-bold text-wrapped-texto-fraco", i && "justify-end")}>
                      {i === 0 && <ArrowLeft className="size-3.5 shrink-0" />}
                      <span>{i ? "Próxima" : "Anterior"}</span>
                      {i === 1 && <ArrowRight className="size-3.5 shrink-0" />}
                    </span>
                    <span className="mt-1 block text-sm font-black leading-tight text-wrapped-texto [overflow-wrap:anywhere]">{c.rotulo}</span>
                  </button>
                ) : (
                  <span key={i} />
                ),
              )}
            </nav>
          )}
        </div>
      </Palco>
    </div>,
    document.body,
  );
}

function ConteudoCategoria({
  ano,
  categoria,
  acento,
  liberada,
  aoVoltar,
}: {
  ano: number;
  categoria: CategoriaWrapped;
  acento: FamiliaAcento;
  liberada: boolean;
  aoVoltar: () => void;
}) {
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

  return (
    <>
      {/* Os botões ficam sobre a aurora, com fundo próprio; o texto começa
          abaixo dela, que é onde ele se lê (ver Palco). */}
      <div className="flex h-11 items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            haptic.selection();
            aoVoltar();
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
    </>
  );
}
