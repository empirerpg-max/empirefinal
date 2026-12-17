import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Trophy, Loader2, Check, Star, ExternalLink, Send, Save, Mic2 } from "lucide-react";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { api, resolveImg } from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/premiacoes_/votacao")({
  component: PremiacoesVotacaoPage,
});

type AwardResumo = Awaited<ReturnType<typeof api.listarPremiacoesVotacao>>[number];
type Categoria = { categoria: string; descritivo: string; tipo: "nota" | "voto" };
type Indicado = Awaited<ReturnType<typeof api.listarIndicadosVotacao>>["indicados"][number];

const NOTA_MIN = 5;
const NOTA_MAX = 10;
const NOTA_PADRAO = "7.5";
const VOTO_MIN = 2;

function PremiacoesVotacaoPage() {
  const navigate = useNavigate();
  const { user } = useTelegramUser();
  const telegramId = user?.id ? String(user.id) : (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || "";

  const [awards, setAwards] = useState<AwardResumo[] | null>(null);
  const [awardId, setAwardId] = useState<string | null>(null);
  const [detalhes, setDetalhes] = useState<AwardResumo | null>(null);
  const [categorias, setCategorias] = useState<Categoria[] | null>(null);
  const [catIndex, setCatIndex] = useState<number | null>(null);

  const [indicados, setIndicados] = useState<Indicado[] | null>(null);
  const [tipoAtual, setTipoAtual] = useState<"nota" | "voto">("voto");
  const [valores, setValores] = useState<Record<string, string>>({});
  const [originais, setOriginais] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);

  const [confirmSair, setConfirmSair] = useState<{ topicId: string; tab: string } | null>(null);
  const [notaAtivo, setNotaAtivo] = useState<string | null>(null);
  const [erroCategoria, setErroCategoria] = useState(false);
  // Garante que uma imagem/frame que falha ao carregar (link do Drive
  // morto, frame que o thumbnail service não conseguiu gerar) nunca fica
  // em branco pro jogador (confirmado ao vivo: ficava um quadrado preto/
  // vazio, sem aviso nenhum). 1ª falha troca pra `imagemFallback` (capa
  // do single, vinda do backend — pedido explícito do usuário, não um
  // ícone genérico); só cai pro troféu se ATÉ a capa do single falhar.
  const [imagensComErro, setImagensComErro] = useState<Record<string, number>>({});

  type PerfStatus = Awaited<ReturnType<typeof api.statusPerformance>>;
  const [perfStatus, setPerfStatus] = useState<PerfStatus>(null);
  const [perfGateStep, setPerfGateStep] = useState<"pergunta" | "artistas" | "termo" | null>(null);
  const [perfArtistasSel, setPerfArtistasSel] = useState<string[]>([]);
  const [perfAceite, setPerfAceite] = useState(false);
  const [perfEnviando, setPerfEnviando] = useState(false);

  type TermoVoto = Awaited<ReturnType<typeof api.statusTermoVoto>>;
  const [termoVoto, setTermoVoto] = useState<TermoVoto>(null);
  const [termoVotoCheck, setTermoVotoCheck] = useState(false);
  const [termoVotoEnviando, setTermoVotoEnviando] = useState(false);

  useEffect(() => {
    api.listarPremiacoesVotacao().then(setAwards);
  }, []);

  const abrirAward = (a: AwardResumo) => {
    haptic.selection();
    setAwardId(a.id);
    setCategorias(null);
    setPerfStatus(null);
    setPerfGateStep(null);
    setPerfArtistasSel([]);
    setPerfAceite(false);
    setTermoVoto(null);
    setTermoVotoCheck(false);
    api.listarCategoriasVotacao(a.id).then((data) => {
      if (!data) return;
      setDetalhes(data.detalhes as AwardResumo);
      setCategorias(data.categorias);
    });
    if (telegramId) {
      api
        .statusPerformance(a.id, telegramId)
        .then((status) => {
          setPerfStatus(status);
          if (status && !status.respondido) setPerfGateStep("pergunta");
        })
        .catch(() => {
          // Nunca trava a votação por causa dessa etapa extra — se falhar,
          // segue sem perguntar.
          setPerfStatus({ statusFase: "aberto", termoTexto: "", artistas: [], respondido: true, resposta: null });
        });
      api
        .statusTermoVoto(a.id, telegramId)
        .then(setTermoVoto)
        .catch(() => setTermoVoto({ aceito: true, texto: "" }));
    } else {
      setPerfStatus({ statusFase: "aberto", termoTexto: "", artistas: [], respondido: true, resposta: null });
      setTermoVoto({ aceito: true, texto: "" });
    }
  };

  const aceitarTermoVoto = async () => {
    if (!awardId || !telegramId || !termoVotoCheck) return;
    setTermoVotoEnviando(true);
    const res = await api.aceitarTermoVoto(awardId, telegramId);
    setTermoVotoEnviando(false);
    if (res.success) {
      haptic.success();
      setTermoVoto((t) => (t ? { ...t, aceito: true } : t));
    } else {
      toast.error(res.error || "Erro ao registrar aceite.");
    }
  };

  const responderPerformanceNao = async () => {
    if (!awardId || !telegramId) return;
    haptic.selection();
    setPerfEnviando(true);
    const res = await api.responderPerformance({ awardId, telegramId, resposta: "nao" });
    setPerfEnviando(false);
    if (res.success) {
      setPerfStatus((s) => (s ? { ...s, respondido: true, resposta: "nao" } : s));
      setPerfGateStep(null);
    } else {
      toast.error(res.error || "Erro ao registrar.");
    }
  };

  const enviarAceitePerformance = async () => {
    if (!awardId || !telegramId || !perfAceite || perfArtistasSel.length === 0) return;
    setPerfEnviando(true);
    const res = await api.responderPerformance({ awardId, telegramId, resposta: "sim", artistas: perfArtistasSel });
    setPerfEnviando(false);
    if (res.success) {
      haptic.success();
      setPerfStatus((s) => (s ? { ...s, respondido: true, resposta: "sim" } : s));
      setPerfGateStep(null);
      toast.success("Inscrição de performance registrada!");
    } else {
      toast.error(res.error || "Erro ao enviar.");
    }
  };

  const meArrependiPerformance = () => {
    haptic.selection();
    setPerfArtistasSel([]);
    setPerfAceite(false);
    setPerfGateStep("artistas");
  };

  const carregarCategoria = (idx: number) => {
    if (!awardId || !categorias || !categorias[idx] || !telegramId) return;
    setCatIndex(idx);
    setIndicados(null);
    setNotaAtivo(null);
    setErroCategoria(false);
    setImagensComErro({});
    api
      .listarIndicadosVotacao(awardId, categorias[idx].categoria, telegramId)
      .then((data) => {
        setTipoAtual(data.tipo);
        setIndicados(data.indicados);
        const base: Record<string, string> = {};
        data.indicados.forEach((i) => {
          base[i.titulo] = i.meuValor || "";
        });
        setValores(base);
        setOriginais(base);
      })
      .catch(() => {
        setErroCategoria(true);
        toast.error("Não consegui carregar essa categoria. Toque pra tentar de novo.");
      });
  };

  const sujo = useMemo(() => {
    const chaves = new Set([...Object.keys(valores), ...Object.keys(originais)]);
    for (const k of chaves) {
      if ((valores[k] || "") !== (originais[k] || "")) return true;
    }
    return false;
  }, [valores, originais]);

  const selecionadosVoto = useMemo(
    () => (indicados || []).filter((i) => !!valores[i.titulo]).map((i) => i.titulo),
    [indicados, valores],
  );

  // Salva a nota de UM indicado na hora, direto do painel — não depende da
  // barra fixa lá embaixo (que já causou dado perdido quando ficou coberta
  // pela navegação do app). É o jeito mais seguro: confirma na hora, sem
  // esperar o jogador sair da categoria.
  const salvarNotaImediata = async (titulo: string) => {
    if (!awardId || !categorias || catIndex === null || !telegramId) return;
    const categoria = categorias[catIndex].categoria;
    setSalvando(true);
    try {
      const res = await api.registrarNotaVotacao({ awardId, categoria, titulo, nota: valores[titulo] || "", telegramId });
      if (res.success) {
        setOriginais((o) => ({ ...o, [titulo]: valores[titulo] || "" }));
        haptic.success();
        toast.success("Nota salva!");
      } else {
        toast.error(res.error || "Erro ao salvar nota.");
      }
    } catch {
      toast.error("Erro de conexão ao salvar a nota.");
    } finally {
      setSalvando(false);
    }
  };

  const salvarCategoriaAtual = async (): Promise<boolean> => {
    if (!awardId || !categorias || catIndex === null || !indicados || !telegramId) return true;
    if (!sujo) return true;
    const categoria = categorias[catIndex].categoria;
    setSalvando(true);
    try {
      if (tipoAtual === "nota") {
        const alterados = indicados.filter((i) => (valores[i.titulo] || "") !== (originais[i.titulo] || ""));
        for (const ind of alterados) {
          const res = await api.registrarNotaVotacao({
            awardId,
            categoria,
            titulo: ind.titulo,
            nota: valores[ind.titulo] || "",
            telegramId,
          });
          if (!res.success) {
            toast.error(res.error || `Erro ao salvar nota de "${ind.titulo}".`);
            setSalvando(false);
            return false;
          }
        }
      } else {
        if (selecionadosVoto.length > 0 && selecionadosVoto.length < VOTO_MIN) {
          toast.error(`Escolha pelo menos ${VOTO_MIN} indicados, ou nenhum.`);
          setSalvando(false);
          return false;
        }
        if (selecionadosVoto.length >= indicados.length) {
          toast.error("Não dá pra votar em todos os indicados dessa categoria.");
          setSalvando(false);
          return false;
        }
        const res = await api.registrarVotoVotacao({ awardId, categoria, selecoes: selecionadosVoto, telegramId });
        if (!res.success) {
          toast.error(res.error || "Erro ao salvar voto.");
          setSalvando(false);
          return false;
        }
      }
      setOriginais(valores);
      setSalvando(false);
      return true;
    } catch {
      toast.error("Erro de conexão.");
      setSalvando(false);
      return false;
    }
  };

  const enviarEAvancar = async () => {
    const ok = await salvarCategoriaAtual();
    if (!ok) return;
    haptic.success();
    if (categorias && catIndex !== null && catIndex < categorias.length - 1) {
      carregarCategoria(catIndex + 1);
    } else {
      toast.success("Votação registrada! Você pode voltar e ajustar até a votação fechar.");
      setCatIndex(null);
      setIndicados(null);
    }
  };

  const continuarDepois = async () => {
    const ok = await salvarCategoriaAtual();
    if (!ok) return;
    haptic.selection();
    setCatIndex(null);
    setIndicados(null);
  };

  const pedirVisitarForum = (ind: Indicado) => {
    if (!ind.topicId) return;
    haptic.selection();
    if (sujo) {
      setConfirmSair({ topicId: ind.topicId, tab: ind.tab });
    } else {
      navigate({ to: "/empire-play/forum", search: { tab: ind.tab, id: ind.topicId } });
    }
  };

  // === VIEW 3: categoria ativa (ballot paginado, estilo MTV) ===
  if (awardId && categorias && catIndex !== null) {
    const categoriaAtiva = categorias[catIndex];
    return (
      <div className="pb-44 px-4 pt-6 max-w-md mx-auto min-h-screen">
        <header className="flex items-center gap-3 mb-2">
          <button
            onClick={() => {
              setCatIndex(null);
              setIndicados(null);
            }}
            className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center shrink-0"
          >
            <ChevronLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-primary">
              Categoria {catIndex + 1} de {categorias.length}
            </p>
            <h1 className="text-base font-black uppercase tracking-tight truncate">{categoriaAtiva.categoria}</h1>
          </div>
        </header>
        <p className="text-xs text-muted-foreground mb-4">{categoriaAtiva.descritivo}</p>

        <div className="flex gap-1 mb-5">
          {categorias.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full ${i < catIndex ? "bg-primary" : i === catIndex ? "bg-primary/60" : "bg-superficie-2"}`}
            />
          ))}
        </div>

        {tipoAtual === "voto" && indicados && (
          <p className="text-[11px] font-bold text-muted-foreground mb-3">
            {selecionadosVoto.length === 0
              ? `Escolha pelo menos ${VOTO_MIN} indicados`
              : `${selecionadosVoto.length} selecionado${selecionadosVoto.length === 1 ? "" : "s"}`}
          </p>
        )}

        {indicados === null && erroCategoria ? (
          <button
            onClick={() => carregarCategoria(catIndex)}
            className="w-full p-6 rounded-2xl bg-white/[0.03] border border-linha text-center text-xs text-muted-foreground"
          >
            Não consegui carregar essa categoria.
            <br />
            <span className="text-primary font-bold">Toque pra tentar de novo</span>
          </button>
        ) : indicados === null ? (
          <div className="flex justify-center py-16">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {indicados.map((ind) => {
                const nivelErro = imagensComErro[ind.titulo] || 0;
                const img =
                  nivelErro >= 2
                    ? undefined
                    : nivelErro === 1
                      ? resolveImg(ind.imagemFallback)
                      : resolveImg(ind.imagem);
                const notaValor = valores[ind.titulo] || "";
                const marcado = !!valores[ind.titulo];
                const selecionadoNota = tipoAtual === "nota" && notaAtivo === ind.titulo;
                return (
                  <div
                    key={ind.titulo}
                    className={`relative rounded-xl border overflow-hidden transition-all ${
                      marcado || selecionadoNota ? "bg-primary/10 border-primary/50" : "bg-white/[0.03] border-linha"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        if (tipoAtual === "voto") {
                          setValores((v) => ({ ...v, [ind.titulo]: v[ind.titulo] ? "" : "X" }));
                        } else {
                          setNotaAtivo((cur) => (cur === ind.titulo ? null : ind.titulo));
                        }
                      }}
                      className="block w-full text-left"
                    >
                      <div className="relative w-full aspect-square bg-superficie-1 flex items-center justify-center">
                        {img ? (
                          <img
                            src={img}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover"
                            onError={() =>
                              setImagensComErro((prev) => ({ ...prev, [ind.titulo]: (prev[ind.titulo] || 0) + 1 }))
                            }
                          />
                        ) : (
                          <Trophy className="size-5 text-muted-foreground" />
                        )}
                        {tipoAtual === "voto" && marcado && (
                          <div className="absolute top-1 right-1 size-4 rounded-full bg-primary border border-primary grid place-items-center">
                            <Check className="size-2.5 text-primary-foreground" />
                          </div>
                        )}
                        {tipoAtual === "nota" && notaValor && (
                          <div className="absolute bottom-1 left-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-veu-60 text-[9px] font-black text-primary">
                            <Star className="size-2.5 fill-primary" /> {notaValor}
                          </div>
                        )}
                      </div>
                      <div className="p-1.5">
                        <p className="text-[10px] font-bold leading-tight line-clamp-2">{ind.titulo}</p>
                        <p className="text-[9px] text-muted-foreground truncate">{ind.artista}</p>
                      </div>
                    </button>
                    {tipoAtual === "voto" && ind.topicId && (
                      <button
                        type="button"
                        onClick={() => pedirVisitarForum(ind)}
                        aria-label="Visitar fórum"
                        className="absolute top-1 left-1 size-4 rounded-full bg-veu-55 grid place-items-center"
                      >
                        <ExternalLink className="size-2.5 text-texto-sobre-midia" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {tipoAtual === "nota" &&
              notaAtivo &&
              (() => {
                const ind = indicados.find((i) => i.titulo === notaAtivo);
                if (!ind) return null;
                const notaValor = valores[ind.titulo] || "";
                return (
                  <div
                    className="sticky z-40 mt-3 p-3.5 rounded-2xl bg-card border border-primary/30 shadow-xl shadow-veu-40"
                    style={{ bottom: "calc(9.5rem + env(safe-area-inset-bottom))" }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{ind.titulo}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{ind.artista}</p>
                      </div>
                      {ind.topicId && (
                        <button
                          type="button"
                          onClick={() => pedirVisitarForum(ind)}
                          className="shrink-0 size-7 rounded-full bg-superficie-1 border border-linha grid place-items-center"
                          aria-label="Visitar fórum"
                        >
                          <ExternalLink className="size-3.5 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                    {notaValor ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-base font-black text-primary">
                            <Star className="size-4 fill-primary" /> {notaValor}
                          </span>
                          <button
                            type="button"
                            onClick={() => setValores((v) => ({ ...v, [ind.titulo]: "" }))}
                            className="text-[10px] font-bold text-muted-foreground"
                          >
                            Remover nota
                          </button>
                        </div>
                        <input
                          type="range"
                          min={NOTA_MIN}
                          max={NOTA_MAX}
                          step={0.1}
                          value={notaValor}
                          onChange={(e) => setValores((v) => ({ ...v, [ind.titulo]: e.target.value }))}
                          className="w-full accent-primary"
                        />
                        <button
                          type="button"
                          onClick={() => salvarNotaImediata(ind.titulo)}
                          disabled={salvando || (originais[ind.titulo] || "") === notaValor}
                          className="w-full mt-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-wide disabled:opacity-40 flex items-center justify-center gap-1.5"
                        >
                          {salvando ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                          {(originais[ind.titulo] || "") === notaValor ? "Nota salva" : "Salvar nota"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          haptic.selection();
                          setValores((v) => ({ ...v, [ind.titulo]: NOTA_PADRAO }));
                        }}
                        className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-wide"
                      >
                        Dar nota
                      </button>
                    )}
                  </div>
                );
              })()}
          </>
        )}

        <div
          className="fixed left-0 right-0 z-50 p-4 bg-gradient-to-t from-background via-background to-transparent"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
        >
          <div className="max-w-md mx-auto grid grid-cols-2 gap-2">
            <button
              onClick={continuarDepois}
              disabled={salvando}
              className="py-3.5 rounded-full bg-superficie-1 border border-linha font-black text-xs uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <Save className="size-4" /> Salvar pra mais tarde
            </button>
            <button
              onClick={enviarEAvancar}
              disabled={salvando}
              className="py-3.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              {salvando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Enviar
            </button>
          </div>
        </div>

        {confirmSair && (
          <div
            className="fixed inset-0 z-50 bg-veu-70 backdrop-blur-sm grid place-items-end sm:place-items-center p-0 sm:p-4"
            onClick={() => setConfirmSair(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-card rounded-t-3xl sm:rounded-3xl p-6 border border-linha"
            >
              <h3 className="text-base font-black uppercase tracking-tight mb-1">Salvar antes de sair?</h3>
              <p className="text-sm text-muted-foreground mb-5">
                Você tem alterações nessa categoria que ainda não foram salvas.
              </p>
              <div className="space-y-2">
                <button
                  onClick={async () => {
                    const destino = confirmSair;
                    setConfirmSair(null);
                    const ok = await salvarCategoriaAtual();
                    if (ok && destino) navigate({ to: "/empire-play/forum", search: { tab: destino.tab, id: destino.topicId } });
                  }}
                  className="w-full py-3 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider"
                >
                  Salvar e visitar
                </button>
                <button
                  onClick={() => {
                    const destino = confirmSair;
                    setConfirmSair(null);
                    if (destino) navigate({ to: "/empire-play/forum", search: { tab: destino.tab, id: destino.topicId } });
                  }}
                  className="w-full py-3 rounded-full bg-superficie-1 border border-linha font-black text-xs uppercase tracking-wider"
                >
                  Visitar sem salvar
                </button>
                <button
                  onClick={() => setConfirmSair(null)}
                  className="w-full py-3 rounded-full text-muted-foreground font-black text-xs uppercase tracking-wider"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // === VIEW 1.5: pergunta de performance (antes de liberar as categorias) ===
  if (awardId && perfGateStep) {
    return (
      <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
        <header className="flex items-center gap-3 mb-6">
          <button
            onClick={() => {
              if (perfGateStep === "artistas") setPerfGateStep("pergunta");
              else if (perfGateStep === "termo") setPerfGateStep("artistas");
              else {
                setAwardId(null);
                setDetalhes(null);
                setCategorias(null);
              }
            }}
            className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center shrink-0"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h1 className="text-lg font-black uppercase tracking-tight truncate">{detalhes?.premiacao || "Performance"}</h1>
        </header>

        {perfGateStep === "pergunta" && (
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-linha text-center">
              <Mic2 className="size-8 text-primary mx-auto mb-3" />
              <p className="text-sm font-bold mb-1">Algum artista seu vai performar?</p>
              <p className="text-xs text-muted-foreground">
                Você pode registrar a performance de um ou mais dos seus artistas nessa premiação.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={responderPerformanceNao}
                disabled={perfEnviando}
                className="py-3.5 rounded-full bg-superficie-1 border border-linha font-black text-xs uppercase tracking-wider disabled:opacity-50"
              >
                Não
              </button>
              <button
                onClick={() => {
                  haptic.selection();
                  setPerfGateStep("artistas");
                }}
                disabled={perfEnviando}
                className="py-3.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40"
              >
                Sim
              </button>
            </div>
          </div>
        )}

        {perfGateStep === "artistas" && (
          <div className="space-y-5">
            <p className="text-xs text-muted-foreground">Selecione quais dos seus artistas vão performar (pode marcar mais de um):</p>
            <div className="space-y-2">
              {(perfStatus?.artistas || []).map((nome) => {
                const marcado = perfArtistasSel.includes(nome);
                return (
                  <button
                    key={nome}
                    onClick={() => {
                      haptic.selection();
                      setPerfArtistasSel((prev) => (marcado ? prev.filter((n) => n !== nome) : [...prev, nome]));
                    }}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                      marcado ? "bg-primary/10 border-primary/50" : "bg-white/[0.03] border-linha"
                    }`}
                  >
                    <div
                      className={`size-5 rounded-md border shrink-0 grid place-items-center ${
                        marcado ? "bg-primary border-primary" : "border-linha-4"
                      }`}
                    >
                      {marcado && <Check className="size-3.5 text-primary-foreground" />}
                    </div>
                    <span className="text-sm font-bold">{nome}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => {
                if (perfArtistasSel.length === 0) {
                  toast.error("Selecione pelo menos um artista.");
                  return;
                }
                haptic.selection();
                setPerfGateStep("termo");
              }}
              className="w-full py-3.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider"
            >
              Continuar
            </button>
          </div>
        )}

        {perfGateStep === "termo" && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-linha">
              <p className="text-xs leading-relaxed text-muted-foreground">{perfStatus?.termoTexto}</p>
            </div>
            <button
              onClick={() => setPerfAceite((v) => !v)}
              className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-linha text-left"
            >
              <div
                className={`size-5 rounded-md border shrink-0 grid place-items-center ${
                  perfAceite ? "bg-primary border-primary" : "border-linha-4"
                }`}
              >
                {perfAceite && <Check className="size-3.5 text-primary-foreground" />}
              </div>
              <span className="text-xs font-bold">Aceito</span>
            </button>
            <button
              onClick={enviarAceitePerformance}
              disabled={!perfAceite || perfEnviando}
              className="w-full py-3.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              {perfEnviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Enviar
            </button>
          </div>
        )}
      </div>
    );
  }

  // === VIEW 1.75: termo de integridade do voto (obrigatório, uma vez só) ===
  if (awardId && perfGateStep === null && termoVoto !== null && !termoVoto.aceito) {
    return (
      <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
        <header className="flex items-center gap-3 mb-6">
          <button
            onClick={() => {
              setAwardId(null);
              setDetalhes(null);
              setCategorias(null);
            }}
            className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center shrink-0"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h1 className="text-lg font-black uppercase tracking-tight truncate">{detalhes?.premiacao || "Votação"}</h1>
        </header>

        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-linha">
            <p className="text-xs leading-relaxed text-muted-foreground">{termoVoto.texto}</p>
          </div>
          <button
            onClick={() => setTermoVotoCheck((v) => !v)}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-linha text-left"
          >
            <div
              className={`size-5 rounded-md border shrink-0 grid place-items-center ${
                termoVotoCheck ? "bg-primary border-primary" : "border-linha-4"
              }`}
            >
              {termoVotoCheck && <Check className="size-3.5 text-primary-foreground" />}
            </div>
            <span className="text-xs font-bold">Aceito</span>
          </button>
          <button
            onClick={aceitarTermoVoto}
            disabled={!termoVotoCheck || termoVotoEnviando}
            className="w-full py-3.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
          >
            {termoVotoEnviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Continuar
          </button>
        </div>
      </div>
    );
  }

  // === VIEW 2: categorias do award ===
  if (awardId) {
    if (categorias !== null && (perfStatus === null || termoVoto === null)) {
      return (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      );
    }
    return (
      <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
        <header className="flex items-center gap-3 mb-6">
          <button
            onClick={() => {
              setAwardId(null);
              setDetalhes(null);
              setCategorias(null);
            }}
            className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h1 className="text-lg font-black uppercase tracking-tight truncate flex-1">{detalhes?.premiacao || "Votação"}</h1>
        </header>

        {perfStatus?.resposta === "nao" && (
          <button
            onClick={meArrependiPerformance}
            className="w-full flex items-center justify-center gap-1.5 mb-4 py-2.5 rounded-full bg-fundo-ambar-500-10 border border-linha-ambar-500-25 text-texto-ambar-300 text-[11px] font-black uppercase tracking-wider"
          >
            <Mic2 className="size-3.5" /> Me arrependi, quero performar
          </button>
        )}

        {detalhes?.status !== "aberto" && (
          <div className="mb-4 p-3 rounded-xl bg-fundo-ambar-500-10 border border-linha-ambar-500-20 text-[11px] text-texto-ambar-300">
            {detalhes?.status === "agendado" ? `Votação abre em ${detalhes.abertura}.` : "Período de votação encerrado."}
          </div>
        )}

        {categorias === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-2">
            {categorias.map((c, i) => (
              <button
                key={c.categoria}
                onClick={() => carregarCategoria(i)}
                className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-linha hover:bg-white/[0.06] transition-all text-left"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold">{c.categoria}</p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {c.tipo === "nota" ? "Avalie com nota de 5 a 10" : "Escolha múltiplos indicados"}
                  </p>
                </div>
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // === VIEW 1: lista de premiações com votação ===
  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
      <header className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate({ to: "/perfil" })}
          className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center"
        >
          <ChevronLeft className="size-5" />
        </button>
        <h1 className="text-lg font-black uppercase tracking-tight">Votação</h1>
      </header>

      {awards === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : awards.length === 0 ? (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-linha text-center text-xs text-muted-foreground">
          Nenhuma votação disponível no momento.
        </div>
      ) : (
        <div className="space-y-3">
          {awards.map((a) => (
            <button
              key={a.id}
              onClick={() => abrirAward(a)}
              className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-linha hover:bg-white/[0.06] transition-all text-left overflow-hidden"
            >
              {resolveImg(a.capaUrl) ? (
                <img src={resolveImg(a.capaUrl)} alt="" className="size-14 rounded-xl object-cover shrink-0" />
              ) : (
                <div className="size-14 rounded-xl bg-primary/15 text-primary grid place-items-center shrink-0">
                  <Trophy className="size-6" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black uppercase tracking-tight truncate">{a.premiacao}</p>
                <p className="text-[11px] text-muted-foreground">
                  {a.status === "aberto"
                    ? `Votação aberta até ${a.encerramento}`
                    : a.status === "agendado"
                      ? `Abre em ${a.abertura}`
                      : "Votação encerrada"}
                </p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
