import { memo, useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import type { EnqueteTV } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { textoVencedor } from "@/components/EmpireTV/EnquetesPanel";
import { useArrastarParaResponder } from "@/hooks/useArrastarParaResponder";
import { CLASSE_TOQUE, MOLA } from "@/lib/movimento";
import {
  ENQRES_PREFIX,
  GIF_PREFIX,
  VIDEO_GIF_PREFIX,
  type Citacao,
  type MensagemChat,
  type PapelChat,
} from "@/lib/tv/chatBeta";

/** Arrastar a linha para a esquerda além disto responde (brief da Task 10). */
export const LIMITE_RESPONDER_PX = 56;

/**
 * Ações de uma linha. O `ChatBeta` passa SEMPRE o mesmo objeto (que chama a
 * versão mais recente de cada função): a linha (memo) só desenha de novo
 * quando a própria mensagem muda, não a cada mensagem que chega.
 */
export type AcoesLinhaChat = {
  responder: (m: MensagemChat) => void;
  menu: (m: MensagemChat, pos: { x: number; y: number }) => void;
  irPara: (id: string) => void;
  abrirRedCarpet: (postId: string, nomePrograma?: string) => void;
  abrirEnquete: (id: string) => void;
};

/** Peças do desenho de hoje (vêm de `src/routes/tv.tsx` por `PecasSala`). */
export type PecasLinhaChat = {
  LazyGifVideo: ComponentType<{ src: string }>;
  textoFormatado: (t: string) => ReactNode;
  corDoNome: (nome: string) => string;
};

/** Pílula das chegadas e avisos (protótipo `.tvArr`): fúcsia, centralizada; alvo de 44 px sem mudar o desenho. */
const CLASSE_PILULA_AVISO = `relative inline-flex min-h-[32px] max-w-[calc(100%-32px)] min-w-0 items-center rounded-full border border-fuchsia-500/35 bg-fuchsia-500/12 px-3 py-1 text-[11.5px] text-fuchsia-300 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] ${CLASSE_TOQUE}`;

/** Separador de horário (protótipo `.tvDay`). */
export const SeparadorChat = memo(function SeparadorChat({ rotulo }: { rotulo: string }) {
  return (
    <p className="my-1.5 text-center" data-chat-separador="">
      <span className="rounded-full bg-superficie-1 px-2.5 py-[3px] text-[11px] text-texto-secundario">
        {rotulo}
      </span>
    </p>
  );
});

/** "✨ Fulano chegou ao Red Carpet do …": abre o look na folha Red Carpet. */
export const ChegadaRedCarpet = memo(function ChegadaRedCarpet({
  nome,
  postId,
  programa,
  acoes,
}: {
  nome: string;
  postId: string;
  programa: string;
  acoes: AcoesLinhaChat;
}) {
  return (
    <p className="my-1.5 flex justify-center px-0" data-chat-redcarpet="">
      <button
        type="button"
        onClick={() => acoes.abrirRedCarpet(postId, programa || undefined)}
        className={CLASSE_PILULA_AVISO}
      >
        <span className="block min-w-0 truncate">
          <span aria-hidden="true">✨ </span>
          <b className="text-foreground">{nome}</b> chegou ao {programa || "Programa"}
        </span>
      </button>
    </p>
  );
});

/** Aviso de enquete (só do bot e de enquete conhecida): abre a folha Enquetes com ela em destaque. */
export const AvisoEnquete = memo(function AvisoEnquete({
  m,
  enq,
  acoes,
}: {
  m: MensagemChat;
  enq: EnqueteTV;
  acoes: AcoesLinhaChat;
}) {
  const fechou = m.text.startsWith(ENQRES_PREFIX);
  return (
    <p className="my-1.5 flex justify-center" data-chat-enquete={enq.id}>
      <button
        type="button"
        onClick={() => acoes.abrirEnquete(enq.id)}
        className={`${CLASSE_PILULA_AVISO} py-1.5`}
      >
        <span className="block min-w-0 truncate">
          {fechou ? (
            enq.aberta ? (
              <>🏁 Enquete encerrada · Ver resultado</>
            ) : (
              <>
                🏁 Enquete encerrada: <b className="text-foreground">{textoVencedor(enq)}</b> · Ver
                resultado
              </>
            )
          ) : (
            <>
              📊 Enquete aberta: <b className="text-foreground">{enq.pergunta}</b> · Votar
            </>
          )}
        </span>
      </button>
    </p>
  );
});

/** Outro aviso do sistema (protótipo `.tvSys`): pílula verde centralizada. */
export const AvisoSistema = memo(function AvisoSistema({ texto }: { texto: string }) {
  return (
    <p className="my-1.5 text-center" data-chat-sistema="">
      <span className="inline-block max-w-[calc(100%-32px)] rounded-xl bg-alta/15 px-2.5 py-[3px] text-[11px] font-bold leading-[1.35] text-foreground">
        {texto}
      </span>
    </p>
  );
});

type PropsLinha = {
  m: MensagemChat;
  citacao: Citacao | null;
  papel: PapelChat;
  acoes: AcoesLinhaChat;
  pecas: PecasLinhaChat;
};

function LinhaChatBetaBase({ m, citacao, papel, acoes, pecas }: PropsLinha) {
  // Gesto que respondeu ou abriu o menu "consome" o clique que vem logo depois
  // (ex.: segurar em cima da citação não pula também até a mensagem citada).
  const gestoEm = useRef(0);
  // Toque que abriu o menu: ao soltar, cancela o "clique fantasma" do toque,
  // que cairia em cima da folha recém-aberta (fundo ou botão) e a fecharia.
  const menuNesteToque = useRef(false);
  const g = useArrastarParaResponder(
    () => {
      gestoEm.current = Date.now();
      acoes.responder(m);
    },
    (pos) => {
      gestoEm.current = Date.now();
      menuNesteToque.current = true;
      acoes.menu(m, pos);
    },
    LIMITE_RESPONDER_PX,
  );
  const x = useMotionValue(0);
  const reduzir = useReducedMotion() ?? false;
  // Durante o arrasto a linha segue o dedo; ao soltar volta pela MOLA (sem quique).
  useEffect(() => {
    if (g.ativo) {
      x.set(g.deslocamento);
      return;
    }
    if (reduzir || x.get() === 0) {
      x.set(0);
      return;
    }
    const a = animate(x, 0, MOLA);
    return () => a.stop();
  }, [g.ativo, g.deslocamento, reduzir, x]);

  // Equipe em âmbar; usuário na cor do nome de hoje (a Task 11 pluga aqui a cor escolhida).
  const corNome = papel === "equipe" ? "text-amber-500" : pecas.corDoNome(m.user);
  const ehMidia = m.text.startsWith(GIF_PREFIX) || m.text.startsWith(VIDEO_GIF_PREFIX);
  const nome = (
    <b className={`mr-0.5 font-extrabold ${corNome}`}>
      {m.user}
      {papel === "equipe" && (
        <>
          {" "}
          <i className="rounded-full bg-amber-500 px-1.5 py-px align-[1px] text-[10px] font-extrabold not-italic text-[#111]">
            equipe
          </i>
        </>
      )}
    </b>
  );

  return (
    <div
      id={`tvmsg-${m.id}`}
      data-chat-msg={m.id}
      data-papel={papel}
      {...g.handlers}
      onTouchStart={() => {
        menuNesteToque.current = false;
      }}
      onTouchEnd={(e) => {
        if (menuNesteToque.current && e.cancelable) e.preventDefault();
        menuNesteToque.current = false;
      }}
      onClickCapture={(e) => {
        if (Date.now() - gestoEm.current < 600) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      style={g.style}
      className={`overflow-x-clip rounded-lg ${m.pending ? "opacity-50" : ""}`}
    >
      <motion.div
        style={{ x }}
        className="flex w-full items-start gap-2 px-3 py-1 text-left text-[14px] leading-[1.35] active:bg-superficie-1"
      >
        <span className="mt-px grid size-6 shrink-0 place-items-center overflow-hidden rounded-full bg-muted">
          {m.userPhoto ? (
            <SmartImg
              src={m.userPhoto}
              alt=""
              className="h-full w-full object-cover"
              fallback={
                <span className={`text-[9px] font-black ${corNome}`}>
                  {m.user.slice(0, 1).toUpperCase()}
                </span>
              }
            />
          ) : (
            <span className={`text-[9px] font-black ${corNome}`}>
              {m.user.slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {citacao && (
            <button
              type="button"
              onClick={() => citacao.id && acoes.irPara(citacao.id)}
              // Alvo de 44 px sem mudar o desenho (a citação tem ~16 px): ::after
              // 4 px acima (até o topo da PRÓPRIA linha, nunca sobre a mensagem de
              // cima) e 24 px abaixo (sobre o nome, ainda dentro da linha). Com
              // `data-arrastavel`, arrastar/segurar a partir daqui continua valendo
              // para esta mensagem. O corte "…" fica no span (o overflow do botão
              // cortaria o ::after).
              data-arrastavel=""
              className="relative mb-0.5 block w-full min-w-0 border-l-2 border-destaque pl-2 text-left text-[12px] text-texto-secundario after:absolute after:inset-x-0 after:-top-1 after:-bottom-[24px] after:content-['']"
            >
              <span className="block truncate">
                {citacao.nome ? `${citacao.nome}: ` : ""}
                {citacao.texto}
              </span>
            </button>
          )}
          {ehMidia ? (
            <>
              {nome}
              <span className="mt-0.5 block min-h-[96px] min-w-[96px] max-w-[180px] overflow-hidden rounded-2xl bg-muted/40">
                {m.text.startsWith(VIDEO_GIF_PREFIX) ? (
                  <pecas.LazyGifVideo src={m.text.slice(VIDEO_GIF_PREFIX.length)} />
                ) : (
                  <img
                    src={m.text.slice(GIF_PREFIX.length)}
                    alt="GIF"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="block h-auto w-full"
                  />
                )}
              </span>
            </>
          ) : (
            <>
              {nome} {pecas.textoFormatado(m.text)}
            </>
          )}
        </span>
      </motion.div>
    </div>
  );
}

/** Linha de mensagem do chat compacto (protótipo `.tvMsg`): nome e texto na mesma linha, cor do papel. */
export const LinhaChatBeta = memo(
  LinhaChatBetaBase,
  // A citação vem da própria mensagem (`reply_to`): basta comparar a mensagem.
  (a, b) => a.m === b.m && a.papel === b.papel && a.acoes === b.acoes && a.pecas === b.pecas,
);
