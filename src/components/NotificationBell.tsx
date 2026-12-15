import { LoadErrorState } from "@/components/LoadErrorState";
import { BOTAO_TOPO } from "@/components/Casca/aneis";
import { agendarVisivel } from "@/lib/intervaloVisivel";
import { useEffect, useRef, useState, type MouseEvent as MouseEventReact } from "react";
import { NumeroAnimado } from "@/components/Movimento/NumeroAnimado";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bell, BellOff, BellRing, Bug, Flag, Heart, Loader2, MessageCircle, Settings, Smartphone } from "lucide-react";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { Switch } from "@/components/ui/switch";
import { nomeDaTela } from "@/lib/uso/nomes";
import {
  PREF_LABELS,
  assinarNotificacoes,
  buscarNotificacoes,
  destinoDaNotificacao,
  isIosForaDoApp,
  marcarNotificacoesLidas,
  publicarNotificacoes,
  pushSuportado,
  ultimasNotificacoes,
  type NotificacaoItem,
} from "@/lib/notificacoes";
import { usePreferenciasNotificacoes } from "@/hooks/usePreferenciasNotificacoes";

// Sino de notificações — fica fixo ao lado do botão de sincronizar no topo.
// Avisa o jogador quando alguém comenta um lançamento de um artista dele no
// fórum, ou curte/comenta uma publicação dele no Empire Social, com link
// direto pro conteúdo. Sem WebSocket disponível no Worker, faz polling leve
// (60s) enquanto a tela estiver aberta. A engrenagem abre as configurações:
// ativar notificação no celular (Web Push) e escolher quais tipos receber.
/** variante "contorno" (topo do Beta, protótipo): sino solto de 20 px, alvo de 44 px; não lidas = selo vermelho pequeno com o número (também no rótulo). No Beta o toque leva à tela "Notificações" (/notificacoes); o painel abaixo é só da versão anterior. */
export function NotificationBell({
  variante = "padrao",
}: { variante?: "padrao" | "contorno" } = {}) {
  const { user: telegramUser } = useTelegramUser();
  const myId = telegramUser?.id ? String(telegramUser.id) : "";
  const beta = variante === "contorno";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"lista" | "config">("lista");
  // Beta: nasce do último resultado lido (a tela "Notificações" também o atualiza).
  const [items, setItems] = useState<NotificacaoItem[]>(() => (beta ? (ultimasNotificacoes()?.items ?? []) : []));
  const [unreadCount, setUnreadCount] = useState(() => (beta ? (ultimasNotificacoes()?.unreadCount ?? 0) : 0));
  const [loading, setLoading] = useState(false);
  // A leitura falhou e não há nada em cache para mostrar (unslop, 15/12: antes o `catch`
  // só escrevia no console, então a lista ficava vazia e o painel dizia "Nenhuma
  // notificação ainda" — o jogador não tinha como saber que era falha, nem como repetir).
  const [erroLeitura, setErroLeitura] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Configurações
  const {
    prefs,
    inscrito,
    permissao,
    pushDisponivel,
    carregandoConfig,
    ativando,
    fetchConfig,
    ativarPush,
    desativarPush,
    togglePref,
  } = usePreferenciasNotificacoes(myId);

  const fetchNotificacoes = async () => {
    if (!myId) return;
    try {
      const lista = await buscarNotificacoes(myId);
      if (lista) {
        setItems(lista.items);
        setUnreadCount(lista.unreadCount);
        setErroLeitura(false);
        if (beta) publicarNotificacoes(lista);
      } else {
        // Sem exceção, mas também sem lista: para quem está olhando é a mesma falha.
        setErroLeitura(true);
      }
    } catch (err) {
      console.error("[NotificationBell] Erro ao buscar notificações:", err);
      setErroLeitura(true);
    }
  };

  // Fase D, Task 12: o pedido de 60 s só corre com a aba VISÍVEL. Antes corria
  // com o app em segundo plano (celular no bolso, outra aba na frente), ou seja
  // um pedido por jogador por minuto sem ninguém olhando — o que mais pesava na
  // leitura gratuita. Ao voltar para a aba, busca na hora: quem volta vê o
  // número de agora, não o de quando saiu.
  useEffect(() => {
    if (!myId) return;
    fetchNotificacoes();
    return agendarVisivel({ aoRodar: fetchNotificacoes, ms: 60000 });
  }, [myId]);

  // Beta: marcar como lidas na tela "Notificações" muda o número aqui na hora.
  useEffect(() => {
    if (!beta) return;
    return assinarNotificacoes(() => {
      const l = ultimasNotificacoes();
      if (!l) return;
      setItems(l.items);
      setUnreadCount(l.unreadCount);
    });
  }, [beta]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleToggle = async () => {
    haptic.selection();
    // Beta: o sino abre a tela empilhada "Notificações" (entrada nova no histórico).
    if (beta) {
      void router.navigate({ to: "/notificacoes" });
      return;
    }
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) setView("lista");
    if (willOpen && unreadCount > 0 && myId) {
      setLoading(true);
      try {
        await marcarNotificacoesLidas(myId);
        setUnreadCount(0);
        setItems((prev) => prev.map((n) => ({ ...n, lida: true })));
      } catch (err) {
        console.error("[NotificationBell] Erro ao marcar como lidas:", err);
      } finally {
        setLoading(false);
      }
    }
  };

  const abrirConfig = () => {
    haptic.selection();
    setView("config");
    fetchConfig();
  };

  if (!myId) return null;

  const renderItem = (n: NotificacaoItem) => {
    const evento = n.evento || "comentario_forum";
    const isSocial = evento === "curtida_social" || evento === "comentario_social" || evento === "repost_social";
    const isReporte = evento === "reporte_beta";
    const isDenuncia = evento === "denuncia_tv";
    const isLembrete = evento === "lembrete_tv";
    const Icon = evento === "curtida_social" ? Heart : isReporte ? Bug : isDenuncia ? Flag : isLembrete ? Bell : MessageCircle;
    const conteudo = (
      <div className="flex gap-3">
        <span
          className={`mt-0.5 size-7 shrink-0 grid place-items-center rounded-full ${
            evento === "curtida_social" ? "bg-fundo-vermelho-500-15 text-texto-vermelho-400" : "bg-primary/15 text-primary"
          }`}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-snug break-words">
            {isLembrete ? (
              <>
                <span className="font-bold">{n.tituloMedia}</span> {n.comentario}
              </>
            ) : (
              <span className="font-bold">{n.autorNome}</span>
            )}{" "}
            {isLembrete ? null : evento === "curtida_social" ? (
              "curtiu sua publicação"
            ) : isDenuncia ? (
              "denunciou uma mensagem na Empire TV"
            ) : isReporte ? (
              "enviou um reporte do Beta"
            ) : evento === "comentario_social" ? (
              "comentou sua publicação"
            ) : evento === "repost_social" ? (
              "repostou sua publicação"
            ) : (
              <>
                comentou <span className="font-bold text-primary">{n.tituloMedia}</span>
              </>
            )}
          </p>
          {(isSocial || isReporte || isDenuncia) && n.tituloMedia && (
            <p className="text-[11px] text-muted-foreground/80 mt-1 line-clamp-1 break-words italic">
              {isReporte ? nomeDaTela(n.tituloMedia) : n.tituloMedia}
            </p>
          )}
          {n.comentario && !isLembrete && (
            <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2 break-words">"{n.comentario}"</p>
          )}
          <p className="text-[10px] text-muted-foreground/70 mt-1">{n.data}</p>
        </div>
      </div>
    );
    const className = `block px-4 py-3 transition-colors hover:bg-superficie-1 ${!n.lida ? "bg-primary/5" : ""}`;
    const destino = destinoDaNotificacao(n);
    const onClick = (_e: MouseEventReact) => {
      haptic.selection();
      setOpen(false);
    };
    return (
      <li key={n.id}>
        <Link {...(destino as any)} onClick={onClick} className={className}>
          {conteudo}
        </Link>
      </li>
    );
  };

  const renderStatusPush = () => {
    if (carregandoConfig) {
      return (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
          <span className="truncate">Verificando este aparelho…</span>
        </div>
      );
    }
    if (isIosForaDoApp()) {
      return (
        <p className="text-[11px] text-muted-foreground leading-snug">
          No iPhone/iPad, as notificações só funcionam com o app instalado: toque em{" "}
          <span className="font-bold">Compartilhar</span> → <span className="font-bold">Adicionar à Tela de Início</span>,
          abra o Empire Hub por lá e volte aqui para ativar.
        </p>
      );
    }
    if (!pushSuportado()) {
      return (
        <p className="text-[11px] text-muted-foreground leading-snug">
          Este navegador não suporta notificações no aparelho. Tente pelo Chrome, Edge, Firefox ou Safari atualizado.
        </p>
      );
    }
    if (!pushDisponivel) {
      return (
        <p className="text-[11px] text-muted-foreground leading-snug">
          As notificações no celular ainda estão sendo configuradas. Volte em breve!
        </p>
      );
    }
    if (permissao === "denied") {
      return (
        <p className="text-[11px] text-muted-foreground leading-snug">
          As notificações deste site estão bloqueadas no navegador. Libere nas configurações do site (ícone do cadeado
          ao lado do endereço) e volte aqui.
        </p>
      );
    }
    return inscrito ? (
      <button
        onClick={desativarPush}
        disabled={ativando}
        className="w-full min-w-0 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-linha bg-white/[0.04] text-xs font-bold hover:bg-white/[0.08] active:scale-[0.98] transition-all disabled:opacity-60"
      >
        {ativando ? (
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <BellOff className="size-4 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">Desativar neste aparelho</span>
      </button>
    ) : (
      <button
        onClick={ativarPush}
        disabled={ativando}
        className="w-full min-w-0 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
      >
        {ativando ? (
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <BellRing className="size-4 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">Ativar notificações no celular</span>
      </button>
    );
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={handleToggle}
        aria-label={unreadCount > 0 ? `${unreadCount} notificações não lidas` : "Notificações"}
        className={variante === "contorno" ? BOTAO_TOPO : "relative size-9 sm:size-11 shrink-0 grid place-items-center rounded-full border border-linha bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30"}
      >
        <Bell className={variante === "contorno" ? "size-[20px]" : "size-[18px]"} aria-hidden="true" />
        {variante === "contorno" && unreadCount > 0 && (
          // Lugar e estilo do ponto do protótipo (.ic .dot: canto de cima à direita
          // do sino, vermelho, anel da cor do fundo), com o número dentro (decisão
          // do usuário). Vermelho 600: texto branco com contraste AA. O número
          // troca com desfoque (6.23); some no 0; "9+" acima de 9.
          <span
            data-nao-lidas={unreadCount}
            aria-hidden="true"
            className="absolute right-[4px] top-[4px] grid h-[16px] min-w-[16px] place-items-center rounded-full bg-fundo-vermelho-600 px-[4px] text-[10px] font-bold leading-none text-texto-sobre-midia ring-2 ring-background"
          >
            <NumeroAnimado valor={unreadCount > 9 ? "9+" : unreadCount} />
          </span>
        )}
        {variante !== "contorno" && unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-fundo-vermelho-500 text-texto-sobre-midia text-[10px] font-black grid place-items-center leading-none border-2 border-background">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed left-3 right-3 sm:left-auto sm:right-4 sm:w-[22rem] z-[70] max-h-[70vh] overflow-y-auto rounded-2xl bg-secondary border border-linha shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200"
          style={{ top: "calc(var(--casca-tela-topo) + 0.5rem)" }}
        >
          {view === "lista" ? (
            <>
              <div className="px-4 py-3 border-b border-linha flex items-center justify-between gap-2">
                <p className="text-sm font-black truncate min-w-0">Notificações</p>
                <div className="flex items-center gap-2 shrink-0">
                  {loading && <span className="text-[10px] text-muted-foreground">marcando como lidas…</span>}
                  <button
                    onClick={abrirConfig}
                    aria-label="Configurar notificações"
                    className="size-8 shrink-0 grid place-items-center rounded-full hover:bg-superficie-2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Settings className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {items.length === 0 && erroLeitura ? (
                <div className="px-4 py-6">
                  <LoadErrorState compacto={beta} onRetry={fetchNotificacoes} />
                </div>
              ) : items.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <MessageCircle className="size-8 mx-auto mb-2 text-muted-foreground/50" aria-hidden="true" />
                  <p className="text-xs text-muted-foreground">
                    Nenhuma notificação ainda. Quando alguém curtir ou comentar algo seu, aparece aqui.
                  </p>
                  <button
                    onClick={abrirConfig}
                    className="mt-3 inline-flex min-w-0 max-w-full items-center gap-1.5 px-3 py-1.5 rounded-full border border-linha text-[11px] font-bold hover:bg-superficie-1 transition-colors"
                  >
                    <Smartphone className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Receber no celular</span>
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-linha-2">{items.map(renderItem)}</ul>
              )}
            </>
          ) : (
            <>
              <div className="px-2 py-2 border-b border-linha flex items-center gap-1">
                <button
                  onClick={() => {
                    haptic.selection();
                    setView("lista");
                  }}
                  aria-label="Voltar para notificações"
                  className="size-8 shrink-0 grid place-items-center rounded-full hover:bg-superficie-2 transition-colors"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </button>
                <p className="text-sm font-black truncate min-w-0">Configurar notificações</p>
              </div>

              <div className="px-4 py-4 space-y-3 border-b border-linha">
                <div className="flex items-start gap-3">
                  <span className="size-8 shrink-0 grid place-items-center rounded-full bg-primary/15 text-primary">
                    <Smartphone className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">Notificações no celular</p>
                    <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                      {inscrito
                        ? "Ativadas neste aparelho. Você recebe avisos mesmo com o app fechado."
                        : "Receba avisos no aparelho mesmo com o app fechado."}
                    </p>
                  </div>
                </div>
                {renderStatusPush()}
              </div>

              <div className="px-4 py-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  O que receber no celular
                </p>
                <ul className="divide-y divide-linha-2">
                  {PREF_LABELS.map((p) => (
                    <li key={p.key}>
                      <label className="flex items-center gap-3 py-3 cursor-pointer">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-snug">{p.titulo}</p>
                          <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{p.descricao}</p>
                        </div>
                        <Switch
                          checked={prefs[p.key]}
                          onCheckedChange={(v) => togglePref(p.key, v)}
                          aria-label={p.titulo}
                        />
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="text-[10px] text-muted-foreground/70 leading-snug mt-1">
                  O sininho continua mostrando tudo; essas opções valem para os avisos no aparelho.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
