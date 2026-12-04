import { memo, useRef } from "react";
import { motion } from "motion/react";
import { Reply, Sparkles } from "lucide-react";
import type { EnqueteTV } from "@/lib/api";
import type { MensagemChat, PapelChat } from "@/lib/tv/chatBeta";
import { GIF_PREFIX, VIDEO_GIF_PREFIX, ehMidiaChat } from "@/lib/tv/chatTexto";
import { CLASSE_TOQUE, MOLA } from "@/lib/movimento";
import { useArrastarParaResponder } from "@/hooks/useArrastarParaResponder";
import { SmartImg } from "@/components/SmartImg";
import { LazyGifVideo, renderFormattedText } from "@/components/EmpireTV/ChatPecas";
import { textoVencedor } from "@/components/EmpireTV/EnquetesPanel";

// Linhas do chat compacto da sala do Beta (protótipo `.tvMsg`, `.tvDay`,
// `.tvSys`, `.tvArr`). Todas memoizadas: o ChatBeta passa SEMPRE o mesmo
// objeto `acoes` e, por linha, só valores que mudam com a própria mensagem —
// uma mensagem nova não faz as outras rodarem de novo.

/** Arrastar a linha para a esquerda além disto responde (spec: > 56 px). */
export const LIMITE_ARRASTAR_PX = 56;

/** Segurar a citação por isto ou mais não pula para a mensagem citada. */
const TOQUE_LONGO_CITACAO_MS = 450;

export type AcoesLinhaChat = {
  responder: (m: MensagemChat) => void;
  menu: (m: MensagemChat, pos: { x: number; y: number }) => void;
  irPara: (id: string) => void;
  abrirRedCarpet: (postId: string, nomePrograma?: string) => void;
  abrirEnquete: (id: string) => void;
  /** Tocar num chip de reação: alterna a minha reação com aquele emoji. */
  reagir: (m: MensagemChat, emoji: string) => void;
};

export type ReacaoLinha = { emoji: string; total: number; minha: boolean };

/** Pílula centralizada (protótipo `.tvDay span`): base do separador e dos avisos. */
const PILULA = "inline-block rounded-full px-2.5 py-[3px] text-[11px]";
/** Aviso clicável (protótipo `.tvArr`): a pílula fica dentro de uma área de toque de 44 px. */
export const CLASSE_AVISO =
  "relative inline-flex min-h-11 max-w-[calc(100%-2rem)] min-w-0 items-center active:scale-95 transition";
const PILULA_AVISO =
  "block min-w-0 truncate rounded-full border border-aviso-chat/[0.35] bg-aviso-chat/[0.12] px-3 py-1 text-[11.5px] text-aviso-chat-texto";

export const SeparadorChat = memo(function SeparadorChat({ rotulo }: { rotulo: string }) {
  return (
    <p className="my-1.5 text-center" data-separador-chat="">
      <span className={`${PILULA} bg-folha text-texto-secundario`}>{rotulo}</span>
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
    <p className="my-0.5 flex justify-center px-3">
      <button
        type="button"
        onClick={() => acoes.abrirRedCarpet(postId, programa)}
        className={CLASSE_AVISO}
      >
        <span className={`${PILULA_AVISO} flex items-center gap-1`}>
          <Sparkles className="size-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">
            <b className="text-foreground">{nome}</b> chegou ao {programa || "Programa"}
          </span>
        </span>
      </button>
    </p>
  );
});

/** Aviso de enquete em uma linha (protótipo `pollAviso`): abre a folha Enquetes. */
export const AvisoEnquete = memo(function AvisoEnquete({
  enq,
  fechou,
  acoes,
}: {
  enq: EnqueteTV;
  fechou: boolean;
  acoes: AcoesLinhaChat;
}) {
  return (
    <p className="my-0.5 flex justify-center px-3" data-aviso-enquete={enq.id}>
      <button type="button" onClick={() => acoes.abrirEnquete(enq.id)} className={CLASSE_AVISO}>
        <span className={PILULA_AVISO}>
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

/** Recado do sistema (bot `empire-tv`, fora os avisos de enquete): pílula centralizada (`.tvSys`). */
function LinhaSistema({ m }: { m: MensagemChat }) {
  return (
    <p className="my-1.5 text-center" data-papel="sistema">
      <span
        className={`${PILULA} max-w-[calc(100%-2rem)] rounded-[12px] bg-alta/[0.14] font-bold leading-[1.35] text-foreground`}
      >
        {renderFormattedText(m.text)}
      </span>
    </p>
  );
}

function corDoNome(papel: PapelChat): string {
  if (papel === "equipe") return "text-admin-selo";
  // Fã: cor normal do texto (protótipo `--p-fg`); a cor por nome de hoje
  // podia dar âmbar, que é a cor da equipe.
  return "text-foreground";
}

function Nome({ m, papel }: { m: MensagemChat; papel: PapelChat }) {
  return (
    <b className={`mr-0.5 font-extrabold ${corDoNome(papel)}`}>
      {m.user}
      {papel === "equipe" && (
        <>
          {" "}
          <i className="rounded-full bg-admin-selo px-1.5 py-px align-[1px] text-[10px] font-extrabold not-italic text-admin-selo-texto">
            equipe
          </i>
        </>
      )}
    </b>
  );
}

function LinhaMensagemBeta({
  m,
  papel,
  citacaoId,
  citacaoNome,
  citacaoTexto,
  reacoes,
  reduzir,
  acoes,
}: PropsLinha) {
  // Toque na citação: posição e hora do dedo, e se o menu de segurar abriu
  // neste gesto (segurar não pode pular para a mensagem citada).
  const toqueCitacao = useRef<{ x: number; y: number; t: number; menu: boolean } | null>(null);
  // Idem para os chips de reação: a área de toque (44 px) sobe sobre o texto,
  // então arrastar e segurar a partir dela têm de funcionar como no resto da linha.
  const toqueReacao = useRef<{ x: number; y: number; t: number; menu: boolean } | null>(null);
  const g = useArrastarParaResponder(
    () => acoes.responder(m),
    (pos) => {
      if (toqueCitacao.current) toqueCitacao.current.menu = true;
      if (toqueReacao.current) toqueReacao.current.menu = true;
      acoes.menu(m, pos);
    },
    LIMITE_ARRASTAR_PX,
  );
  const midia = ehMidiaChat(m.text);
  return (
    <div
      id={`tvmsg-${m.id}`}
      data-papel={papel}
      {...g.handlers}
      style={g.style}
      className={`group relative ${m.pending ? "opacity-50" : ""}`}
    >
      {/* Ícone de responder revelado atrás da linha enquanto ela é arrastada. */}
      {g.deslocamento < 0 && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-3 grid place-items-center text-destaque"
          style={{ opacity: Math.min(1, -g.deslocamento / LIMITE_ARRASTAR_PX) }}
        >
          <Reply className="size-4" />
        </span>
      )}
      <motion.div
        initial={false}
        animate={{ x: g.deslocamento }}
        transition={g.ativo || reduzir ? { duration: 0 } : MOLA}
        data-linha-chat=""
        className="relative flex w-full items-start gap-2 bg-background px-3 py-1 text-left text-[14px] leading-[1.35] active:bg-folha"
      >
        <span data-avatar-chat="" className="mt-px grid size-6 shrink-0 place-items-center overflow-hidden rounded-full bg-muted">
          {m.userPhoto ? (
            <SmartImg
              src={m.userPhoto}
              alt=""
              className="h-full w-full object-cover"
              fallback={
                <span className={`text-[9px] font-black ${m.color}`}>
                  {m.user.slice(0, 1).toUpperCase()}
                </span>
              }
            />
          ) : (
            <span className={`text-[9px] font-black ${m.color}`}>
              {m.user.slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
        <span className="block min-w-0 flex-1 [overflow-wrap:anywhere]">
          {citacaoId && (
            // Área de toque de 44 px sem cobrir o nome nem o texto: o botão
            // sobe até o topo da própria linha (-mt-1, o py-1 dela; não cobre a
            // de cima) e tem folga própria em volta do texto (pt 11 / pb 13
            // px); o ::before só se estende para os lados e 4 px para baixo
            // (a entrelinha acima do nome). `data-arrastavel`: arrastar a
            // partir dela ainda responde. O toque só vale se o dedo não andou,
            // foi curto (< 450 ms) e o menu de segurar não abriu.
            <button
              type="button"
              data-arrastavel=""
              data-citacao=""
              onPointerDown={(e) => {
                toqueCitacao.current = { x: e.clientX, y: e.clientY, t: Date.now(), menu: false };
              }}
              onClick={(e) => {
                const t = toqueCitacao.current;
                toqueCitacao.current = null;
                if (t && (t.menu || Date.now() - t.t >= TOQUE_LONGO_CITACAO_MS)) return;
                if (t && e.detail > 0 && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return;
                acoes.irPara(citacaoId);
              }}
              onContextMenu={() => {
                if (toqueCitacao.current) toqueCitacao.current.menu = true;
              }}
              className="relative z-[1] -mt-1 block w-full min-w-0 pb-[13px] pt-[11px] text-left before:absolute before:-left-3 before:-right-1 before:top-0 before:-bottom-1 before:content-['']"
            >
              <span className="block truncate border-l-2 border-destaque pl-2 text-[12px] text-texto-secundario">
                {citacaoNome}: {citacaoTexto}
              </span>
            </button>
          )}
          {midia ? (
            <>
              <span className="block">
                <Nome m={m} papel={papel} />
              </span>
              <span className="mt-0.5 block min-h-[96px] min-w-[96px] max-w-[180px] overflow-hidden rounded-2xl bg-muted/40">
                {m.text.startsWith(VIDEO_GIF_PREFIX) ? (
                  <LazyGifVideo src={m.text.slice(VIDEO_GIF_PREFIX.length)} />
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
              <Nome m={m} papel={papel} /> {renderFormattedText(m.text)}
            </>
          )}
          {reacoes && reacoes.length > 0 && (
            // Chips "❤️ 3" (protótipo `.tvReacts`); o meu com contorno roxo.
            // Tocar alterna. A área de toque é de 44×44 px, centralizada na
            // pílula (decisão do dono, 04/12: opção B; sai um pouco do
            // protótipo). O `mb` dá espaço só nas linhas COM reação para a área
            // (13,25 px abaixo da pílula de 17,5 px) não invadir a mensagem
            // seguinte: 13,25 − 4 px do `py-1` da linha = 9,25 → 10 px.
            // Quando os chips quebram em 2+ fileiras, `gap-y-[14px]` (≥ 13,25)
            // impede que a área de um chip cubra a pílula visível de cima.
            <span className="mb-[10px] mt-[3px] flex flex-wrap gap-x-1 gap-y-[14px]" data-reacoes="">
              {reacoes.map((r) => (
                <button
                  key={r.emoji}
                  type="button"
                  data-arrastavel=""
                  onPointerDown={(e) => {
                    toqueReacao.current = { x: e.clientX, y: e.clientY, t: Date.now(), menu: false };
                  }}
                  onClick={(e) => {
                    // Só alterna o toque curto, parado e sem menu aberto (arrastar e segurar valem na linha toda).
                    const t = toqueReacao.current;
                    toqueReacao.current = null;
                    if (t && (t.menu || Date.now() - t.t >= TOQUE_LONGO_CITACAO_MS)) return;
                    if (t && e.detail > 0 && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return;
                    acoes.reagir(m, r.emoji);
                  }}
                  onContextMenu={() => {
                    if (toqueReacao.current) toqueReacao.current.menu = true;
                  }}
                  aria-pressed={r.minha}
                  aria-label={`${r.emoji} ${r.total}${r.minha ? ", sua reação" : ""}`}
                  data-reacao={r.emoji}
                  className={`relative rounded-full px-[7px] py-px text-[11.5px] before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-full before:min-w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[''] ${CLASSE_TOQUE} ${
                    r.minha ? "bg-folha ring-1 ring-inset ring-destaque" : "bg-folha"
                  }`}
                >
                  {r.emoji} {r.total}
                </button>
              ))}
            </span>
          )}
        </span>
        {/* Mouse não arrasta: no computador, responder pelo botão que aparece ao passar o mouse. */}
        <button
          type="button"
          onClick={() => acoes.responder(m)}
          className="hidden size-6 shrink-0 place-items-center rounded-full text-texto-secundario opacity-0 transition hover:text-destaque focus:opacity-100 group-hover:opacity-100 lg:grid"
          aria-label="Responder"
        >
          <Reply className="size-3.5" />
        </button>
      </motion.div>
    </div>
  );
}

type PropsLinha = {
  m: MensagemChat;
  papel: PapelChat;
  citacaoId: string | null;
  citacaoNome: string;
  citacaoTexto: string;
  /** Reações desta mensagem (Task 7/11; array estável: `estabilizarReacoes`); sem elas, nada embaixo da linha. */
  reacoes?: ReacaoLinha[];
  reduzir: boolean;
  acoes: AcoesLinhaChat;
};

/** Uma mensagem do chat (protótipo `.tvMsg`): nome e texto na mesma linha, cor pelo papel. */
export const LinhaChatBeta = memo(function LinhaChatBeta(props: PropsLinha) {
  if (props.papel === "sistema") return <LinhaSistema m={props.m} />;
  return <LinhaMensagemBeta {...props} />;
});
