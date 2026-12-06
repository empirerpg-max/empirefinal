import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Loader2 } from "lucide-react";
import { ADMIN_LOGIN_ID } from "@/components/LoginScreen";
import { FaixaEnqueteBeta } from "./FaixaEnqueteBeta";
import { useReacoesTV } from "@/components/EmpireTV/useReacoesTV";
import { CaixaMensagemBeta } from "./CaixaMensagemBeta";
import { MenuMensagem, type MenuAberto } from "./MenuMensagem";
import {
  contarNovas,
  estabilizarReacoes,
  montarItensChat,
  papelDaMensagem,
  type MensagemChat,
} from "@/lib/tv/chatBeta";
import { ehMidiaChat } from "@/lib/tv/chatTexto";
import { estaNoFim, pertoDoTopo } from "@/lib/tvChatRolagem";
import { MAX_MENSAGENS_VIVAS, useChatSala } from "./useChatSala";
import {
  AvisoEnquete,
  ChegadaRedCarpet,
  CLASSE_AVISO,
  LinhaChatBeta,
  SeparadorChat,
  type AcoesLinhaChat,
  type ReacaoLinha,
} from "./LinhaChatBeta";
import type { PropsChatSala } from "./SalaBeta";

/**
 * Papéis iguais para todo mundo (sem atalho do próprio jogador). Sem artista
 * (decisão do dono): no chat da TV todos comentam como jogador.
 */
const PAPEIS_CHAT = { admins: new Set<string>([ADMIN_LOGIN_ID]) };

/**
 * 1ª mensagem visível no alto do chat (busca binária: as linhas estão em
 * ordem) e a distância do topo dela até o alto da área que rola.
 */
function ancoraDaLeitura(el: HTMLElement): { id: string; topo: number } | null {
  const linhas = el.querySelectorAll<HTMLElement>('[id^="tvmsg-"]');
  if (linhas.length === 0) return null;
  const topo = el.getBoundingClientRect().top;
  let ini = 0;
  let fim = linhas.length - 1;
  while (ini < fim) {
    const meio = (ini + fim) >> 1;
    if (linhas[meio].getBoundingClientRect().bottom <= topo) ini = meio + 1;
    else fim = meio;
  }
  const alvo = linhas[ini];
  return { id: alvo.id, topo: alvo.getBoundingClientRect().top - topo };
}

/**
 * Chat compacto da sala da TV no Beta (spec 1d G4; protótipo `pages.tv()`,
 * `.tvChat`): nome e texto na mesma linha com a cor do papel, separador de
 * horário, citação acima da resposta, recado do sistema em pílula, "↓ N novas"
 * quando a pessoa não está no fim, anteriores ao rolar até o topo (ou no
 * botão), arrastar a linha para a esquerda responde. A faixa da enquete aberta
 * fica no topo (`FaixaEnqueteBeta`, protótipo `.tvPin`).
 *
 * Task 11: segurar a mensagem (500 ms) ou o botão direito abre o
 * `MenuMensagem` (6 emojis, Responder, Copiar texto, Denunciar); as reações
 * (`useReacoesTV`, tabela `tv_chat_reacoes`) aparecem em chips embaixo da
 * linha; a caixa de mensagem é a `CaixaMensagemBeta` (Aa, campo, GIF, 📊 do
 * admin, enviar). Sem a tabela de reações (migração ainda não aplicada), os
 * chips e a fileira de emojis simplesmente não aparecem.
 */
export function ChatBeta({
  programaId,
  programaTitulo,
  onOpenRedCarpetPost,
  enquetes,
  isAdmin,
  onAbrirEnquete,
  onNovaEnquete,
  onFaixaEnqueteExpandida,
}: PropsChatSala) {
  const reduzir = useReducedMotion() ?? false;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Rolagem: quem lê mais acima não é puxado para o fim. `noFimRef` é medido
  // no onScroll, sempre antes de o DOM crescer; `rolarAoFimRef` é o recado
  // para o efeito de rolagem. "↓ N novas" conta as chegadas desde que a pessoa
  // saiu do fim (`contarNovas`).
  const noFimRef = useRef(true);
  const rolarAoFimRef = useRef(false);
  // Distância da posição de leitura até o fim do conteúdo, medida logo antes
  // de as anteriores entrarem: o que fica abaixo não muda, então restaurar
  // essa distância mantém a mesma mensagem no mesmo lugar (com qualquer scrollTop).
  const restaurarDoFimRef = useRef<number | null>(null);
  const anterioresRef = useRef(false);
  const chegadasRef = useRef(0);
  const baseNovasRef = useRef(0);
  const [novas, setNovas] = useState(0);
  const zerarNovas = () => {
    baseNovasRef.current = chegadasRef.current;
    setNovas((n) => (n === 0 ? n : 0));
  };

  const recarregarEnquetesRef = useRef(enquetes.recarregar);
  recarregarEnquetesRef.current = enquetes.recarregar;

  const chat = useChatSala({
    aoCarregarHistorico: (primeira) => {
      const el = scrollerRef.current;
      if (primeira || noFimRef.current || (el && estaNoFim(el))) {
        rolarAoFimRef.current = true;
        zerarNovas();
      }
    },
    aoChegar: (minha) => {
      chegadasRef.current += 1;
      if (noFimRef.current || minha) {
        rolarAoFimRef.current = true;
        zerarNovas();
      } else {
        setNovas(contarNovas(baseNovasRef.current, chegadasRef.current, false));
      }
    },
    antesDeAnteriores: () => {
      anterioresRef.current = true;
      const el = scrollerRef.current;
      restaurarDoFimRef.current = el ? el.scrollHeight - el.scrollTop : null;
    },
    noFim: () => noFimRef.current,
    aoAvisoEnquete: () => void recarregarEnquetesRef.current(),
  });
  const {
    mensagens,
    temMaisAntigas,
    carregandoAntigas,
    erroAntigas,
    carregarAntigas,
    podar,
    enviar,
    myId,
    nome,
  } = chat;

  // Reações: só das mensagens já confirmadas (a otimista ainda não tem id).
  // O resumo vem refeito inteiro a cada mudança; `estabilizarReacoes` mantém o
  // mesmo array nas mensagens que não mudaram (a linha memoizada não roda).
  const idsReacoes = useMemo(
    () => mensagens.filter((m) => !m.pending).map((m) => m.id),
    [mensagens],
  );
  const { resumo, alternar, disponivel } = useReacoesTV(idsReacoes, myId);
  const reacoesEstaveis = useRef<Record<string, ReacaoLinha[]>>({});
  const reacoes = useMemo(() => {
    reacoesEstaveis.current = estabilizarReacoes(reacoesEstaveis.current, resumo);
    return reacoesEstaveis.current;
  }, [resumo]);
  const ehMinha = (m: MensagemChat) => (myId ? m.user_id === myId : m.user === nome);

  // Menu da mensagem (segurar/botão direito). Um 2º disparo com o menu aberto é ignorado.
  const [menu, setMenu] = useState<MenuAberto | null>(null);
  const abrirMenu = useCallback(
    (m: MensagemChat, pos: { x: number; y: number }) => setMenu((atual) => atual ?? { m, pos }),
    [],
  );
  const fecharMenu = useCallback(() => setMenu(null), []);

  // Rolagem ao fim só quando alguém pediu (carga, no fim, mensagem própria);
  // mensagens anteriores cuidam da própria posição.
  useEffect(() => {
    if (anterioresRef.current) {
      anterioresRef.current = false;
      return;
    }
    if (!rolarAoFimRef.current) return;
    rolarAoFimRef.current = false;
    const el = scrollerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
      noFimRef.current = true;
    }
  }, [mensagens]);

  // Anteriores entram no começo sem a leitura pular: ajusta antes da pintura.
  useLayoutEffect(() => {
    const doFim = restaurarDoFimRef.current;
    if (doFim === null) return;
    restaurarDoFimRef.current = null;
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight - doFim;
  }, [mensagens]);

  // Teto de mensagens vivas só com a pessoa no fim (nunca tira o que alguém lê).
  useEffect(() => {
    if (noFimRef.current && mensagens.length > MAX_MENSAGENS_VIVAS) podar();
  }, [mensagens, podar]);

  // Mensagem no alto da leitura (e a distância dela até o alto do chat),
  // medida a cada rolagem longe do fim: quando o chat muda de tamanho (girar
  // o celular, teclado, coluna do computador) as linhas quebram diferente e o
  // mesmo scrollTop mostraria outra mensagem; com ela, a leitura fica no lugar.
  const ancoraRef = useRef<{ id: string; topo: number } | null>(null);
  // Logo depois de a janela mudar de tamanho (girar), o navegador ainda pode
  // rolar o chat sozinho para mostrar o campo com foco: nesse intervalo a
  // rolagem não é da pessoa, então a leitura volta para a âncora (ou o fim).
  const giroAteRef = useRef(0);
  const restaurarAncora = useCallback(() => {
    const el = scrollerRef.current;
    const a = ancoraRef.current;
    const alvo = a ? document.getElementById(a.id) : null;
    if (!el || !a || !alvo || !el.contains(alvo)) return;
    const delta = alvo.getBoundingClientRect().top - el.getBoundingClientRect().top - a.topo;
    if (Math.abs(delta) > 1) el.scrollTop += delta;
  }, []);
  useEffect(() => {
    const aoMudar = () => {
      giroAteRef.current = performance.now() + 600;
    };
    window.addEventListener("resize", aoMudar);
    return () => window.removeEventListener("resize", aoMudar);
  }, []);

  // GIF que cresce depois de carregar (e a faixa da enquete abrindo) não tira
  // do fim quem estava lá; quem lê mais acima continua na mesma mensagem.
  useEffect(() => {
    const lista = listaRef.current;
    const el = scrollerRef.current;
    if (!lista || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (noFimRef.current) {
        el.scrollTop = el.scrollHeight;
        return;
      }
      restaurarAncora();
    });
    ro.observe(lista);
    ro.observe(el);
    return () => ro.disconnect();
  }, [restaurarAncora]);

  const aoRolar = () => {
    const el = scrollerRef.current;
    if (!el) return;
    if (performance.now() < giroAteRef.current) {
      if (noFimRef.current) el.scrollTop = el.scrollHeight;
      else restaurarAncora();
      return;
    }
    const noFim = estaNoFim(el);
    noFimRef.current = noFim;
    ancoraRef.current = noFim ? null : ancoraDaLeitura(el);
    if (noFim) {
      zerarNovas();
      if (mensagens.length > MAX_MENSAGENS_VIVAS) podar();
    }
    if (pertoDoTopo(el.scrollTop) && temMaisAntigas && !carregandoAntigas && !erroAntigas)
      void carregarAntigas();
  };

  const irParaFim = () => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduzir ? "auto" : "smooth" });
    zerarNovas();
  };

  const [respondendo, setRespondendo] = useState<MensagemChat | null>(null);
  const responder = useCallback((m: MensagemChat) => {
    setRespondendo(m);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);
  const enviarTexto = useCallback(
    (raw: string) => {
      const r = respondendo;
      setRespondendo(null);
      return enviar(raw, r);
    },
    [enviar, respondendo],
  );

  const irPara = (id: string) => {
    const el = document.getElementById(`tvmsg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "center" });
    el.classList.add("ring-1", "ring-destaque");
    setTimeout(() => el.classList.remove("ring-1", "ring-destaque"), 1200);
  };

  // Mesmo objeto sempre (chama a versão mais recente): as linhas memoizadas
  // só rodam de novo quando a própria mensagem muda.
  const acoesAtuais = useRef<AcoesLinhaChat | null>(null);
  acoesAtuais.current = {
    responder,
    menu: abrirMenu,
    irPara,
    abrirRedCarpet: onOpenRedCarpetPost,
    abrirEnquete: onAbrirEnquete,
    reagir: (m, emoji) => void alternar(m.id, emoji),
  };
  const acoes = useMemo<AcoesLinhaChat>(
    () => ({
      responder: (m) => acoesAtuais.current!.responder(m),
      menu: (m, pos) => acoesAtuais.current!.menu(m, pos),
      irPara: (id) => acoesAtuais.current!.irPara(id),
      abrirRedCarpet: (postId, nome) => acoesAtuais.current!.abrirRedCarpet(postId, nome),
      abrirEnquete: (id) => acoesAtuais.current!.abrirEnquete(id),
      reagir: (m, emoji) => acoesAtuais.current!.reagir(m, emoji),
    }),
    [],
  );

  const itens = useMemo(() => montarItensChat(mensagens, new Date()), [mensagens]);
  // Equipe: só a fonte que todos veem igual (hoje o admin histórico; o app
  // não tem a lista de admins sem uma leitura nova — ver relatório da Task 10).
  const papeis = PAPEIS_CHAT;
  const enquetePorId = useMemo(
    () => new Map(enquetes.lista.map((e) => [e.id, e])),
    [enquetes.lista],
  );
  const enqueteAberta = enquetes.lista.find((e) => e.aberta) ?? null;

  return (
    <>
      {enqueteAberta && (
        <FaixaEnqueteBeta
          enquete={enqueteAberta}
          programaId={programaId}
          isAdmin={isAdmin}
          onMudou={enquetes.recarregar}
          onExpandidaChange={onFaixaEnqueteExpandida}
        />
      )}
      {/* Mensagens e caixa de mensagem no MESMO contêiner rolável (teclado do iPhone). */}
      <div
        ref={scrollerRef}
        onScroll={aoRolar}
        data-chat-beta=""
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={listaRef} data-lista-chat="" className="flex-1 pb-2.5 pt-1">
          {mensagens.length === 0 ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-xs text-texto-secundario">
              Seja o primeiro a comentar.
            </div>
          ) : (
            <>
              {carregandoAntigas ? (
                <p className="mx-4 my-0.5 flex min-h-11 items-center justify-center text-texto-secundario">
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-label="Carregando mensagens anteriores"
                  />
                </p>
              ) : temMaisAntigas ? (
                // Além do carregamento ao rolar até o topo: para quem prefere
                // tocar, sala sem rolagem e depois de uma falha.
                <p className="mx-4 my-0.5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void carregarAntigas()}
                    className={CLASSE_AVISO}
                    data-ver-anteriores=""
                  >
                    <span className="block min-w-0 truncate rounded-full border border-aviso-chat/[0.35] bg-aviso-chat/[0.12] px-3 py-1 text-[11.5px] text-aviso-chat-texto">
                      {erroAntigas ? "Tentar novamente" : "↑ Ver mensagens anteriores"}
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
                if (it.tipo === "enquete") {
                  const enq = enquetePorId.get(it.enqueteId);
                  return enq ? (
                    <AvisoEnquete key={it.chave} enq={enq} fechou={it.fechou} acoes={acoes} />
                  ) : null;
                }
                return (
                  <LinhaChatBeta
                    key={it.chave}
                    m={it.msg}
                    papel={papelDaMensagem(it.msg, papeis)}
                    citacaoId={it.citacao?.id ?? null}
                    citacaoNome={it.citacao?.nome ?? ""}
                    citacaoTexto={it.citacao?.texto ?? ""}
                    reacoes={reacoes[it.msg.id]}
                    reduzir={reduzir}
                    acoes={acoes}
                  />
                );
              })}
            </>
          )}
        </div>

        <div className="sticky bottom-0 bg-background" data-rodape-chat="">
          {novas > 0 && (
            <button
              type="button"
              onClick={irParaFim}
              data-novas=""
              className="absolute bottom-full right-3 mb-1 flex min-h-11 max-w-[calc(100%-1.5rem)] min-w-0 items-center active:scale-95 transition"
            >
              <span className="block min-w-0 truncate rounded-full bg-destaque px-3 py-[7px] text-[12.5px] font-extrabold text-background shadow-[0_4px_14px_rgba(0,0,0,.3)]">
                ↓ {novas} {novas === 1 ? "nova" : "novas"}
              </span>
            </button>
          )}
          {respondendo && (
            // Protótipo `.tvReplyBar`.
            <div
              className="flex items-center gap-2.5 border-t border-linha bg-folha py-1 pl-3 pr-1"
              data-respondendo=""
            >
              <span
                className="w-[3px] self-stretch rounded-full bg-destaque shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[12.5px] text-destaque">
                  Respondendo a {respondendo.user}
                </b>
                <span className="block truncate text-[12.5px] text-texto-secundario">
                  {ehMidiaChat(respondendo.text) ? "GIF/figurinha" : respondendo.text}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setRespondendo(null)}
                aria-label="Cancelar resposta"
                className="grid size-11 shrink-0 place-items-center rounded-full text-foreground"
              >
                ✕
              </button>
            </div>
          )}
          <CaixaMensagemBeta
            inputRef={inputRef}
            placeholder={respondendo ? `Responder a ${respondendo.user}...` : "Mensagem"}
            onEnviar={enviarTexto}
            onNovaEnquete={onNovaEnquete}
          />
        </div>
      </div>
      <MenuMensagem
        menu={menu}
        aoFechar={fecharMenu}
        minha={!!menu && ehMinha(menu.m)}
        podeReagir={!!myId && disponivel}
        reacoes={menu ? reacoes[menu.m.id] : undefined}
        programaTitulo={programaTitulo}
        onReagir={(m, emoji) => void alternar(m.id, emoji)}
        onResponder={responder}
      />
    </>
  );
}
