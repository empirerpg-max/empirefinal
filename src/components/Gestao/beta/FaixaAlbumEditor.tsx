// Fase 8, entrega 2: a peça de UMA faixa de álbum do Beta, usada por "Novo álbum" e por
// "Substituir nos Charts". Os mesmos campos do `FaixaEditor` da tela de hoje
// (`components/EmpirePlay/Gestao.tsx:242-448`, que não pode ser editada) mais o "Disco desta faixa"
// que a tela de hoje desenha fora dela (Gestao.tsx:2962-3010).
//
// Só desenha e chama `aoMudar(patch)`: não valida nada nem monta payload — as regras moram em
// `src/lib/gestao/novoAlbum.ts`. Quem chama decide `pedeFoco` com `faixaExigeFoco(faixa, retroativo)`
// e `multidisco` com `TIPOS_ALBUM_MULTIDISCO.includes(tipo)`.
//
// Cada faixa é uma sanfona. Os ids dos campos derivam de `faixa.num`: a peça aparece N vezes na
// mesma tela e id repetido faria o rótulo apontar para o campo errado.
import { useEffect, useRef, useState } from "react";
import { Folha } from "@/components/Beta/Folha";
import { BOTAO_SEC, BOTAO_PRI, AREA_EDITOR, CAMPO_EDITOR, CAMPO_EDITOR_BASE, Grupo, LinhaCampo } from "@/components/Lancamento/beta/PecasEditor";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { TIPOS_MUSICA, TIPOS_SINGLE } from "@/lib/gestao/novaMusica";
import type { FaixaAlbum } from "@/lib/gestao/novoAlbum";

/** Gestao.tsx:405 — até 5 participantes por faixa. */
const MAX_PARTICIPANTES_FAIXA = 5;
/** Gestao.tsx:359-361 — a busca mostra no máximo 20 músicas. */
const MAX_RESULTADOS = 20;

type Qual = "single" | "musica" | "foco" | null;

const ROTULO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";

function ListaOpcoes({ opcoes, atual, aoEscolher }: { opcoes: string[]; atual: string; aoEscolher: (v: string) => void }) {
  return (
    <div className="space-y-2">
      {opcoes.map((o) => (
        <button
          key={o}
          type="button"
          data-opcao={o}
          aria-pressed={o === atual}
          onClick={() => aoEscolher(o)}
          className={`flex min-h-11 w-full min-w-0 items-center rounded-xl px-4 text-left text-[14px] font-bold ${o === atual ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
        >
          <span className="min-w-0 truncate">{o}</span>
        </button>
      ))}
    </div>
  );
}

/** `ArtistaParticipanteInput` não aceita `aria-label`; o nome entra direto no <input> dele. */
function CampoParticipante({ nome, valor, aoMudar }: { nome: string; valor: string; aoMudar: (v: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    raiz.current?.querySelector("input")?.setAttribute("aria-label", nome);
  });
  return (
    <div ref={raiz} className="min-w-0 flex-1">
      <ArtistaParticipanteInput value={valor} onChange={aoMudar} placeholder={nome} className={CAMPO_EDITOR} />
    </div>
  );
}

export function FaixaAlbumEditor({
  faixa,
  aoMudar,
  multidisco,
  pedeFoco,
  catalogo,
  rotulo,
  numeroVisivel,
}: {
  faixa: FaixaAlbum;
  aoMudar: (patch: Partial<FaixaAlbum>) => void;
  /** Tipo Deluxe/Edição Especial: mostra "Disco desta faixa". */
  multidisco: boolean;
  /** A faixa sai como single agora: mostra o foco (obrigatório). Quem chama usa `faixaExigeFoco`. */
  pedeFoco: boolean;
  /** Músicas já lançadas nos charts, para a faixa "Já lançada". */
  catalogo: ReadonlyArray<{ label: string }>;
  /** "Faixa #N" ou "Nova faixa #N". */
  rotulo: string;
  /** O número que a pessoa VÊ na faixa (placeholder do título). `faixa.num` continua o identificador e o do POST. */
  numeroVisivel: number;
}) {
  const [aberta, setAberta] = useState(true);
  const [folha, setFolha] = useState<Qual>(null);
  const id = `faixa-${faixa.num}`;
  const participantes = faixa.participantes || [];
  const discoAtual = faixa.disco && faixa.disco > 0 ? faixa.disco : 1;
  const consulta = (faixa.buscaQuery || "").trim().toLowerCase();
  const achadas = consulta ? catalogo.filter((m) => m.label.toLowerCase().includes(consulta)) : [];
  const abrirFolha = (qual: Exclude<Qual, null>, nome: string) => (
    <button type="button" aria-label={`Editar ${nome} (${rotulo})`} onClick={() => setFolha(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );

  return (
    <div data-faixa={faixa.num} className="mx-4 min-w-0 overflow-hidden rounded-2xl bg-superficie-1">
      <button
        type="button"
        aria-expanded={aberta}
        aria-controls={`${id}-corpo`}
        onClick={() => setAberta(!aberta)}
        className="flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[14.5px] font-bold text-destaque">{rotulo}</b>
          {!aberta && (
            <small className="block truncate text-[12px] text-texto-secundario">{faixa.titulo.trim() || "Sem título"}</small>
          )}
        </span>
        <ChevronDown className={`size-5 shrink-0 text-texto-secundario transition-transform ${aberta ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {aberta && (
        <div id={`${id}-corpo`} className="min-w-0 space-y-4 px-4 pb-4">
          <fieldset className="min-w-0">
            <legend className="sr-only">{`Origem da ${rotulo}`}</legend>
            <div className="flex min-w-0 flex-wrap gap-2">
              {[
                { valor: true, nome: "Inédita" },
                { valor: false, nome: "Já lançada" },
              ].map((o) => (
                <label
                  key={o.nome}
                  className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full px-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-destaque text-[13px] font-bold ${faixa.inedita === o.valor ? "bg-destaque text-background" : "bg-superficie-2 text-foreground"}`}
                >
                  <input
                    type="radio"
                    name={`${id}-origem`}
                    checked={faixa.inedita === o.valor}
                    onChange={() => aoMudar({ inedita: o.valor, titulo: "", buscaQuery: "" })}
                    className="sr-only"
                  />
                  <span className="min-w-0 truncate">{o.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {faixa.inedita ? (
            <>
              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-titulo`} className={ROTULO}>Título</label>
                <input
                  id={`${id}-titulo`}
                  type="text"
                  value={faixa.titulo}
                  onChange={(ev) => aoMudar({ titulo: ev.target.value })}
                  placeholder={`Título da faixa #${numeroVisivel}`}
                  className={CAMPO_EDITOR}
                />
              </div>

              <Grupo>
                <LinhaCampo rotulo="Tipo de single" valor={faixa.tipoSingle || "TRACKLIST ALBUM"} acao={abrirFolha("single", "tipo de single")} />
                <LinhaCampo rotulo="Tipo de música" valor={faixa.tipoMusica || "SOLO"} acao={abrirFolha("musica", "tipo de música")} />
              </Grupo>

              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-link`} className={ROTULO}>Áudio (link do Drive ou YouTube)</label>
                <input
                  id={`${id}-link`}
                  type="text"
                  value={faixa.mediaUrl || ""}
                  onChange={(ev) => aoMudar({ mediaUrl: ev.target.value })}
                  placeholder="Link do Drive ou YouTube (áudio)"
                  className={CAMPO_EDITOR}
                />
                <p className="text-[11px] font-bold uppercase text-texto-secundario">ou</p>
                <div className="flex min-w-0 items-center gap-2">
                  <input
                    id={`${id}-arquivo`}
                    type="file"
                    accept="audio/*,video/*"
                    className="sr-only"
                    onChange={(ev) => {
                      const f = ev.target.files?.[0];
                      if (f) aoMudar({ mediaFile: f });
                      // Zera para poder escolher o MESMO arquivo de novo depois de tirá-lo.
                      ev.target.value = "";
                    }}
                  />
                  <label htmlFor={`${id}-arquivo`} className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                    <span className="min-w-0 truncate">{faixa.mediaFile ? `Selecionado: ${faixa.mediaFile.name}` : "Upload de arquivo local"}</span>
                  </label>
                  {faixa.mediaFile && (
                    <button
                      type="button"
                      aria-label={`Tirar o arquivo de áudio (${rotulo})`}
                      onClick={() => aoMudar({ mediaFile: null })}
                      className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                    >
                      <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="min-w-0 space-y-3">
                <span className={ROTULO}>Participantes (Feat, opcional)</span>
                {participantes.map((p, i) => (
                  <div key={i} className="flex min-w-0 items-center gap-2">
                    <CampoParticipante
                      nome={`Artista participante #${i + 1} (${rotulo})`}
                      valor={p}
                      aoMudar={(valor) => {
                        const atualizados = [...participantes];
                        atualizados[i] = valor;
                        aoMudar({ participantes: atualizados });
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`Remover artista participante #${i + 1} (${rotulo})`}
                      onClick={() => aoMudar({ participantes: participantes.filter((_, j) => j !== i) })}
                      className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                    >
                      <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {participantes.length < MAX_PARTICIPANTES_FAIXA && (
                  <button type="button" onClick={() => aoMudar({ participantes: [...participantes, ""] })} className={`${BOTAO_SEC} max-w-full`}>
                    <Plus className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">Adicionar participante</span>
                  </button>
                )}
              </div>

              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-letra`} className={ROTULO}>Letra (opcional)</label>
                <textarea
                  id={`${id}-letra`}
                  rows={3}
                  value={faixa.letra || ""}
                  onChange={(ev) => aoMudar({ letra: ev.target.value })}
                  placeholder="Letra da música (opcional)"
                  className={AREA_EDITOR}
                />
              </div>

              {/* A caixa de marcar de verdade cobre a linha inteira (invisível): o toque acerta 44 px de altura e a
                  largura toda, não os 20 px do desenho. O desenho é o span ao lado, que reage ao `peer`. */}
              <label htmlFor={`${id}-topico`} className="relative flex min-h-11 min-w-0 cursor-pointer items-center gap-3 text-[14px] font-bold text-foreground">
                <input
                  id={`${id}-topico`}
                  type="checkbox"
                  checked={!!faixa.abrirTopico}
                  onChange={(ev) => aoMudar({ abrirTopico: ev.target.checked })}
                  className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                />
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md border-2 border-texto-secundario bg-superficie-2 text-background peer-checked:border-destaque peer-checked:bg-destaque peer-focus-visible:ring-2 peer-focus-visible:ring-destaque [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                <span className="min-w-0 break-words">Abrir tópico próprio pra essa faixa no fórum (senão ela fica só dentro do álbum)</span>
              </label>

              {pedeFoco && (
                <Grupo>
                  <LinhaCampo rotulo="Foco do lançamento" valor={faixa.foco || "Escolher"} acao={abrirFolha("foco", "foco do lançamento")} />
                </Grupo>
              )}
            </>
          ) : faixa.titulo ? (
            <div className="flex min-w-0 items-center gap-2 rounded-xl bg-superficie-2 pl-4">
              <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-foreground">{faixa.titulo}</span>
              <button
                type="button"
                aria-label={`Trocar a música (${rotulo})`}
                onClick={() => aoMudar({ titulo: "", buscaQuery: "" })}
                className={`${BOTAO_SEC} shrink-0`}
              >
                <span className="min-w-0 truncate">Trocar</span>
              </button>
            </div>
          ) : (
            <div className="min-w-0 space-y-2">
              <label htmlFor={`${id}-busca`} className={ROTULO}>Música já lançada</label>
              <input
                id={`${id}-busca`}
                type="text"
                value={faixa.buscaQuery || ""}
                onChange={(ev) => aoMudar({ buscaQuery: ev.target.value })}
                placeholder="Busque a música já lançada nos charts..."
                className={CAMPO_EDITOR}
              />
              {consulta && (
                <div className="max-h-56 min-w-0 space-y-2 overflow-y-auto">
                  {achadas.slice(0, MAX_RESULTADOS).map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      data-musica={m.label}
                      onClick={() => aoMudar({ titulo: m.label, buscaQuery: "" })}
                      className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 text-left text-[14px] text-foreground"
                    >
                      <span className="min-w-0 truncate">{m.label}</span>
                    </button>
                  ))}
                  {achadas.length === 0 && (
                    <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada nos charts.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {multidisco && (
            <div className="flex min-w-0 items-center gap-3">
              <label htmlFor={`${id}-disco`} className={`${ROTULO} min-w-0 flex-1`}>Disco desta faixa</label>
              <input
                id={`${id}-disco`}
                type="number"
                min={1}
                max={20}
                value={discoAtual}
                onChange={(ev) => aoMudar({ disco: Math.max(1, parseInt(ev.target.value, 10) || 1) })}
                className={`${CAMPO_EDITOR_BASE} w-20 shrink-0 text-center`}
              />
            </div>
          )}
        </div>
      )}

      <Folha aberto={folha === "single"} titulo="Tipo de single" aoFechar={() => setFolha(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="single">
            <ListaOpcoes opcoes={TIPOS_SINGLE} atual={faixa.tipoSingle || "TRACKLIST ALBUM"} aoEscolher={(v) => { aoMudar({ tipoSingle: v }); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={folha === "musica"} titulo="Tipo de música" aoFechar={() => setFolha(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="musica">
            <ListaOpcoes opcoes={TIPOS_MUSICA} atual={faixa.tipoMusica || "SOLO"} aoEscolher={(v) => { aoMudar({ tipoMusica: v }); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={folha === "foco"} titulo="Foco do lançamento" aoFechar={() => setFolha(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="foco" className="space-y-3">
            <FocoSelect value={faixa.foco || ""} onChange={(v) => aoMudar({ foco: v })} obrigatorio className={CAMPO_EDITOR} />
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full min-w-0`}>
              <span className="min-w-0 truncate">Pronto</span>
            </button>
          </div>
        )}
      </Folha>
    </div>
  );
}
