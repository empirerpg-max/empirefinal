import { useEffect, useMemo, useState } from "react";
import { X, Loader2, ImagePlus, Sparkles, Check, Wand2, ListChecks, Music2, Building2, Landmark } from "lucide-react";
import { fmtMoney } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { haptic } from "@/lib/telegram";
import { useImageCrop } from "@/hooks/use-image-crop";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";

interface LocalTurne {
  continente: string;
  cidade: string;
  local: string;
  categoria: string;
  capacidade: number;
  precoIngresso: number;
  repasseIngresso: number;
  lucroMaximo: number;
}

const CATEGORIA_STYLE: Record<string, { icon: React.ReactNode; classes: string }> = {
  Club: { icon: <Music2 className="size-4" />, classes: "bg-fundo-fucsia-500-15 text-texto-fucsia-300 border-linha-fucsia-500-30" },
  Arena: { icon: <Building2 className="size-4" />, classes: "bg-fundo-ceu-500-15 text-texto-ceu-300 border-linha-ceu-500-30" },
  Estádio: { icon: <Landmark className="size-4" />, classes: "bg-fundo-ambar-500-15 text-texto-ambar-300 border-linha-ambar-500-30" },
};

function categoriaStyle(categoria: string) {
  return (
    CATEGORIA_STYLE[categoria] || {
      icon: <Building2 className="size-4" />,
      classes: "bg-superficie-2 text-texto-secundario-3 border-linha-4",
    }
  );
}

// Gera automaticamente `qtd` locais tentando aproximar a soma do lucro
// máximo de cada um ao "valorAlvo" total informado — greedy por show, sempre
// pegando o local ainda não escolhido mais próximo da média alvo restante.
function gerarLocaisAutomaticos(todos: LocalTurne[], qtd: number, valorAlvo: number): string[] {
  if (qtd <= 0 || todos.length === 0) return [];
  const disponiveis = [...todos];
  const escolhidos: LocalTurne[] = [];
  let restanteAlvo = valorAlvo;
  for (let i = 0; i < qtd && disponiveis.length > 0; i++) {
    const showsRestantes = qtd - i;
    const mediaAlvo = restanteAlvo / showsRestantes;
    disponiveis.sort((a, b) => Math.abs(a.lucroMaximo - mediaAlvo) - Math.abs(b.lucroMaximo - mediaAlvo));
    const pick = disponiveis.shift()!;
    escolhidos.push(pick);
    restanteAlvo -= pick.lucroMaximo;
  }
  return escolhidos.map((l) => l.local);
}

export function CreateTourSheet({
  telegramId,
  artistas,
  onClose,
  onCreated,
}: {
  telegramId: string;
  artistas: string[];
  onClose: () => void;
  onCreated: (idUnico: string) => void;
}) {
  const [artista, setArtista] = useState(artistas[0] || "");
  const [nomeTurne, setNomeTurne] = useState("");
  const [locais, setLocais] = useState<LocalTurne[]>([]);
  const locaisScroll = useDragScroll<HTMLDivElement>();
  const [loadingLocais, setLoadingLocais] = useState(true);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [intervaloDias, setIntervaloDias] = useState(3);
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  // Duas formas de espaçar os shows: por intervalo fixo entre eles (como já
  // era) ou escolhendo direto a data de término, com os shows distribuídos
  // em espaçamento igual dentro desse período.
  const [modoData, setModoData] = useState<"intervalo" | "periodo">("intervalo");
  const [dataTermino, setDataTermino] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().slice(0, 10);
  });
  const [capaUrl, setCapaUrl] = useState("");
  const [uploadingCapa, setUploadingCapa] = useState(false);
  const [sim, setSim] = useState<{ lucroMinimo: number; lucroMaximo: number } | null>(null);
  const [metaLucro, setMetaLucro] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState("");

  const [modo, setModo] = useState<"manual" | "auto">("manual");
  const [continenteAtivo, setContinenteAtivo] = useState<string | null>(null);
  const [autoQtd, setAutoQtd] = useState(6);
  const [autoValorAlvo, setAutoValorAlvo] = useState(5000000);

  useEffect(() => {
    fetch("/api/turnes/locais")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success) {
          setLocais(res.data || []);
          const primeiroContinente = res.data?.[0]?.continente;
          if (primeiroContinente) setContinenteAtivo(primeiroContinente);
        }
      })
      .finally(() => setLoadingLocais(false));
  }, []);

  const continentes = useMemo(() => {
    const set = new Set<string>();
    for (const l of locais) set.add(l.continente || "Outros");
    return Array.from(set);
  }, [locais]);

  const locaisDoContinente = useMemo(
    () => locais.filter((l) => (l.continente || "Outros") === continenteAtivo),
    [locais, continenteAtivo],
  );

  useEffect(() => {
    const nomes = Array.from(selecionados);
    if (nomes.length === 0) {
      setSim(null);
      return;
    }
    const t = setTimeout(() => {
      fetch("/api/turnes/simular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locais: nomes }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success) {
            setSim(res.data);
            setMetaLucro((prev) => {
              const clamped = Math.min(Math.max(prev, res.data.lucroMinimo), res.data.lucroMaximo);
              return clamped || res.data.lucroMinimo;
            });
          }
        });
    }, 300);
    return () => clearTimeout(t);
  }, [selecionados]);

  function toggleLocal(nome: string) {
    haptic.selection();
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(nome)) next.delete(nome);
      else next.add(nome);
      return next;
    });
  }

  function handleGerarAutomatico() {
    if (locais.length === 0) return;
    haptic.selection();
    const nomes = gerarLocaisAutomaticos(locais, autoQtd, autoValorAlvo);
    setSelecionados(new Set(nomes));
    setModo("manual");
  }

  // Card de turnê na listagem exibe a capa em aspect-[16/8.5], não 16:9 —
  // o corte precisa bater com essa proporção exata.
  const { cropModal: capaCropModal, cropImage: cropCapa } = useImageCrop({
    targetW: 1280,
    targetH: 680,
    shape: "square",
    title: "Editar capa da turnê",
  });

  async function handleUploadCapa(file: File) {
    setUploadingCapa(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "turnes");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) setCapaUrl(data.data.fileUrl);
      else setErro("Não deu pra enviar a capa. Tente de novo.");
    } catch {
      setErro("Não deu pra enviar a capa. Tente de novo.");
    } finally {
      setUploadingCapa(false);
    }
  }

  async function handleSubmit() {
    if (!artista) return setErro("Escolha o artista.");
    if (!nomeTurne.trim()) return setErro("Dê um nome pra turnê.");
    if (selecionados.size === 0) return setErro("Escolha pelo menos um local.");
    setErro("");
    setSubmitting(true);
    try {
      const [ano, mes, dia] = dataInicio.split("-");
      const [anoF, mesF, diaF] = dataTermino.split("-");
      const res = await fetch("/api/turnes/criar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegramId,
          artista,
          nomeTurne: nomeTurne.trim(),
          capaUrl,
          metaLucro,
          dataInicio: `${dia}/${mes}/${ano}`,
          ...(modoData === "periodo"
            ? { dataTermino: `${diaF}/${mesF}/${anoF}` }
            : { intervaloDias }),
          locais: Array.from(selecionados),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        haptic.selection();
        onCreated(data.data.idUnico);
      } else {
        setErro(data?.error || "Não deu pra criar a turnê.");
      }
    } catch {
      setErro("Não deu pra criar a turnê.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[150] bg-fundo-neutro-950-98 backdrop-blur-3xl flex flex-col animate-in slide-in-from-bottom overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-linha flex items-center justify-between bg-fundo-neutro-900-90 shrink-0">
        <div>
          <span className="text-[10px] font-mono font-black uppercase text-primary/80 block">
            Nova Turnê
          </span>
          <h2 className="text-lg sm:text-xl font-black text-texto-sobre-midia">Planeje sua turnê</h2>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-sobre-midia transition"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 pb-4">
        {artistas.length > 1 && (
          <section>
            <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">Artista</label>
            <select
              value={artista}
              onChange={(e) => setArtista(e.target.value)}
              className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
            >
              {artistas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </section>
        )}

        <section>
          <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
            Nome da turnê
          </label>
          <input
            type="text"
            value={nomeTurne}
            onChange={(e) => setNomeTurne(e.target.value)}
            placeholder="Ex: World Domination Tour"
            className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal placeholder-neutral-600"
          />
        </section>

        <section>
          <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
            Capa da turnê
          </label>
          <div className="flex items-center gap-3">
            <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha overflow-hidden shrink-0 grid place-items-center">
              {capaUrl ? (
                <SmartImg src={capaUrl} size={200} alt="Capa" className="size-full object-cover" fallback={<ImagePlus className="size-6 text-texto-neutro-600" />} />
              ) : (
                <ImagePlus className="size-6 text-texto-neutro-600" />
              )}
            </div>
            <label className="px-4 py-2.5 rounded-xl bg-superficie-1 hover:bg-superficie-2 text-texto-principal text-xs font-black uppercase cursor-pointer transition">
              {uploadingCapa ? "Enviando..." : "Escolher imagem"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingCapa}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const cropped = await cropCapa(f);
                  if (cropped) handleUploadCapa(cropped);
                }}
              />
            </label>
          </div>
        </section>

        <section>
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-fundo-neutro-900 border border-linha mb-3">
            <button
              onClick={() => setModoData("intervalo")}
              className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase transition ${
                modoData === "intervalo" ? "bg-primary text-primary-foreground" : "text-texto-secundario-4"
              }`}
            >
              Por espaçamento
            </button>
            <button
              onClick={() => setModoData("periodo")}
              className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase transition ${
                modoData === "periodo" ? "bg-primary text-primary-foreground" : "text-texto-secundario-4"
              }`}
            >
              Por data de término
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
                Data de início
              </label>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
              />
            </div>
            {modoData === "intervalo" ? (
              <div>
                <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
                  Espaçamento (dias)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={intervaloDias}
                  onChange={(e) => setIntervaloDias(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
                />
              </div>
            ) : (
              <div>
                <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
                  Data de término
                </label>
                <input
                  type="date"
                  min={dataInicio}
                  value={dataTermino}
                  onChange={(e) => setDataTermino(e.target.value)}
                  className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
                />
              </div>
            )}
          </div>
          <p className="text-[10px] text-texto-secundario-2 mt-1.5 leading-snug">
            {modoData === "intervalo"
              ? "Quantos dias de descanso entre um show e o próximo. Com 3, a agenda fica: dia 1, dia 4, dia 7..."
              : "Os shows são distribuídos em espaçamento igual entre a data de início e a de término escolhidas."}
          </p>
        </section>

        <section>
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-fundo-neutro-900 border border-linha mb-4">
            <button
              onClick={() => setModo("manual")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-black uppercase transition ${
                modo === "manual" ? "bg-primary text-primary-foreground" : "text-texto-secundario-4"
              }`}
            >
              <ListChecks className="size-3.5" />
              Escolher locais
            </button>
            <button
              onClick={() => setModo("auto")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-black uppercase transition ${
                modo === "auto" ? "bg-primary text-primary-foreground" : "text-texto-secundario-4"
              }`}
            >
              <Wand2 className="size-3.5" />
              Gerar automático
            </button>
          </div>

          {modo === "auto" ? (
            <div className="rounded-2xl bg-superficie-1 border border-linha p-4 space-y-4">
              <p className="text-[11px] text-texto-secundario-4 leading-snug">
                Diga quantos shows quer e um lucro máximo aproximado — o app escolhe os locais que mais
                se aproximam disso pra você. Dá pra ajustar manualmente depois.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
                    Quantidade de shows
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={locais.length || 40}
                    value={autoQtd}
                    onChange={(e) => setAutoQtd(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
                    Lucro máximo desejado
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={autoValorAlvo}
                    onChange={(e) => setAutoValorAlvo(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal"
                  />
                </div>
              </div>
              <button
                onClick={handleGerarAutomatico}
                disabled={loadingLocais}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <Wand2 className="size-4" />
                Gerar {autoQtd} shows
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-black uppercase text-texto-secundario-4">
                  {selecionados.size} selecionados
                </span>
              </div>
              {loadingLocais ? (
                <div className="flex justify-center py-10 opacity-50">
                  <Loader2 className="size-6 animate-spin" />
                </div>
              ) : (
                <>
                  <div
                    ref={locaisScroll.ref}
                    className="flex gap-2 overflow-x-auto pb-1 mb-3 -mx-1 px-1 cursor-grab active:cursor-grabbing select-none"
                  >
                    <StickyScrollArrowLeft show={locaisScroll.canScrollLeft} onClick={() => locaisScroll.scrollByAmount(-1)} />
                    <StickyScrollArrowRight show={locaisScroll.canScrollRight} onClick={() => locaisScroll.scrollByAmount(1)} />
                    {continentes.map((c) => (
                      <button
                        key={c}
                        onClick={() => setContinenteAtivo(c)}
                        className={`shrink-0 px-3.5 py-2 rounded-full text-[11px] font-black uppercase whitespace-nowrap transition border ${
                          continenteAtivo === c
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-superficie-1 text-texto-secundario-4 border-linha"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {locaisDoContinente.map((l) => {
                      const checked = selecionados.has(l.local);
                      const style = categoriaStyle(l.categoria);
                      return (
                        <button
                          key={l.local}
                          type="button"
                          onClick={() => toggleLocal(l.local)}
                          className={`relative text-left rounded-2xl border p-3.5 transition overflow-hidden ${
                            checked
                              ? "bg-primary/10 border-primary shadow-[0_0_0_1px_rgba(var(--primary),0.4)]"
                              : "bg-fundo-neutro-900-60 border-linha-2 hover:border-linha-4"
                          }`}
                        >
                          {checked && (
                            <div className="absolute top-2.5 right-2.5 size-5 rounded-full bg-primary grid place-items-center">
                              <Check className="size-3.5 text-black" />
                            </div>
                          )}
                          <div
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-black uppercase mb-2 ${style.classes}`}
                          >
                            {style.icon}
                            {l.categoria}
                          </div>
                          <p className="text-xs font-bold text-texto-principal leading-tight mb-0.5 pr-6">{l.local}</p>
                          <p className="text-[10px] text-texto-secundario-2 mb-2">{l.cidade}</p>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-texto-secundario-4">
                              {l.capacidade.toLocaleString("pt-BR")} lugares
                            </span>
                            <span className="font-black text-texto-esmeralda-400">
                              {fmtMoney(l.capacidade * l.repasseIngresso)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </section>

        {sim && (
          <section className="rounded-2xl bg-superficie-1 border border-linha p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="size-4 text-primary" />
              <p className="text-[11px] font-black uppercase text-texto-secundario-3">Simulação de lucro</p>
            </div>
            <div className="flex justify-between text-xs text-texto-secundario-4 mb-1">
              <span>Mínimo (sem ações)</span>
              <span>Máximo (sold out total)</span>
            </div>
            <div className="flex justify-between font-black text-texto-sobre-midia mb-3">
              <span>{fmtMoney(sim.lucroMinimo)}</span>
              <span>{fmtMoney(sim.lucroMaximo)}</span>
            </div>
            <label className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2 block">
              Sua meta de lucro: <span className="text-primary">{fmtMoney(metaLucro)}</span>
            </label>
            <input
              type="range"
              min={sim.lucroMinimo}
              max={sim.lucroMaximo}
              value={metaLucro}
              onChange={(e) => setMetaLucro(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </section>
        )}

        {erro && <p className="text-xs text-texto-vermelho-400 font-bold">{erro}</p>}
      </div>

      <div className="p-4 sm:p-6 border-t border-linha bg-fundo-neutro-900-95 shrink-0 space-y-2">
        {sim && (
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-texto-secundario-4 px-1">
            <span>
              {selecionados.size} shows selecionados
            </span>
            <span className="text-texto-esmeralda-400">até {fmtMoney(sim.lucroMaximo)}</span>
          </div>
        )}
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm uppercase tracking-wider transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
          Criar turnê
        </button>
      </div>
      {capaCropModal}
    </div>
  );
}
