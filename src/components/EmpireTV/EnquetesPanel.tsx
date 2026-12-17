import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Download, Loader2, Plus } from "lucide-react";
import { api, type EnqueteTV } from "@/lib/api";
import { getStoredLogin } from "@/components/LoginScreen";
import { ScrollRow } from "@/components/ScrollRow";
import { formatarMedia, mediaDaNota, textoVencedorEnquete } from "@/lib/tv/enqueteNota";

function hora(ms: number | null): string {
  if (ms == null) return "";
  return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dataHora(ms: number | null): string {
  if (ms == null) return "";
  return new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/**
 * Texto do vencedor de uma enquete encerrada: a opção, "empate" ou "sem
 * votos"; na Nota, "média 8,5". Vai no aviso "🏁 Enquete encerrada: … · Ver
 * resultado" do chat das duas versões.
 */
export function textoVencedor(e: EnqueteTV): string {
  return textoVencedorEnquete(e);
}

/**
 * Notas da enquete Nota numa fileira: cada nota com toque de 44 px ou mais,
 * dividindo a largura; quando não cabem (0 a 10 no celular), a fileira rola
 * (`ScrollRow`, com as setas).
 */
function FileiraNotas({
  opcoes,
  selecionado,
  children,
}: {
  opcoes: string[];
  selecionado?: number;
  children: (op: string, i: number) => ReactNode;
}) {
  return (
    <ScrollRow rotulo="Notas" selecionado={selecionado != null ? String(selecionado) : undefined} className="mt-1.5">
      {opcoes.map((op, i) => (
        <div key={i} data-scroll-item={String(i)} className="flex-1 basis-0 min-w-12 px-0.5 first:pl-0 last:pr-0">
          {children(op, i)}
        </div>
      ))}
    </ScrollRow>
  );
}

/**
 * Cartão de uma enquete: votar (círculo = escolha única, toca e vota;
 * quadrado = múltipla, marca e toca em Votar), barras com % depois de votar
 * (ou "resultado no fim"), 🏆 nas encerradas e "Encerrar" para admin.
 * Usado na aba Enquetes e, embutido, na faixa do topo do chat.
 */
export function EnqueteCartao({
  enquete: e,
  programaId,
  isAdmin,
  onMudou,
  embutido = false,
  realce = false,
}: {
  enquete: EnqueteTV;
  programaId: string;
  isAdmin: boolean;
  onMudou: () => Promise<void>;
  embutido?: boolean;
  realce?: boolean;
}) {
  const [sel, setSel] = useState<number[]>([]);
  const [mudando, setMudando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  // "Ver quem votou" (só enquete pública): lido sob demanda, nunca no refresh.
  const [votantes, setVotantes] = useState<{ lista: string[][]; total: number } | null>(null);
  const [carregandoVotantes, setCarregandoVotantes] = useState(false);

  const votou = !!e.meuVoto && e.meuVoto.length > 0;
  const podeVotar = e.aberta && (!votou || mudando);
  const multipla = e.tipo === "multipla";
  const nota = e.tipo === "nota";

  useEffect(() => {
    if (!e.aberta) {
      setMudando(false);
      setConfirmando(false);
    }
  }, [e.aberta]);

  const enviar = async (opcoes: number[]) => {
    if (enviando) return;
    if (!getStoredLogin()) {
      toast.error("Entre na sua conta para votar");
      return;
    }
    setEnviando(true);
    try {
      const r = await api.votarEnqueteTV(programaId, e.id, opcoes);
      if (r.ok) {
        toast.success(e.secreto ? "Voto registrado · voto anônimo" : "Voto registrado · voto público");
        setMudando(false);
        setSel([]);
        await onMudou();
      } else if (r.status === 401) {
        toast.error("Entre na sua conta para votar");
      } else if (r.status === 409) {
        toast.error("Enquete encerrada");
        await onMudou();
      } else {
        toast.error(r.erro || "Não deu pra votar. Tente de novo.");
      }
    } finally {
      setEnviando(false);
    }
  };

  const tocarOpcao = (i: number) => {
    if (!podeVotar || enviando) return;
    if (!multipla) {
      void enviar([i]);
      return;
    }
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort((a, b) => a - b)));
  };

  const encerrar = async () => {
    if (encerrando) return;
    setEncerrando(true);
    try {
      const r = await api.encerrarEnqueteTV(programaId, e.id);
      if (r.ok) {
        toast.success("Enquete encerrada · resultado publicado no chat");
        setConfirmando(false);
        await onMudou();
      } else {
        toast.error(r.erro || "Não deu pra encerrar. Tente de novo.");
      }
    } finally {
      setEncerrando(false);
    }
  };

  // Nomes só em enquete pública, e com "resultado só no fim" só depois de encerrar.
  const podeVerVotantes = !embutido && !e.secreto && !(e.soFim && e.aberta);
  useEffect(() => {
    if (!podeVerVotantes) setVotantes(null);
  }, [podeVerVotantes]);
  const verVotantes = async () => {
    if (carregandoVotantes) return;
    setCarregandoVotantes(true);
    try {
      const r = await api.votantesEnqueteTV(programaId, e.id);
      if (r.ok) setVotantes({ lista: r.votantes, total: e.total });
      else toast.error(r.erro || "Não deu pra ver quem votou. Tente de novo.");
    } finally {
      setCarregandoVotantes(false);
    }
  };

  const mostraBarras = !podeVotar && !!e.contagem && !!e.pct;
  const meu = e.meuVoto ?? [];

  let corpo: ReactNode;
  if (nota && podeVotar) {
    // Nota: um toque na nota vota (como a escolha única).
    corpo = (
      <>
        <FileiraNotas opcoes={e.opcoes} selecionado={mudando ? meu[0] : undefined}>
          {(op, i) => (
            <button
              type="button"
              onClick={() => tocarOpcao(i)}
              disabled={enviando}
              data-nota={op}
              aria-label={`Nota ${op}`}
              className={`w-full h-11 px-1 rounded-xl text-[15px] font-extrabold tabular-nums transition active:scale-95 disabled:opacity-60 ${
                mudando && meu.includes(i) ? "bg-primary/15 ring-1 ring-primary/50" : "bg-muted/60 hover:bg-muted"
              }`}
            >
              {op}
            </button>
          )}
        </FileiraNotas>
        {mudando && (
          <button
            type="button"
            onClick={() => { setMudando(false); setSel([]); }}
            className="mt-1.5 px-2 py-1 max-w-full min-w-0 rounded-md text-[11.5px] font-semibold text-muted-foreground hover:text-foreground"
          >
            <span className="block truncate">Cancelar</span>
          </button>
        )}
      </>
    );
  } else if (nota && mostraBarras) {
    // Nota: a média em destaque e as barras por nota (sem 🏆: o resultado é a média).
    const media = mediaDaNota(e.opcoes, e.contagem!);
    corpo = (
      <>
        <div data-media-nota className="flex items-baseline gap-2 mt-1.5 min-w-0">
          {media == null ? (
            <span className="text-[13px] font-semibold text-muted-foreground">{e.aberta ? "Ninguém votou ainda" : "Sem votos"}</span>
          ) : (
            <>
              <span className="shrink-0 text-[12px] font-bold text-muted-foreground">Média</span>
              <b className="shrink-0 text-[24px] font-black leading-none tabular-nums text-foreground">{formatarMedia(media)}</b>
            </>
          )}
        </div>
        {/* Barras por nota em colunas (cabem 11 numa linha, sem empurrar o chat). */}
        <div className="flex items-end gap-1 mt-2 min-w-0">
          {e.opcoes.map((op, i) => {
            const pct = e.pct![i] ?? 0;
            const votos = e.contagem![i] ?? 0;
            const minha = meu.includes(i);
            return (
              <div
                key={i}
                data-barra-nota={op}
                data-minha={minha ? "" : undefined}
                role="img"
                aria-label={`Nota ${op}: ${votos} ${votos === 1 ? "voto" : "votos"}, ${pct}%${minha ? ", seu voto" : ""}`}
                className="flex-1 min-w-0 flex flex-col items-center gap-1"
              >
                <span className="text-[10px] font-semibold leading-none tabular-nums text-muted-foreground">{pct}%</span>
                <div className="relative w-full h-14 rounded-md bg-muted/60 overflow-hidden">
                  <span
                    className={`absolute inset-x-0 bottom-0 ${minha ? "bg-primary/55" : "bg-primary/30"} transition-[height] duration-500`}
                    style={{ height: `${pct}%` }}
                    aria-hidden="true"
                  />
                </div>
                <b className={`text-[12px] leading-none tabular-nums ${minha ? "text-primary" : ""}`}>
                  {minha ? `✓${op}` : op}
                </b>
              </div>
            );
          })}
        </div>
      </>
    );
  } else if (nota) {
    // Votou numa Nota com "resultado só no fim": mostra a própria nota.
    corpo = (
      <FileiraNotas opcoes={e.opcoes} selecionado={meu[0]}>
        {(op, i) => (
          <div
            data-nota={op}
            aria-current={meu.includes(i) ? "true" : undefined}
            className={`grid w-full h-11 px-1 place-items-center rounded-xl text-[15px] font-extrabold tabular-nums ${
              meu.includes(i) ? "bg-primary text-primary-foreground" : "bg-muted/40 text-muted-foreground"
            }`}
          >
            {op}
          </div>
        )}
      </FileiraNotas>
    );
  } else if (podeVotar) {
    corpo = (
      <>
        {e.opcoes.map((op, i) => {
          const marcada = multipla && sel.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => tocarOpcao(i)}
              disabled={enviando}
              aria-pressed={multipla ? marcada : undefined}
              className={`w-full min-w-0 flex items-center gap-2.5 px-2.5 py-2 mt-1.5 rounded-xl text-left text-[13px] font-semibold transition active:scale-[0.99] disabled:opacity-60 ${
                marcada ? "bg-primary/15 ring-1 ring-primary/50" : "bg-muted/60 hover:bg-muted"
              }`}
            >
              <span
                className={`size-5 shrink-0 grid place-items-center border-2 text-[11px] font-black ${
                  multipla ? "rounded-md" : "rounded-full"
                } ${marcada ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60"}`}
                aria-hidden="true"
              >
                {marcada ? "✓" : ""}
              </span>
              <span className="flex-1 min-w-0 break-words">{op}</span>
            </button>
          );
        })}
        {multipla && (
          <button
            type="button"
            onClick={() => void enviar(sel)}
            disabled={enviando || sel.length === 0}
            className="w-full min-w-0 h-9 mt-2 px-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-[0.99] transition"
          >
            {enviando && <Loader2 className="size-4 shrink-0 animate-spin" />}
            <span className="truncate">
              {sel.length > 1 ? `Votar (${sel.length} opções)` : "Votar"}
            </span>
          </button>
        )}
        {mudando && (
          <button
            type="button"
            onClick={() => { setMudando(false); setSel([]); }}
            className="mt-1.5 px-2 py-1 max-w-full min-w-0 rounded-md text-[11.5px] font-semibold text-muted-foreground hover:text-foreground"
          >
            <span className="block truncate">Cancelar</span>
          </button>
        )}
      </>
    );
  } else if (mostraBarras) {
    corpo = e.opcoes.map((op, i) => {
      const pct = e.pct![i] ?? 0;
      const venceu = !e.aberta && e.vencedores.includes(i);
      return (
        <div
          key={i}
          className="relative flex items-center gap-2 px-2.5 py-1.5 mt-1.5 rounded-lg bg-muted/60 overflow-hidden text-[13px] min-w-0"
        >
          <span
            className={`absolute inset-y-0 left-0 ${venceu ? "bg-fundo-ambar-400-30" : "bg-primary/30"} transition-[width] duration-500`}
            style={{ width: `${pct}%` }}
            aria-hidden="true"
          />
          <span className="relative flex-1 min-w-0 break-words font-semibold">
            {meu.includes(i) ? "✓ " : ""}
            {op}
            {venceu ? " 🏆" : ""}
          </span>
          <span className="relative shrink-0 text-[11px] text-muted-foreground">{e.contagem![i] ?? 0}</span>
          <b className="relative shrink-0 w-9 text-right">{pct}%</b>
        </div>
      );
    });
  } else {
    // Votou numa enquete com "resultado só no fim": mostra o próprio voto.
    corpo = e.opcoes.map((op, i) => (
      <div key={i} className="flex items-center gap-2.5 px-2.5 py-1.5 mt-1.5 rounded-lg bg-muted/40 text-[13px] min-w-0">
        <span
          className={`size-5 shrink-0 grid place-items-center border-2 text-[11px] font-black ${multipla ? "rounded-md" : "rounded-full"} ${
            meu.includes(i) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"
          }`}
          aria-hidden="true"
        >
          {meu.includes(i) ? "✓" : ""}
        </span>
        <span className="flex-1 min-w-0 break-words font-semibold">{op}</span>
      </div>
    ));
  }

  const rodape: string[] = [`${e.total} ${e.total === 1 ? "voto" : "votos"}`];
  if (e.aberta && votou && e.soFim) rodape.push("resultado no fim");
  else if (e.aberta && e.soFim && !votou) rodape.push("resultado só no fim");
  if (e.aberta && e.encerraEm != null) rodape.push(`encerra às ${hora(e.encerraEm)}`);
  if (!e.aberta && e.encerradaEm != null) rodape.push(`encerrada às ${hora(e.encerradaEm)}`);

  return (
    <div
      id={embutido ? undefined : `tvenq-${e.id}`}
      className={
        embutido
          ? "min-w-0"
          : `min-w-0 p-3 rounded-2xl border bg-card/60 transition-shadow ${realce ? "border-primary ring-2 ring-primary/50" : "border-border"}`
      }
    >
      <div className="flex items-baseline justify-between gap-2 min-w-0">
        {!embutido && (
          <b className={`shrink-0 text-[12px] ${e.aberta ? "text-primary" : "text-texto-ambar-400"}`}>
            {e.aberta ? "📊 Enquete aberta" : "🏁 Encerrada"}
          </b>
        )}
        <span className="min-w-0 truncate text-[11px] text-muted-foreground">
          {multipla ? "Múltipla escolha" : nota ? `Nota de ${e.opcoes[0] ?? ""} a ${e.opcoes[e.opcoes.length - 1] ?? ""}` : "Escolha única"}
        </span>
      </div>
      <p className="mt-1 font-extrabold text-[14.5px] leading-snug break-words">{e.pergunta}</p>
      <p className="mb-1 text-[11px] text-muted-foreground break-words">
        {e.secreto ? "Voto anônimo — só os totais aparecem" : "Votos públicos"}
      </p>
      {corpo}
      {podeVerVotantes && votantes && (
        <div className="mt-2 p-2 rounded-xl bg-muted/40 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <b className="min-w-0 truncate text-[12px]">Quem votou</b>
            <div className="flex items-center gap-1 shrink-0">
              {votantes.total !== e.total && (
                <button
                  type="button"
                  onClick={() => void verVotantes()}
                  disabled={carregandoVotantes}
                  className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  Atualizar
                </button>
              )}
              <button
                type="button"
                onClick={() => setVotantes(null)}
                className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Ocultar
              </button>
            </div>
          </div>
          {e.opcoes.map((op, i) => {
            const nomes = votantes.lista[i] ?? [];
            return (
              <div key={i} className="min-w-0">
                <span className="block min-w-0 break-words text-[11.5px] font-semibold">
                  {op} <span className="font-normal text-muted-foreground">({nomes.length})</span>
                </span>
                {nomes.length === 0 ? (
                  <span className="block text-[11px] text-muted-foreground">ninguém</span>
                ) : (
                  <div className="flex flex-wrap gap-1 mt-0.5 min-w-0">
                    {nomes.map((nome, k) => (
                      <span
                        key={k}
                        title={nome}
                        className="min-w-0 max-w-[10rem] truncate px-1.5 py-0.5 rounded-md bg-background/70 text-[11px]"
                      >
                        {nome}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-2 min-w-0 text-[11.5px] text-muted-foreground">
        <span className="min-w-0 truncate">{rodape.join(" · ")}</span>
        <div className="flex flex-wrap items-center justify-end gap-1 min-w-0 ml-auto">
          {podeVerVotantes && !votantes && e.total > 0 && (
            <button
              type="button"
              onClick={() => void verVotantes()}
              disabled={carregandoVotantes}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-md font-semibold hover:text-foreground disabled:opacity-50"
            >
              {carregandoVotantes && <Loader2 className="size-3 shrink-0 animate-spin" />}
              <span>Ver quem votou</span>
            </button>
          )}
          {e.aberta && votou && !mudando && (
            <button
              type="button"
              onClick={() => { setMudando(true); setSel(multipla ? [...meu] : []); }}
              className="px-1.5 py-0.5 rounded-md font-semibold hover:text-foreground"
            >
              Mudar voto
            </button>
          )}
          {isAdmin && e.aberta && !confirmando && (
            <button
              type="button"
              onClick={() => setConfirmando(true)}
              className="px-1.5 py-0.5 rounded-md font-extrabold text-texto-vermelho-500 hover:bg-fundo-vermelho-500-10"
            >
              Encerrar
            </button>
          )}
        </div>
      </div>
      {isAdmin && e.aberta && confirmando && (
        <div className="flex items-center gap-2 mt-2 p-2 rounded-xl bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 min-w-0">
          <span className="flex-1 min-w-0 text-[12px] font-semibold">Encerrar e publicar o resultado?</span>
          <button
            type="button"
            onClick={() => setConfirmando(false)}
            disabled={encerrando}
            className="shrink-0 h-8 px-3 rounded-lg text-[12px] font-semibold text-muted-foreground hover:bg-muted"
          >
            Não
          </button>
          <button
            type="button"
            onClick={() => void encerrar()}
            disabled={encerrando}
            className="shrink-0 h-8 px-3 rounded-lg bg-fundo-vermelho-500 text-texto-sobre-midia text-[12px] font-bold flex items-center gap-1 disabled:opacity-60"
          >
            {encerrando && <Loader2 className="size-3.5 shrink-0 animate-spin" />}
            <span>Encerrar</span>
          </button>
        </div>
      )}
    </div>
  );
}

function celulaCsv(v: string | number): string {
  let s = String(v);
  // Planilha não pode ler texto como fórmula (=, +, -, @, tab, CR no começo).
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Planilha (CSV, separador ";" para abrir direto no Excel em português) a partir
 * da lista. Enquete pública ganha a coluna "Votantes" (lida só agora, no
 * download); anônima fica só com os totais.
 */
async function baixarCsv(lista: EnqueteTV[], programaId: string) {
  const votantesPorId = new Map<string, string[][]>();
  for (const e of lista) {
    if (e.secreto || (e.soFim && e.aberta) || e.total === 0) continue;
    const r = await api.votantesEnqueteTV(programaId, e.id);
    if (r.ok) votantesPorId.set(e.id, r.votantes);
  }
  const linhas: (string | number)[][] = [["Pergunta", "Tipo", "Opção", "Votos", "%", "Criada", "Encerrada", "Votantes"]];
  for (const e of lista) {
    const vot = votantesPorId.get(e.id);
    const tipo = e.tipo === "multipla" ? "Múltipla" : e.tipo === "nota" ? "Nota" : "Única";
    e.opcoes.forEach((op, i) => {
      linhas.push([
        e.pergunta,
        tipo,
        op,
        e.contagem ? (e.contagem[i] ?? 0) : "",
        e.pct ? (e.pct[i] ?? 0) : "",
        dataHora(e.criadaEm),
        e.aberta ? "aberta" : dataHora(e.encerradaEm),
        vot ? (vot[i] ?? []).join(", ") : "",
      ]);
    });
    // Nota: uma linha a mais com a média (vazia com "resultado só no fim" aberta ou sem votos).
    if (e.tipo === "nota") {
      const media = e.contagem ? mediaDaNota(e.opcoes, e.contagem) : null;
      linhas.push([e.pergunta, tipo, "Média", media == null ? "" : formatarMedia(media), "", dataHora(e.criadaEm), e.aberta ? "aberta" : dataHora(e.encerradaEm), ""]);
    }
  }
  const csv = "\uFEFF" + linhas.map((l) => l.map(celulaCsv).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `enquetes-${programaId}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Aba "📊 Enquetes" da sala: todas as enquetes (abertas primeiro), com votar e resultados. */
export function EnquetesPanel({
  programaId,
  lista,
  carregado,
  isAdmin,
  onMudou,
  onNova,
  destaqueId,
  onDestaqueConsumido,
  semCabecalho = false,
}: {
  programaId: string;
  lista: EnqueteTV[];
  carregado: boolean;
  isAdmin: boolean;
  onMudou: () => Promise<void>;
  onNova: () => void;
  destaqueId: string | null;
  onDestaqueConsumido: () => void;
  /** Sala do Beta: a folha já mostra o título e o subtítulo. */
  semCabecalho?: boolean;
}) {
  const [realce, setRealce] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false);
  const baixar = async () => {
    if (baixando) return;
    setBaixando(true);
    try {
      await baixarCsv(lista, programaId);
    } finally {
      setBaixando(false);
    }
  };

  // Veio de um aviso do chat: rola até a enquete e realça por um instante.
  const achou = !!destaqueId && lista.some((e) => e.id === destaqueId);
  useEffect(() => {
    if (!destaqueId) return;
    if (!achou) {
      if (carregado) onDestaqueConsumido();
      return;
    }
    const id = destaqueId;
    onDestaqueConsumido();
    setRealce(id);
    requestAnimationFrame(() => {
      document.getElementById(`tvenq-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destaqueId, achou, carregado]);
  useEffect(() => {
    if (!realce) return;
    const t = setTimeout(() => setRealce(null), 1_800);
    return () => clearTimeout(t);
  }, [realce]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="px-3 py-3 space-y-3">
        {!semCabecalho && (
          <div className="min-w-0">
            <b className="block text-[15px]">📊 Enquetes desta sala</b>
            <p className="text-[11.5px] text-muted-foreground mt-0.5">Todas as enquetes desta transmissão, com os resultados guardados.</p>
          </div>
        )}
        {isAdmin && (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => void baixar()}
              disabled={lista.length === 0 || baixando}
              className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-border bg-muted/40 text-[12.5px] font-semibold flex items-center justify-center gap-1.5 hover:bg-muted disabled:opacity-40 transition"
            >
              {baixando ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Download className="size-4 shrink-0" />}
              <span className="truncate">Baixar planilha (CSV)</span>
            </button>
            <button
              type="button"
              onClick={onNova}
              className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <Plus className="size-4 shrink-0" />
              <span className="truncate">Nova enquete</span>
            </button>
          </div>
        )}
        {!carregado ? (
          <div className="flex justify-center py-8 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : lista.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">Nenhuma enquete nesta sala ainda.</p>
        ) : (
          lista.map((e) => (
            <EnqueteCartao
              key={e.id}
              enquete={e}
              programaId={programaId}
              isAdmin={isAdmin}
              onMudou={onMudou}
              realce={realce === e.id}
            />
          ))
        )}
      </div>
    </div>
  );
}
