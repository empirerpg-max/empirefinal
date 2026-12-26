// O Wrapped de um artista em tela cheia: uma cena por vez, tocar avança.
//
// As três formas vêm das cenas que o dono escolheu (docs/wrapped/referencias):
// a carta inclinada, a lista com as capas diminuindo de cima para baixo e o
// número gigante aceso. O roteiro (quais cenas, em que ordem e cor) mora em
// `src/lib/wrappedIndividual.ts`; aqui é só o desenho.
//
// Tudo é medido pela menor sobra da tela (cqw/cqh), para a cena caber inteira
// no celular pequeno e no computador: nada rola.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, Share2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { FolhaCompartilhar } from "@/components/Compartilhar/FolhaCompartilhar";
import { SmartImg } from "@/components/SmartImg";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useMovimento } from "@/hooks/useMovimento";
import type { DadosCartao, FormatoCartao } from "@/lib/compartilhar/cartao";
import { desenharCenaWrapped } from "@/lib/compartilhar/cenaWrapped";
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import { wrappedApi } from "@/lib/wrapped";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { espacoParaMiniPx } from "@/lib/player/sobreposicao";
import { cenasDoArtista, inicial, listaCheia, type AnoDoArtista as Ano, type Cena } from "@/lib/wrappedIndividual";
import { TEXTO_ACENTO, VAR_ACENTO, type FamiliaAcento } from "./acentos";
import { CartaWrapped, type MetricaCarta } from "./CartaWrapped";
import { Aurora } from "./Palco";

/** Uma coisa se move por vez: o título, depois a peça, depois o texto. */
function Entra({ passo, className, style, children }: { passo: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  const { reduzir } = useMovimento();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduzir ? { duration: 0.15 } : { duration: 0.55, delay: 0.08 + passo * 0.14, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Titulo({ acento, children }: { acento: FamiliaAcento; children: ReactNode }) {
  return (
    <Entra passo={0}>
      <h2
        className={cn("text-balance text-center font-black leading-[1.05] tracking-[-0.03em]", TEXTO_ACENTO[acento])}
        style={{ fontSize: "min(7.4cqw, 4.2cqh)" }}
      >
        {children}
      </h2>
    </Entra>
  );
}

/** `nome`: gente sem foto mostra a inicial, e não um círculo vazio. */
function Capa({ src, className, style, nome }: { src: string; className?: string; style?: CSSProperties; nome?: string }) {
  const vazia = (
    <div className="grid size-full place-items-center bg-wrapped-texto/10" style={{ containerType: "size" }}>
      {nome && (
        <span className="font-black text-wrapped-texto" style={{ fontSize: "42cqh" }}>
          {inicial(nome)}
        </span>
      )}
    </div>
  );
  return (
    <div className={cn("shrink-0 overflow-hidden", className)} style={style}>
      <SmartImg src={src} alt="" size={600} loading="eager" className="size-full object-cover" fallback={vazia} />
    </div>
  );
}

function Metricas({ acento, metricas }: { acento: FamiliaAcento; metricas: MetricaCarta[] }) {
  return (
    <div className="flex justify-center" style={{ gap: "min(8cqw, 5cqh)" }}>
      {metricas.map((m) => (
        <div key={m.rotulo} className="min-w-0 text-center">
          <p className="font-bold text-wrapped-texto-fraco" style={{ fontSize: "max(11px, min(3.1cqw, 1.7cqh))" }}>
            {m.rotulo}
          </p>
          <p
            className={cn("whitespace-nowrap font-black leading-tight tabular-nums", TEXTO_ACENTO[acento])}
            style={{ fontSize: "min(7.6cqw, 4cqh)" }}
          >
            {m.valor}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Da maior para a menor, coladas uma na outra, como na cena das músicas. */
const LADO_DA_CAPA = [24, 21.6, 19.4, 17.4, 15.6];

/** O número ocupa a largura: quanto menos letras, maior. */
function tamanhoDoNumero(n: string): string {
  const largura = n.length <= 3 ? 40 : n.length <= 5 ? 29 : n.length <= 7 ? 23 : 17;
  return `min(${largura}cqw, 24cqh)`;
}

function CenaDesenhada({ cena, ano, artista }: { cena: Cena; ano: number; artista: Ano }) {
  const { acento } = cena;
  switch (cena.tipo) {
    case "carta":
      return (
        <>
          <Titulo acento={acento}>Meu {ano} no Empire</Titulo>
          <Entra passo={1} className="mx-auto" style={{ width: "min(80cqw, 50cqh)", marginTop: "3.5cqh" }}>
            <CartaWrapped
              acento={acento}
              ano={ano}
              nome={artista.rotulo}
              colocacao={cena.aba}
              metricas={cena.metricas}
              foto={
                artista.foto && (
                  <SmartImg src={artista.foto} alt="" size={600} loading="eager" className="absolute inset-0 size-full object-cover" />
                )
              }
            />
          </Entra>
        </>
      );
    case "numero":
      return (
        <>
          <Titulo acento={acento}>{cena.titulo}</Titulo>
          <Entra passo={1}>
            <p
              className={cn("whitespace-nowrap text-center font-black leading-none tracking-[-0.055em] tabular-nums", TEXTO_ACENTO[acento])}
              style={{
                fontSize: tamanhoDoNumero(cena.numero),
                marginBlock: "2.6cqh",
                textShadow: `0 0 0.16em color-mix(in oklab, ${VAR_ACENTO[acento]} 55%, transparent), 0 0 0.5em color-mix(in oklab, ${VAR_ACENTO[acento]} 38%, transparent)`,
              }}
            >
              {cena.numero}
            </p>
          </Entra>
          <Entra passo={2}>
            <p
              className={cn("mx-auto max-w-[26ch] text-balance text-center font-medium leading-snug", TEXTO_ACENTO[acento])}
              style={{ fontSize: "min(4.6cqw, 2.7cqh)" }}
            >
              {cena.frase}
            </p>
          </Entra>
        </>
      );
    case "obra":
      return (
        <>
          <Titulo acento={acento}>{cena.titulo}</Titulo>
          <Entra passo={1} className="mx-auto" style={{ width: "min(66cqw, 38cqh)", marginBlock: "3.4cqh" }}>
            <Capa
              src={cena.capa}
              nome={cena.redonda ? cena.nome : undefined}
              className={cn("aspect-square w-full", cena.redonda ? "rounded-full" : "rounded-[3cqw]")}
              style={cena.redonda ? undefined : { transform: "rotate(-2.4deg)" }}
            />
          </Entra>
          <Entra passo={2} className="text-center">
            <p
              className="text-balance font-black leading-[1.05] tracking-[-0.03em] text-wrapped-texto [overflow-wrap:anywhere]"
              style={{ fontSize: cena.nome.length > 22 ? "min(6.4cqw, 3.4cqh)" : "min(9cqw, 4.8cqh)" }}
            >
              {cena.nome}
            </p>
            {cena.credito && (
              <p className="mt-1 text-wrapped-texto-fraco" style={{ fontSize: "min(4cqw, 2.2cqh)" }}>
                {cena.credito}
              </p>
            )}
          </Entra>
          <Entra passo={3} style={{ marginTop: "2.4cqh" }}>
            <Metricas acento={acento} metricas={cena.metricas} />
          </Entra>
        </>
      );
    case "lista":
      return (
        <>
          <Titulo acento={acento}>{cena.titulo}</Titulo>
          <ol style={{ marginTop: "3cqh" }}>
            {cena.linhas.map((l, i) => {
              // Com até três linhas sem número, a capa pode ser maior.
              const cheia = listaCheia(cena);
              const lado = `min(${LADO_DA_CAPA[i]! * (cheia ? 1 : 1.3)}cqw, ${LADO_DA_CAPA[i]! * (cheia ? 0.55 : 0.7)}cqh)`;
              return (
                <li key={`${i}-${l.titulo}`}>
                  <Entra passo={1 + i * 0.6} className="flex items-center">
                    {cena.numerada && (
                      <span
                        className={cn("shrink-0 text-center font-medium tabular-nums", TEXTO_ACENTO[acento])}
                        style={{ width: "8cqw", fontSize: "min(5cqw, 2.8cqh)" }}
                      >
                        {i + 1}
                      </span>
                    )}
                    <Capa src={l.capa} nome={cena.redonda ? l.titulo : undefined} className={cena.redonda ? "rounded-full" : undefined} style={{ width: lado, height: lado }} />
                    <div className="min-w-0 flex-1" style={{ paddingLeft: "3.4cqw" }}>
                      <p
                        className={cn("line-clamp-3 font-black leading-[1.1] tracking-[-0.02em] [overflow-wrap:anywhere]", TEXTO_ACENTO[acento])}
                        style={{ fontSize: `min(${5.4 - i * 0.25}cqw, 3cqh)` }}
                      >
                        {l.titulo}
                      </p>
                      <p className="mt-0.5 leading-tight text-wrapped-texto-fraco" style={{ fontSize: "max(12px, min(3.5cqw, 2cqh))" }}>
                        {l.nota}
                      </p>
                    </div>
                  </Entra>
                </li>
              );
            })}
          </ol>
        </>
      );
    case "resumo":
      return (
        <>
          <Titulo acento={acento}>{cena.titulo}</Titulo>
          <Entra passo={1} className="mx-auto" style={{ width: "min(46cqw, 25cqh)", marginBlock: "2.6cqh" }}>
            <Capa src={cena.capa} className="aspect-square w-full rounded-[3cqw]" />
          </Entra>
          <Entra passo={2} className="flex" style={{ gap: "5cqw" }}>
            {cena.colunas.map((c) => (
              <div key={c.titulo} className="min-w-0 flex-1">
                <p className="font-bold text-wrapped-texto-fraco" style={{ fontSize: "max(11px, min(3.1cqw, 1.7cqh))" }}>
                  {c.titulo}
                </p>
                <ol style={{ marginTop: "0.6cqh" }}>
                  {c.linhas.map((l, i) => (
                    <li
                      key={`${i}-${l}`}
                      className={cn("flex font-black leading-[1.15] tracking-[-0.01em]", TEXTO_ACENTO[acento])}
                      style={{ gap: "1.6cqw", paddingBlock: "0.42cqh", fontSize: "max(12px, min(3.9cqw, 2.1cqh))" }}
                    >
                      <span className="shrink-0 font-medium tabular-nums">{i + 1}</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{l}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </Entra>
          <Entra passo={3} className="flex justify-between border-t border-wrapped-linha" style={{ gap: "3cqw", marginTop: "2cqh", paddingTop: "1.6cqh" }}>
            {cena.metricas.map((m) => (
              <div key={m.rotulo} className="min-w-0">
                <p className="font-bold leading-tight text-wrapped-texto-fraco" style={{ fontSize: "max(11px, min(2.9cqw, 1.6cqh))" }}>
                  {m.rotulo}
                </p>
                <p className={cn("whitespace-nowrap font-black leading-tight tabular-nums", TEXTO_ACENTO[acento])} style={{ fontSize: "min(6cqw, 3.2cqh)" }}>
                  {m.valor}
                </p>
              </div>
            ))}
          </Entra>
        </>
      );
    case "colocacoes":
      return (
        <>
          <Titulo acento={acento}>{cena.titulo}</Titulo>
          <ol style={{ marginTop: "2.6cqh" }}>
            {cena.linhas.map((l, i) => (
              <li key={l.rotulo}>
                <Entra
                  passo={1 + i * 0.6}
                  className={cn("flex items-center", i > 0 && "border-t border-wrapped-linha")}
                  style={{ gap: "4cqw", paddingBlock: "1.15cqh" }}
                >
                  <span
                    className={cn("shrink-0 text-right font-black leading-none tracking-[-0.05em] tabular-nums", TEXTO_ACENTO[acento])}
                    style={{ width: "19cqw", fontSize: "min(10.5cqw, 5.4cqh)" }}
                  >
                    {l.pos}º
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black leading-tight text-wrapped-texto" style={{ fontSize: "min(4.3cqw, 2.4cqh)" }}>
                      {l.rotulo}
                    </span>
                    {l.recorte && (
                      <span className="block text-wrapped-texto-fraco" style={{ fontSize: "max(12px, min(3.4cqw, 1.9cqh))" }}>
                        {l.recorte}
                      </span>
                    )}
                  </span>
                </Entra>
              </li>
            ))}
          </ol>
        </>
      );
  }
}

export function AnoDoArtista({ ano, chave, aoFechar }: { ano: number; chave: string; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const [dados, setDados] = useState<Ano | null>(null);
  const [dono, setDono] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [cartao, setCartao] = useState<{ dados: DadosCartao; cena: Cena } | null>(null);
  const toque = useRef<number | null>(null);
  const cenas = dados ? cenasDoArtista(dados, ano) : [];
  const cena = cenas[i];
  const total = cenas.length;

  useEffect(() => {
    let vivo = true;
    wrappedApi.artista(ano, chave).then(
      (r) => {
        if (!vivo) return;
        setDono(r.dono ? (r.perfil ?? r.artista.rotulo) : null);
        setDados(r.artista);
      },
      (e: Error) => vivo && setErro(e.message),
    );
    return () => {
      vivo = false;
    };
  }, [ano, chave]);

  const andar = useCallback(
    (passo: 1 | -1) => {
      if (!total) return;
      haptic.selection();
      setI((n) => Math.max(0, Math.min(total - 1, n + passo)));
    },
    [total],
  );

  const desenhar = useCallback(
    async (_: DadosCartao, formato: FormatoCartao, canvas: HTMLCanvasElement) =>
      !!cartao && !!dados && desenharCenaWrapped({ cena: cartao.cena, ano, artista: dados.rotulo, foto: dados.foto }, formato, canvas),
    [cartao, dados, ano],
  );

  useEffect(() => {
    // Com a folha de compartilhar aberta, o teclado é dela.
    if (cartao) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") andar(1);
      else if (e.key === "ArrowLeft") andar(-1);
      else if (e.key === "Escape") fechar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [andar, fechar, cartao]);

  // Tela cheia cobre o player: avisar faz ele subir de camada, e a tela abre espaço embaixo.
  const { currentTrack, registrarTelaCheia } = useEmpirePlayer();
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  const doPlayer = currentTrack ? espacoParaMiniPx(ALTURA_MINI_PLAYER_PX) : 0;

  if (typeof document === "undefined") return null;
  return createPortal(
    <section
      data-folha="wrapped-artista"
      aria-label={dados ? `O ${ano} de ${dados.rotulo}` : "Wrapped do artista"}
      className="fixed inset-0 z-[140] flex justify-center bg-wrapped-palco-fundo"
    >
      <div
        className="relative flex h-full w-full max-w-[30rem] flex-col overflow-hidden bg-wrapped-palco"
        onTouchStart={(e) => (toque.current = e.touches[0]!.clientX)}
        onTouchEnd={(e) => {
          const andou = e.changedTouches[0]!.clientX - (toque.current ?? 0);
          if (Math.abs(andou) <= 48) return;
          // Sem isto o arrasto ainda vira toque no botão e pula duas cenas.
          e.preventDefault();
          andar(andou < 0 ? 1 : -1);
        }}
      >
        {cena && <Aurora key={cena.acento} acento={cena.acento} altura={cena.tipo === "carta" ? "17%" : "24%"} />}

        <header
          className="relative z-20 flex shrink-0 flex-col gap-2 px-4"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.6rem)" }}
        >
          <div className="flex gap-1" aria-hidden>
            {cenas.map((c, n) => (
              <span
                key={c.id}
                className={cn("h-[3px] flex-1 rounded-full transition-colors duration-300", n <= i ? "bg-wrapped-texto" : "bg-wrapped-texto/35")}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2">
            {/* Só quem é dono do artista compartilha o ano dele (dono do app, 26/12). */}
            {cena && dados && dono && (
              <button
                type="button"
                aria-label="Compartilhar esta tela"
                onClick={() => {
                  haptic.selection();
                  setCartao({ dados: { titulo: `wrapped ${ano} ${dados.rotulo} ${cena.id}`, artista: dados.rotulo }, cena });
                }}
                className="grid size-11 place-items-center rounded-full bg-wrapped-palco/70 text-wrapped-texto backdrop-blur-sm"
              >
                <Share2 className="size-5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Fechar"
              onClick={() => {
                haptic.selection();
                fechar();
              }}
              className="grid size-11 place-items-center rounded-full bg-wrapped-palco/70 text-wrapped-texto backdrop-blur-sm"
            >
              <X className="size-5" />
            </button>
          </div>
        </header>

        {/* Metade direita avança, metade esquerda volta. */}
        {total > 1 && (
          <div className="absolute inset-0 z-10 flex">
            <button type="button" aria-label="Cena anterior" disabled={i === 0} onClick={() => andar(-1)} className="h-full w-1/3 outline-none" />
            <button type="button" aria-label="Próxima cena" disabled={i === total - 1} onClick={() => andar(1)} className="h-full flex-1 outline-none" />
          </div>
        )}

        <div className="relative min-h-0 flex-1 [container-type:size]">
          {erro && <p className="grid h-full place-items-center px-8 text-center text-sm text-wrapped-coral">{erro}</p>}
          {!erro && !dados && (
            <div className="grid h-full place-items-center text-wrapped-texto-fraco">
              <Loader2 className="size-5 animate-spin" aria-label="Carregando" />
            </div>
          )}
          <AnimatePresence mode="wait" initial={false}>
            {cena && dados && (
              <motion.div
                key={cena.id}
                aria-live="polite"
                data-cena={cena.id}
                className="flex h-full flex-col justify-center px-[6cqw]"
                exit={{ opacity: 0, transition: { duration: 0.16 } }}
              >
                <CenaDesenhada cena={cena} ano={ano} artista={dados} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {cena && dados && (
          <footer
            className={cn("relative flex shrink-0 items-center justify-between gap-4 px-5 pt-3 text-xs font-black", TEXTO_ACENTO[cena.acento])}
            style={{ paddingBottom: `calc(env(safe-area-inset-bottom) + 1.1rem + ${doPlayer}px)` }}
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{dados.rotulo}</span>
            <span className="shrink-0">Wrapped Empire {ano}</span>
          </footer>
        )}
      </div>
      <FolhaCompartilhar
        dados={cartao?.dados ?? null}
        link="/empire-play/wrapped"
        postarComo={dono ?? undefined}
        aoFechar={() => setCartao(null)}
        desenhar={desenhar}
        sobreCamadas
      />
    </section>,
    document.body,
  );
}
