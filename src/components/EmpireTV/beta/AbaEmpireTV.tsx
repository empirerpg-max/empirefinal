import { useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { api, driveImg, resolveImg, type GrupoGaleriaRedCarpet, type ProgramaTV, type RedCarpetPost } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { opcoesConsulta } from "@/lib/consultas";
import { agoraServidor } from "@/lib/relogio";
import { ATRIBUTO_ROLAGEM_TELA } from "@/lib/casca/abas";
import { formatarEspectadores } from "@/lib/inicio/aoVivo";
import { textoProximo, type SalaAtual } from "@/lib/tv/salaFixa";
import { programaLembravel, quandoPrograma } from "@/lib/tv/lembretes";
import { LoadErrorState } from "@/components/LoadErrorState";
import { ScrollRow } from "@/components/ScrollRow";
import { Folha } from "@/components/Beta/Folha";
import { Secao } from "@/components/Inicio/Secao";
import { degradeDe } from "@/components/Inicio/Prateleira";
import { RedCarpetCarouselBeta } from "./RedCarpetCarouselBeta";
import { CalendarioTV, EsqueletoCalendarioTV } from "./CalendarioTV";
import { SinoLembrar } from "./SinoLembrar";

/** Fundo do cartão do alto sem capa (protótipo `liveCard()`). */
const FUNDO_CARTAO = "radial-gradient(120% 90% at 85% 0%,#f43f5e 0%,transparent 55%),linear-gradient(160deg,#4c1d95,#0b1024)";
/** Mesmo cartão sem nada no ar: sem o vermelho do "ao vivo". */
const FUNDO_CARTAO_FORA = "radial-gradient(120% 90% at 85% 0%,#7c3aed 0%,transparent 55%),linear-gradient(160deg,#312e81,#0b1024)";

export const CHAVE_GALERIA_RED_CARPET = ["tv", "red-carpet", "galeria"] as const;

type Props = {
  programas: ProgramaTV[];
  sala: SalaAtual | null;
  /** Programa que a sala fixa mostra agora (no ar ou o próximo). */
  programaSala: ProgramaTV | null;
  carregando: boolean;
  /** A grade não respondeu e não há nada para mostrar. */
  erro: boolean;
  onTentarDeNovo: () => void;
  /** Abre a sala fixa (`?sala=ao-vivo`, empurra a entrada). */
  onEntrar: () => void;
};

/**
 * Aba Início › Empire TV do Beta (fase 1d, G6): no alto a sala fixa (capa,
 * "Ao vivo", nome, "N assistindo" e Entrar na sala; sem nada no ar, "Próximo:
 * …"), o calendário só de visualização e o Red Carpet guardado, por programa.
 * Tocar numa foto abre o carrossel numa `Folha` (voltar fecha só ela).
 */
export function AbaEmpireTV({ programas, sala, programaSala, carregando, erro, onTentarDeNovo, onEntrar }: Props) {
  const semDados = programas.length === 0;
  return (
    <div className="h-full overflow-y-auto overscroll-contain pb-8" data-aba-empire-tv="" {...{ [ATRIBUTO_ROLAGEM_TELA]: "" }}>
      {carregando && semDados ? (
        <div aria-hidden="true" data-esqueleto-tv="">
          <div className="mx-4 h-[200px] animate-pulse rounded-[24px] bg-superficie-1" />
          <div className="mx-4 mb-3.5 mt-[22px] h-5 w-32 animate-pulse rounded bg-superficie-1" />
          <EsqueletoCalendarioTV />
        </div>
      ) : erro && semDados ? (
        <div className="mx-4" data-erro-tv="">
          <LoadErrorState onRetry={onTentarDeNovo} />
        </div>
      ) : (
        <>
          <CartaoSala programa={programaSala} programas={programas} sala={sala} onEntrar={onEntrar} />
          <Secao titulo="Calendário">
            <CalendarioTV programas={programas} sala={sala} agora={Math.floor(agoraServidor() / 60_000) * 60_000} />
          </Secao>
        </>
      )}
      <GaleriaRedCarpet />
    </div>
  );
}

function CartaoSala({ programa, programas, sala, onEntrar }: { programa: ProgramaTV | null; programas: ProgramaTV[]; sala: SalaAtual | null; onEntrar: () => void }) {
  // "No ar" só pela sala (Início real sem Término, decidido pelo servidor): nunca o
  // `ao_vivo` da linha da grade nem o canal da Kick ligado.
  const noAr = !!programa && !!sala?.aoVivo && sala.programaId === String(programa.id);
  // Sino: o programa pelo segmento mais cedo do mesmo id, e só se ainda não começou (mesma regra do servidor).
  const paraLembrar = programa && !noAr ? programaLembravel(programas, String(programa.id), agoraServidor()) : null;
  const capa = programa?.cover ? resolveImg(programa.cover) : undefined;
  const [capaFalhou, setCapaFalhou] = useState(false);
  const comCapa = !!capa && !capaFalhou;
  const apoio = !programa
    ? "Nada no ar agora"
    : noAr
      ? `${formatarEspectadores(programa.espectadores || 0)} assistindo · chat aberto`
      : sala?.proximo
        ? textoProximo(sala.proximo)
        : "Chat aberto";
  return (
    <section
      aria-label="Sala da Empire TV"
      data-cartao-sala={noAr ? "ao-vivo" : programa ? "proximo" : "vazio"}
      className="relative mx-4 flex h-[200px] min-w-0 flex-col justify-end overflow-hidden rounded-[24px] p-4 text-texto-sobre-midia"
      style={{ background: noAr ? FUNDO_CARTAO : FUNDO_CARTAO_FORA }}
    >
      {comCapa && (
        <>
          <img
            src={capa}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setCapaFalhou(true)}
            className="absolute inset-0 size-full object-cover"
          />
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-veu-80 via-veu-35 to-veu-10" />
        </>
      )}
      {/* Sininho "Lembrar" (G7): só no "Próximo:" e só se ainda não começou; no ar não há o que lembrar. */}
      {paraLembrar && (
        <SinoLembrar
          variante="cartao"
          className="absolute right-3 top-3"
          programa={{ id: String(paraLembrar.id), titulo: paraLembrar.titulo, quando: quandoPrograma(paraLembrar.data, paraLembrar.horario, agoraServidor()) }}
        />
      )}
      <div className="relative flex min-w-0 flex-col">
        {noAr ? (
          <span className="inline-flex items-center gap-[5px] self-start rounded-full bg-ao-vivo px-2 py-[3px] text-[10.5px] font-extrabold uppercase tracking-[0.04em]">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-white animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none" />
            Ao vivo · Empire TV
          </span>
        ) : (
          <span className="self-start rounded-full bg-veu-35 px-2 py-[3px] text-[10.5px] font-extrabold uppercase tracking-[0.04em]">Empire TV</span>
        )}
        <h4 className="mb-0.5 mt-1.5 line-clamp-2 break-words text-[22px] font-black italic leading-none tracking-[-0.03em]">
          {programa?.titulo || "Empire TV"}
        </h4>
        <span className="truncate text-[12.5px] opacity-85" data-apoio-sala="">
          {apoio}
        </span>
        {programa && (
          <div className="mt-2.5 flex min-w-0 gap-2">
            {/* 40 px visíveis (protótipo `.btn`), alvo de 44. */}
            <button
              type="button"
              onClick={() => {
                haptic.light();
                onEntrar();
              }}
              className={`grid h-11 min-w-0 place-items-center ${CLASSE_TOQUE}`}
            >
              <span className="inline-flex h-10 min-w-0 items-center gap-1.5 rounded-full bg-destaque px-4 text-[13.5px] font-extrabold text-sobre-destaque-2">
                <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                <span className="truncate">Entrar na sala</span>
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Miniatura do Drive por cima do degradê de reserva (se a foto não carregar, fica o degradê). */
function fundoDaFoto(p: RedCarpetPost): string {
  const mini = driveImg(p.fotos[0], 400);
  return mini ? `url("${mini.replace(/"/g, "%22")}"), ${degradeDe(p.artista)}` : degradeDe(p.artista);
}

/** "DD/MM/AAAA" → "DD/MM". */
const diaCurto = (data: string) => data.match(/^(\d{1,2}\/\d{1,2})/)?.[1] ?? data;

function GaleriaRedCarpet() {
  const q = useQuery({
    queryKey: CHAVE_GALERIA_RED_CARPET,
    queryFn: () => api.listarGaleriaRedCarpet(),
    ...opcoesConsulta("catalogo"),
    retry: false,
  });
  const [aberto, setAberto] = useState<{ post: RedCarpetPost; grupo: GrupoGaleriaRedCarpet } | null>(null);
  const [origem, setOrigem] = useState<{ x: number; y: number } | null>(null);
  const abrir = (ev: MouseEvent<HTMLButtonElement>, post: RedCarpetPost, grupo: GrupoGaleriaRedCarpet) => {
    haptic.selection();
    const r = ev.currentTarget.getBoundingClientRect();
    setOrigem({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setAberto({ post, grupo });
  };
  return (
    <Secao titulo="Red Carpet">
      <div data-galeria-rc={q.isPending ? "carregando" : q.isError ? "erro" : (q.data?.length ?? 0) > 0 ? "ok" : "vazio"}>
        {q.isPending ? (
          <div aria-hidden="true" className="flex gap-3 overflow-hidden px-4">
            {[0, 1, 2].map((k) => (
              <div key={k} className="aspect-[4/5] w-[140px] shrink-0 animate-pulse rounded-[18px] bg-superficie-1" />
            ))}
          </div>
        ) : q.isError ? (
          <div className="mx-4">
            <LoadErrorState compacto onRetry={() => void q.refetch()} />
          </div>
        ) : !q.data?.length ? (
          <p className="mx-4 text-[13px] text-texto-secundario">Nenhum Red Carpet guardado ainda</p>
        ) : (
          <div className="space-y-4">
            {q.data.map((g) => (
              <div key={g.programaId} data-grupo-rc={g.programaId}>
                <p className="mx-4 mb-2 flex min-w-0 items-baseline gap-1.5 text-[13px]">
                  <b className="min-w-0 truncate font-bold">{g.titulo}</b>
                  {g.data && <span className="shrink-0 text-texto-secundario">· {diaCurto(g.data)}</span>}
                </p>
                <ScrollRow rotulo={`Red Carpet: ${g.titulo}`} setas="largo">
                  {g.posts.map((p, i) => (
                    <div
                      key={p.id}
                      data-scroll-item={p.id}
                      className={`shrink-0 pb-1 ${i === 0 ? "pl-4" : ""} ${i === g.posts.length - 1 ? "pr-4" : "pr-3"}`}
                    >
                      <button
                        type="button"
                        onClick={(ev) => abrir(ev, p, g)}
                        aria-label={`Ver o look de ${p.artista}`}
                        data-foto-rc={p.id}
                        className={`block w-[140px] min-w-0 text-left min-[700px]:w-[170px] min-[1000px]:w-[190px] ${CLASSE_TOQUE}`}
                      >
                        {/* Fundo (não <img>): sem o selo "Visual Look Up" do Safari, como no RedCarpetCarousel. */}
                        <span
                          aria-hidden="true"
                          className="block aspect-[4/5] w-full rounded-[18px] bg-superficie-1 bg-cover bg-center"
                          style={{ backgroundImage: fundoDaFoto(p) }}
                        />
                        <b className="mt-[7px] block truncate px-0.5 text-[13px] font-bold">{p.artista}</b>
                        {p.fotos.length > 1 && <small className="block truncate px-0.5 text-xs text-texto-secundario">{p.fotos.length} fotos</small>}
                      </button>
                    </div>
                  ))}
                </ScrollRow>
              </div>
            ))}
          </div>
        )}
      </div>
      <Folha
        aberto={!!aberto}
        titulo={aberto?.post.artista || "Red Carpet"}
        aoFechar={() => setAberto(null)}
        movimento="beta"
        origem={origem}
        arrastavel
        larga
        classeTitulo="text-[17px]"
      >
        {() =>
          aberto && (
            <div data-folha-rc="">
              <div className="-mx-4 overflow-hidden">
                <RedCarpetCarouselBeta fotos={aberto.post.fotos} />
              </div>
              <p className="mt-3 truncate text-[12.5px] text-texto-secundario">
                {aberto.grupo.titulo}
                {aberto.grupo.data ? ` · ${diaCurto(aberto.grupo.data)}` : ""}
              </p>
              {aberto.post.legenda && <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px]">{aberto.post.legenda}</p>}
            </div>
          )
        }
      </Folha>
    </Secao>
  );
}
