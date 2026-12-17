import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bug, Flag, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { IconeProto } from "@/components/Casca/IconeProto";
import { LoadErrorState } from "@/components/LoadErrorState";
import { ScrollRow } from "@/components/ScrollRow";
import { opcoesGradeTV } from "@/hooks/useDadosInicio";
import { useJogador } from "@/hooks/useJogador";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic, useTelegramUser } from "@/lib/telegram";
import {
  assinarNotificacoes,
  buscarNotificacoes,
  destinoDaNotificacao,
  iconeETextoDaNotificacao,
  desmarcarUma,
  marcarNotificacaoLida,
  marcarNotificacoesLidas,
  marcarUmaComoLida,
  origemEData,
  publicarNotificacoes,
  ultimasNotificacoes,
  type IconeNotificacao,
  type ListaNotificacoes,
  type NotificacaoItem,
} from "@/lib/notificacoes";
import { programaDaSala } from "@/lib/tv/salaFixa";
import { FolhaConfigurar } from "./FolhaConfigurar";

function Icone({ nome }: { nome: IconeNotificacao }) {
  if (nome === "bug") return <Bug className="size-[17px]" aria-hidden="true" />;
  if (nome === "repeat") return <Repeat2 className="size-[17px]" aria-hidden="true" />;
  if (nome === "flag") return <Flag className="size-[17px]" aria-hidden="true" />;
  return <IconeProto nome={nome} className="size-[17px]" />;
}

/** Botão de pílula do protótipo (`.btn`): `altura` px visíveis dentro de um alvo de toque de 44 px. */
function Pilula({
  altura,
  principal = false,
  desligado = false,
  folga = 0,
  aoTocar,
  children,
  dados,
}: {
  altura: number;
  principal?: boolean;
  desligado?: boolean;
  /** Margem negativa (px) em cima e embaixo: o alvo de 44 px sobra para fora do cartão sem engordar o layout. */
  folga?: number;
  aoTocar: (e: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
  dados?: Record<string, string>;
}) {
  return (
    <button
      type="button"
      onClick={aoTocar}
      disabled={desligado}
      style={folga ? { marginBlock: -folga } : undefined}
      {...dados}
      className={`-mx-1 grid min-h-11 min-w-0 shrink-0 place-items-center px-1 disabled:opacity-50 ${CLASSE_TOQUE}`}
    >
      <span
        style={{ height: altura }}
        className={`inline-flex min-w-0 items-center justify-center whitespace-nowrap rounded-full px-4 font-extrabold ${
          principal ? "bg-destaque text-[12px] text-sobre-destaque-2" : "bg-superficie-2 text-[12.5px]"
        }`}
      >
        {children}
      </span>
    </button>
  );
}

/** Esqueleto no formato das linhas (ícone de 30 px + duas linhas). */
function Esqueleto() {
  return (
    <div aria-hidden="true" data-notificacoes-esqueleto="" className="mt-1">
      {[0, 1, 2, 3].map((k) => (
        <div key={k} className="flex items-center gap-3 px-4 py-2.5">
          <span className="size-[30px] shrink-0 animate-pulse rounded-[8px] bg-superficie-1" />
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className="block h-3.5 w-4/5 animate-pulse rounded-md bg-superficie-1" />
            <span className="block h-3 w-1/3 animate-pulse rounded-md bg-superficie-1" />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Tela "Notificações" do Beta (protótipo `pages.notif()`), aberta pelo sino do
 * topo e pela linha do Meu Império: "Marcar todas como lidas" + "Configurar"
 * (folha com push e preferências), cartão "Ao vivo" quando a Empire TV está no
 * ar (a grade do cache do Início: nada lido de novo) e a lista (ícone por tipo,
 * não lidas em destaque; tocar abre o destino e marca como lida SÓ aquela; abrir a tela
 * não marca nada). Lê UMA vez ao abrir (o sino já tem a leitura de 60 s).
 */
export function NotificacoesBeta() {
  const router = useRouter();
  const { user } = useTelegramUser();
  const myId = user?.id ? String(user.id) : "";
  const { jogador } = useJogador();
  const [lista, setLista] = useState<ListaNotificacoes | null>(ultimasNotificacoes);
  const [erro, setErro] = useState(false);
  const [configurar, setConfigurar] = useState<{ x: number; y: number } | null | false>(false);
  const marcando = useRef(false);

  useEffect(() => assinarNotificacoes(() => setLista(ultimasNotificacoes())), []);

  const carregar = async () => {
    if (!myId) return;
    setErro(false);
    try {
      const l = await buscarNotificacoes(myId);
      if (l) publicarNotificacoes(l);
      else if (!ultimasNotificacoes()) setErro(true);
    } catch {
      if (!ultimasNotificacoes()) setErro(true);
    }
  };
  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId]);

  // Cartão "Ao vivo": só com a sala no ar (decidido pelo servidor), pela mesma grade do Início.
  const grade = useQuery({ ...opcoesGradeTV(jogador?.id ?? null), enabled: !!jogador });
  const sala = grade.data?.sala ?? null;
  const aoVivo = !!sala?.aoVivo;
  const programa = grade.data ? programaDaSala(grade.data.programas, sala) : null;

  const marcarTodas = async (avisar: boolean) => {
    if (!myId || marcando.current) return;
    marcando.current = true;
    try {
      await marcarNotificacoesLidas(myId);
      const atual = ultimasNotificacoes();
      if (atual) publicarNotificacoes({ items: atual.items.map((n) => ({ ...n, lida: true })), unreadCount: 0 });
      if (avisar) toast("Todas marcadas como lidas");
    } catch {
      if (avisar) toast.error("Não foi possível marcar como lidas.");
    } finally {
      marcando.current = false;
    }
  };

  // Tocar marca SÓ aquela: o número do sino cai 1 na hora; se o servidor não gravar, volta.
  const abrir = (n: NotificacaoItem, e: MouseEvent) => {
    haptic.selection();
    if (n.lida || e.button !== 0 || !myId) return;
    const antes = ultimasNotificacoes();
    if (antes) publicarNotificacoes(marcarUmaComoLida(antes, n.id));
    marcarNotificacaoLida(myId, n.id).catch(() => {
      const agora = ultimasNotificacoes();
      if (agora) publicarNotificacoes(desmarcarUma(agora, n.id));
    });
  };

  const naoLidas = lista?.unreadCount ?? 0;
  const estado = lista ? "ok" : erro ? "erro" : "carregando";

  return (
    <div data-notificacoes-beta="" data-estado={estado} className="w-full min-w-0 pb-6">
      <ScrollRow rotulo="Ações das notificações" setas="largo" className="mt-[9px]">
        <div data-scroll-item="marcar" className="shrink-0 pl-4 pr-2">
          <Pilula altura={34} desligado={!lista || naoLidas === 0} aoTocar={() => { haptic.selection(); void marcarTodas(true); }} dados={{ "data-marcar-todas": "" }}>
            Marcar todas como lidas
          </Pilula>
        </div>
        <div data-scroll-item="configurar" className="shrink-0 pr-4">
          <Pilula
            altura={34}
            aoTocar={(e) => {
              haptic.selection();
              const r = e.currentTarget.getBoundingClientRect();
              setConfigurar({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
            dados={{ "data-configurar": "" }}
          >
            Configurar
          </Pilula>
        </div>
      </ScrollRow>

      {aoVivo && (
        <section
          aria-label="Empire TV ao vivo"
          data-cartao-ao-vivo=""
          className="mx-4 mt-[7px] flex min-w-0 items-center gap-2.5 rounded-[22px] bg-superficie-1 p-3.5"
        >
          <span className="inline-flex shrink-0 items-center gap-[5px] rounded-full bg-ao-vivo px-2 py-[3px] text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-texto-sobre-midia">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
            Ao vivo
          </span>
          <span className="min-w-0 flex-1 text-[12.5px] leading-[1.45]">
            <b className="font-bold">{programa?.titulo || "A Empire TV"}</b> começou na Empire TV
          </span>
          <Pilula
            altura={32}
            folga={6}
            principal
            aoTocar={() => {
              haptic.light();
              void router.navigate({ to: "/tv", search: { sala: "ao-vivo" } as never });
            }}
            dados={{ "data-entrar-ao-vivo": "" }}
          >
            Entrar
          </Pilula>
        </section>
      )}

      {estado === "carregando" ? (
        <Esqueleto />
      ) : estado === "erro" ? (
        <div className="mx-4 mt-3">
          <LoadErrorState compacto onRetry={() => void carregar()} />
        </div>
      ) : !lista?.items.length ? (
        <div data-notificacoes-vazio="" className="mx-4 mt-3 rounded-[22px] bg-superficie-1 p-3.5 text-[13px] text-texto-secundario">
          <b className="block text-sm font-bold text-foreground">Nada por aqui ainda</b>
          <p className="mt-0.5">Quando alguém curtir ou comentar algo seu, ou um programa que você pediu para lembrar começar, aparece aqui.</p>
        </div>
      ) : (
        <ul aria-label="Notificações">
          {lista.items.map((n) => {
            const { icone, titulo, origem, detalhe } = iconeETextoDaNotificacao(n);
            const destino = destinoDaNotificacao(n);
            return (
              <li key={n.id}>
                <Link
                  {...(destino as any)}
                  onClick={(e: MouseEvent) => abrir(n, e)}
                  data-notificacao={n.id}
                  data-lida={n.lida ? "sim" : "nao"}
                  className={`flex min-h-[52px] w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left hover:bg-superficie-1 ${CLASSE_TOQUE} ${n.lida ? "" : "bg-superficie-1"}`}
                >
                  <span aria-hidden="true" className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-superficie-2 text-foreground">
                    <Icone nome={icone} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block break-words text-sm font-bold leading-snug">{titulo}</b>
                    {detalhe && <span className="mt-px line-clamp-2 break-words text-[12.5px] leading-snug text-texto-secundario">{detalhe}</span>}
                    <small className="block truncate text-[12.5px] text-texto-secundario">{origemEData(origem, n.data)}</small>
                  </span>
                  {!n.lida && (
                    <>
                      <span aria-hidden="true" data-ponto-nao-lida="" className="size-2 shrink-0 rounded-full bg-destaque" />
                      <span className="sr-only">não lida</span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <FolhaConfigurar
        aberto={configurar !== false}
        aoFechar={() => setConfigurar(false)}
        origem={configurar || null}
        myId={myId}
      />
    </div>
  );
}
