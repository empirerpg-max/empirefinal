import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, Loader2, Reply, X } from "lucide-react";
import { getStoredLogin } from "@/components/LoginScreen";
import { EnqueteFaixa } from "@/components/EmpireTV/EnqueteFaixa";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { useIsAdmin } from "@/hooks/useJogador";
import { useMovimento } from "@/hooks/useMovimento";
import { estaNoFim, pertoDoTopo } from "@/lib/tvChatRolagem";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import {
  ehAvisoDoBot,
  idDoAviso,
  citacaoDe,
  contarNovas,
  montarItensChat,
  papelDaMensagem,
  textoParaCopiar,
  type MensagemChat,
} from "@/lib/tv/chatBeta";
import { useChatSala } from "./useChatSala";
import {
  AvisoEnquete,
  AvisoSistema,
  ChegadaRedCarpet,
  LinhaChatBeta,
  SeparadorChat,
  type AcoesLinhaChat,
  type PecasLinhaChat,
} from "./LinhaChatBeta";
import { CaixaChatBeta } from "./CaixaChatBeta";
import type { PropsChatSala } from "./SalaBeta";

/** Lista de admins do chat: guardada 5 min (igual ao servidor). */
const TEMPO_ADMINS_MS = 5 * 60_000;

/** Milissegundos até a próxima meia-noite (hora do aparelho). */
function ateMeiaNoite(agora = new Date()): number {
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  return Math.max(1_000, amanha.getTime() - agora.getTime() + 500);
}

/** Dia de referência dos separadores ("Hoje"/"Ontem"): muda sozinho à meia-noite. */
function useHoje(): Date {
  const [hoje, setHoje] = useState(() => new Date());
  useEffect(() => {
    const t = window.setTimeout(() => setHoje(new Date()), ateMeiaNoite(hoje));
    return () => window.clearTimeout(t);
  }, [hoje]);
  return hoje;
}

/**
 * Chat compacto da sala da TV no Beta (spec 6.19 item 5–7; protótipo
 * `pages.tv()` `.tvChatWrap`):
 *
 * - enquete aberta fixada no topo (`EnqueteFaixa variante="beta"`);
 * - linhas compactas com o nome na cor do papel, separador de horário,
 *   chegada ao Red Carpet e avisos como pílulas, citação acima da resposta;
 * - quem está no fim acompanha as novas; quem rolou para cima não é puxado e
 *   vê "↓ N novas"; rolar até o topo carrega 50 antigas sem pular a posição;
 * - arrastar a linha para a esquerda responde; segurar abre o menu
 *   (Responder, Copiar texto — a Task 11 soma reações e Denunciar);
 * - caixa de mensagem de hoje (provisória até a Task 11).
 *
 * Dados pelo `useChatSala` (chave fixa da sala, a mesma lógica da versão
 * anterior, que não muda).
 */
export function ChatBeta({
  programaId,
  onOpenRedCarpetPost,
  enquetes,
  isAdmin,
  onAbrirEnquete,
  onNovaEnquete,
  onFaixaEnqueteExpandida,
  pecas,
}: PropsChatSala & { pecas: PecasLinhaChat }) {
  const login = getStoredLogin();
  const eu = { id: login?.id, nome: login?.nome || "Anônimo", foto: login?.fotoPerfil || "" };
  const souAdmin = useIsAdmin();
  const mov = useMovimento();

  const scrollerRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Posição: `noFimRef` é medido no onScroll (e lido antes de o DOM crescer);
  // `rolarAoFimRef` é o recado para o efeito de layout levar ao fim.
  const noFimRef = useRef(true);
  const rolarAoFimRef = useRef(false);
  const restaurarAlturaRef = useRef<number | null>(null);
  const [noFim, setNoFim] = useState(true);

  const recarregarEnquetes = useRef(enquetes.recarregar);
  recarregarEnquetes.current = enquetes.recarregar;

  const chat = useChatSala({
    eu,
    noFim: () => noFimRef.current,
    aoChegar: (minha) => {
      if (noFimRef.current || minha) rolarAoFimRef.current = true;
    },
    aoCarregarHistorico: (primeira) => {
      const el = scrollerRef.current;
      if (primeira || noFimRef.current || (el && estaNoFim(el))) rolarAoFimRef.current = true;
    },
    aoAvisoEnquete: () => void recarregarEnquetes.current(),
  });
  const { mensagens, chegadas } = chat;
  const chegadasRef = useRef(chegadas);
  chegadasRef.current = chegadas;
  // "↓ N novas": quantas chegaram desde que a pessoa saiu do fim.
  const [baseNovas, setBaseNovas] = useState(0);
  const novas = contarNovas(baseNovas, chegadas, noFim);

  // Antes de pintar: mantém a leitura ao carregar antigas; senão leva ao fim quando pedido.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const antes = restaurarAlturaRef.current;
    if (antes !== null) {
      restaurarAlturaRef.current = null;
      el.scrollTop += el.scrollHeight - antes;
      return;
    }
    if (!rolarAoFimRef.current) return;
    rolarAoFimRef.current = false;
    el.scrollTop = el.scrollHeight;
    noFimRef.current = true;
    setNoFim(true);
  }, [mensagens]);

  // Poda só com a pessoa no fim (nunca tira o que alguém está lendo).
  const { podar } = chat;
  useEffect(() => {
    if (noFimRef.current) podar();
  }, [mensagens, podar]);

  // Conteúdo que cresce depois (GIF carregando, faixa da enquete abrindo, teclado
  // mudando a altura): quem estava no fim continua no fim.
  useEffect(() => {
    const lista = listaRef.current;
    const el = scrollerRef.current;
    if (!lista || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (noFimRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(lista);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { temMaisAntigas, carregandoAntigas, erroAntigas, carregarAntigas } = chat;
  const pedirAntigas = useCallback(() => {
    void carregarAntigas(() => {
      restaurarAlturaRef.current = scrollerRef.current?.scrollHeight ?? null;
    });
  }, [carregarAntigas]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const fim = estaNoFim(el);
    if (fim !== noFimRef.current) {
      noFimRef.current = fim;
      setNoFim(fim);
      if (!fim) setBaseNovas(chegadasRef.current);
    }
    if (fim) podar();
    if (
      pertoDoTopo(el.scrollTop) &&
      temMaisAntigas &&
      !carregandoAntigas &&
      !erroAntigas &&
      mensagens.length > 0
    )
      pedirAntigas();
  };

  const irParaFim = () => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: mov.reduzir ? "auto" : "smooth" });
  };

  // Responder (arrastar ou menu): barra "Respondendo a …" e foco no campo.
  const [resposta, setResposta] = useState<MensagemChat | null>(null);
  const responder = (m: MensagemChat) => {
    setResposta(m);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Menu de segurar (ActionSheet; voltar fecha só ele).
  const [menu, setMenu] = useState<{ m: MensagemChat; x: number; y: number } | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const abrirMenu = (m: MensagemChat, pos: { x: number; y: number }) => {
    if (menuAberto) return;
    setMenu({ m, ...pos });
    setMenuAberto(true);
  };
  const copiar = async (m: MensagemChat) => {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(m.text));
      toast.success("Texto copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };
  const acoesMenu: AcaoMenu[] = menu
    ? [
        { id: "responder", rotulo: "Responder", icone: Reply, aoEscolher: () => responder(menu.m) },
        {
          id: "copiar",
          rotulo: "Copiar texto",
          icone: Copy,
          aoEscolher: () => void copiar(menu.m),
        },
      ]
    : [];

  const irPara = (id: string) => {
    const el = document.getElementById(`tvmsg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: mov.reduzir ? "auto" : "smooth", block: "center" });
    el.classList.add("ring-1", "ring-destaque");
    setTimeout(() => el.classList.remove("ring-1", "ring-destaque"), 1200);
  };

  // Ações estáveis para as linhas (memo): chamam sempre a versão mais recente.
  const acoesAtuais = useRef<AcoesLinhaChat | null>(null);
  acoesAtuais.current = {
    responder,
    menu: abrirMenu,
    irPara,
    abrirRedCarpet: onOpenRedCarpetPost,
    abrirEnquete: onAbrirEnquete,
  };
  const acoes = useMemo<AcoesLinhaChat>(
    () => ({
      responder: (m) => acoesAtuais.current!.responder(m),
      menu: (m, pos) => acoesAtuais.current!.menu(m, pos),
      irPara: (id) => acoesAtuais.current!.irPara(id),
      abrirRedCarpet: (p, n) => acoesAtuais.current!.abrirRedCarpet(p, n),
      abrirEnquete: (id) => acoesAtuais.current!.abrirEnquete(id),
    }),
    [],
  );

  // Papéis: o bot é sistema; equipe = admins (lista do servidor, lida 1× e
  // guardada 5 min; + a própria pessoa se for admin); o resto é usuário.
  // Lista parcial (planilha falhou): não guarda 5 min, tenta de novo a cada 1 min
  // (o React Query pausa o intervalo com a página escondida).
  const listaAdmins = useQuery({
    queryKey: ["tv-chat-admins"],
    queryFn: () => api.adminsDoChatTV(),
    ...opcoesConsulta("catalogo"),
    staleTime: (q) => (q.state.data?.parcial ? 0 : TEMPO_ADMINS_MS),
    refetchInterval: (q) => (q.state.data?.parcial ? 60_000 : false),
  }).data?.ids;
  const admins = useMemo(() => {
    const s = new Set<string>(listaAdmins ?? []);
    if (souAdmin && eu.id) s.add(eu.id);
    return s;
  }, [listaAdmins, souAdmin, eu.id]);
  const hoje = useHoje();

  const enquetePorId = useMemo(
    () => new Map(enquetes.lista.map((e) => [e.id, e])),
    [enquetes.lista],
  );
  const enqueteAberta = enquetes.lista.find((e) => e.aberta) ?? null;
  const itens = useMemo(
    () =>
      montarItensChat(mensagens, hoje, (m) => !ehAvisoDoBot(m) || enquetePorId.has(idDoAviso(m))),
    [mensagens, enquetePorId, hoje],
  );

  const enviar = async (texto: string) => {
    const r = resposta;
    setResposta(null);
    await chat.enviar(texto, r);
  };

  const citacaoResposta = resposta
    ? citacaoDe({ id: resposta.id, user: resposta.user, text: resposta.text })
    : null;

  return (
    <>
      <div className="relative flex min-h-0 flex-1 flex-col" data-chat-beta="">
        {enqueteAberta && (
          <EnqueteFaixa
            enquete={enqueteAberta}
            programaId={programaId}
            isAdmin={isAdmin}
            onMudou={enquetes.recarregar}
            onExpandidaChange={onFaixaEnqueteExpandida}
            variante="beta"
          />
        )}
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          data-chat-rolagem=""
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2.5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div ref={listaRef}>
            {mensagens.length === 0 ? (
              chat.carregado && (
                <p className="px-6 py-10 text-center text-xs text-texto-secundario">
                  Seja o primeiro a comentar.
                </p>
              )
            ) : (
              <>
                {carregandoAntigas ? (
                  <p
                    className="mx-4 my-1.5 flex min-h-[36px] items-center justify-center text-texto-secundario"
                    aria-label="Carregando mensagens anteriores"
                  >
                    <Loader2 className="size-3.5 animate-spin" />
                  </p>
                ) : temMaisAntigas ? (
                  <p className="mx-4 my-1.5 text-center text-[11px]">
                    <button
                      type="button"
                      onClick={pedirAntigas}
                      className={`relative inline-flex min-h-[36px] max-w-full min-w-0 items-center rounded-full border border-fuchsia-500/35 bg-fuchsia-500/12 px-3 text-[11.5px] text-fuchsia-300 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${CLASSE_TOQUE}`}
                    >
                      <span className="block min-w-0 truncate">
                        {erroAntigas ? "Tentar de novo" : "↑ Ver mensagens anteriores"}
                      </span>
                    </button>
                  </p>
                ) : null}
                {itens.map((it) => {
                  if (it.tipo === "separador")
                    return <SeparadorChat key={it.chave} rotulo={it.rotulo} />;
                  if (it.tipo === "redcarpet")
                    return (
                      <ChegadaRedCarpet
                        key={it.chave}
                        nome={it.nome}
                        postId={it.id}
                        programa={it.programa}
                        acoes={acoes}
                      />
                    );
                  const m = it.msg;
                  const papel = papelDaMensagem({ user_id: m.userId ?? null }, { admins });
                  if (papel === "sistema") {
                    const enq = ehAvisoDoBot(m) ? enquetePorId.get(idDoAviso(m)) : undefined;
                    if (enq) return <AvisoEnquete key={m.id} m={m} enq={enq} acoes={acoes} />;
                    return <AvisoSistema key={m.id} texto={m.text} />;
                  }
                  return (
                    <LinhaChatBeta
                      key={m.id}
                      m={m}
                      citacao={it.citacao}
                      papel={papel}
                      acoes={acoes}
                      pecas={pecas}
                    />
                  );
                })}
              </>
            )}
          </div>
        </div>
        {novas > 0 && (
          <button
            type="button"
            onClick={irParaFim}
            data-chat-novas=""
            className={`absolute bottom-2.5 right-3 min-h-[36px] max-w-[calc(100%-1.5rem)] min-w-0 rounded-full bg-destaque px-3 py-[7px] text-[12.5px] font-extrabold text-[#0b0620] shadow-[0_4px_14px_rgba(0,0,0,.3)] after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${CLASSE_TOQUE}`}
          >
            <span className="block truncate">
              ↓ {novas} {novas === 1 ? "nova" : "novas"}
            </span>
          </button>
        )}
      </div>
      {resposta && (
        <div
          className="flex shrink-0 items-center gap-2.5 border-t border-linha bg-background/80 px-3 py-1.5"
          data-chat-resposta=""
        >
          <span
            className="w-[3px] self-stretch shrink-0 rounded-[2px] bg-destaque"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[12.5px] text-destaque">
              Respondendo a {resposta.user}
            </b>
            <span className="block truncate text-[12.5px] text-texto-secundario">
              {citacaoResposta
                ? `${citacaoResposta.nome}: ${citacaoResposta.texto}`
                : resposta.text}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setResposta(null)}
            aria-label="Cancelar resposta"
            className={`grid size-11 shrink-0 place-items-center rounded-full text-foreground ${CLASSE_TOQUE}`}
          >
            <X className="size-4 shrink-0" />
          </button>
        </div>
      )}
      <CaixaChatBeta
        resposta={resposta}
        enviar={enviar}
        inputRef={inputRef}
        onNovaEnquete={onNovaEnquete}
      />
      <ActionSheet
        aberto={menuAberto}
        titulo="Mensagem"
        acoes={acoesMenu}
        aoFechar={() => setMenuAberto(false)}
        movimento="beta"
        origem={menu ? { x: menu.x, y: menu.y } : null}
      />
    </>
  );
}
