// Editor de UMA faixa do álbum (fase 8, entrega 3a — Tarefas 5 e 6). Reproduz o comportamento do
// `FaixaEditor` da tela de hoje (`Gestao.tsx` ~242–446, que não pode ser editado): faixa inédita
// (título, tipos, áudio por link OU arquivo, participantes, letra, tópico, foco) e faixa já lançada
// (busca nas músicas em chart do jogador). A roupa é das peças do Beta, no molde da Nova música.
import { useEffect, useId, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { BOTAO_PRI, BOTAO_SEC, AREA_EDITOR, CAMPO_EDITOR, Grupo, LinhaCampo } from "@/components/Lancamento/beta/PecasEditor";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { LoadErrorState } from "@/components/LoadErrorState";
import { TIPOS_MUSICA, TIPOS_SINGLE } from "@/lib/gestao/novaMusica";
import type { FaixaAlbum as DadosFaixa } from "@/lib/gestao/novoAlbum";
import type { MusicaChart } from "./useNovoAlbum";

/** Hoje: até 5 participantes por faixa (`< 5` em Gestao.tsx). */
export const MAX_PARTICIPANTES_FAIXA = 5;
/** Hoje: a lista de resultados da busca mostra no máximo 20. */
const MAX_RESULTADOS = 20;

/** Lista de opções numa folha (cópia local, como em Nova música e Novo vídeo): uma escolha fecha e grava. */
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

/** Um campo de participante; o nome acessível entra direto no <input> (o componente de hoje não aceita aria-label). */
function CampoParticipante({ nome, valor, extras, aoMudar }: { nome: string; valor: string; extras: string[]; aoMudar: (v: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    raiz.current?.querySelector("input")?.setAttribute("aria-label", nome);
  });
  return (
    <div ref={raiz} className="min-w-0 flex-1">
      <ArtistaParticipanteInput value={valor} onChange={aoMudar} placeholder="Nome do artista" extras={extras} className={CAMPO_EDITOR} />
    </div>
  );
}

type Props = {
  faixa: DadosFaixa;
  aoMudar: (patch: Partial<DadosFaixa>) => void;
  /** Faixa sai como single agora (`faixaExigeFoco`): mostra o foco, obrigatório. */
  focoObrigatorio?: boolean;
  /** Já filtradas para os artistas do jogador. */
  musicasChart: MusicaChart[];
  erroChart?: boolean;
  carregandoChart?: boolean;
  aoRecarregarChart?: () => void;
  artistasConhecidos?: string[];
  /**
   * O nome da faixa na TELA, quando ele não é "Faixa #<num>". O Substituir nos Charts manda
   * "Nova faixa #13" num álbum que já tem 12 (ver `numeroNovaFaixa`), enquanto o `num` que vai ao
   * servidor segue 1, 2, 3… Padrão: "Faixa #<num>", como no Registrar.
   */
  nomeVisivel?: string;
};

export function FaixaAlbum({
  faixa, aoMudar, focoObrigatorio, musicasChart, erroChart, carregandoChart, aoRecarregarChart, artistasConhecidos = [], nomeVisivel,
}: Props) {
  // Usado em TODO texto que a pessoa lê ou que o leitor de tela anuncia; `faixa.num` fica só para
  // `data-faixa` e para o que vai ao servidor.
  const nome = nomeVisivel ?? `Faixa #${faixa.num}`;
  const id = useId();
  const [aberto, setAberto] = useState<"single" | "musica" | null>(null);
  const participantes = faixa.participantes || [];
  const consulta = (faixa.buscaQuery || "").trim();
  const resultados = consulta
    ? musicasChart.filter((m) => m.label.toLowerCase().includes(consulta.toLowerCase()))
    : [];
  const tipoSingle = faixa.tipoSingle || "TRACKLIST ALBUM";
  const tipoMusica = faixa.tipoMusica || "SOLO";

  const botaoEditar = (qual: "single" | "musica", campo: string) => (
    <button type="button" aria-label={`Editar ${campo} da ${nome.toLowerCase()}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );

  return (
    <div data-faixa={faixa.num} data-lado={faixa.inedita ? "inedita" : "existente"} className="mx-4 min-w-0 space-y-3 rounded-2xl bg-superficie-1 p-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 text-[13px] font-bold text-destaque">{nome}</span>
        <button
          type="button"
          data-alternar
          onClick={() => aoMudar({ inedita: !faixa.inedita, titulo: "", buscaQuery: "" })}
          // Alterna ENTRE as peças, em vez de escrever `${BOTAO_SEC} bg-destaque` — como
          // CAMPO_EDITOR/w-16, o `bg-destaque` escrito depois não vencia o `bg-superficie-2`
          // da peça (no Tailwind a ordem no atributo não decide), e o estado "marcado" ficava
          // cinza com texto quase preto: 1,42:1, medido pela auditoria. Ver aprendizado 60.
          className={`${faixa.inedita ? BOTAO_PRI : BOTAO_SEC} max-w-full py-2 text-center`}
        >
          <span className="min-w-0 break-words">{faixa.inedita ? "Música Não Existente" : "Música Existente"}</span>
        </button>
      </div>

      {faixa.inedita ? (
        <div className="min-w-0 space-y-3">
          <input
            type="text"
            aria-label={`Título da ${nome.toLowerCase()}`}
            value={faixa.titulo}
            onChange={(ev) => aoMudar({ titulo: ev.target.value })}
            placeholder={`Título da ${nome.toLowerCase()}`}
            className={CAMPO_EDITOR}
          />

          <Grupo>
            <LinhaCampo rotulo="Tipo de single" valor={tipoSingle} acao={botaoEditar("single", "tipo de single")} />
            <LinhaCampo rotulo="Tipo de música" valor={tipoMusica} acao={botaoEditar("musica", "tipo de música")} />
          </Grupo>

          <div className="min-w-0 space-y-2">
            <input
              type="text"
              aria-label={`Link do áudio da ${nome.toLowerCase()}`}
              value={faixa.mediaUrl || ""}
              onChange={(ev) => aoMudar({ mediaUrl: ev.target.value })}
              placeholder="Link do Drive ou YouTube (áudio)"
              className={CAMPO_EDITOR}
            />
            <div className="flex min-w-0 items-center gap-2" aria-hidden="true">
              <div className="h-px flex-1 bg-linha" />
              <span className="text-[11px] font-bold uppercase text-texto-secundario">ou</span>
              <div className="h-px flex-1 bg-linha" />
            </div>
            <input
              id={`${id}-audio`}
              type="file"
              accept="audio/*,video/*"
              className="sr-only"
              onChange={(ev) => {
                aoMudar({ mediaFile: ev.target.files?.[0] || null });
                ev.target.value = "";
              }}
            />
            <label htmlFor={`${id}-audio`} className={`${BOTAO_SEC} w-full cursor-pointer`}>
              <span className="min-w-0 truncate">
                {faixa.mediaFile ? `Selecionado: ${faixa.mediaFile.name}` : "Upload de arquivo local"}
              </span>
            </label>
          </div>

          <div className="min-w-0 space-y-2">
            <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Participantes (Feat, opcional)</span>
            {participantes.map((p, i) => (
              <div key={i} className="flex min-w-0 items-center gap-2">
                <CampoParticipante
                  nome={`Participante #${i + 1} da ${nome.toLowerCase()}`}
                  valor={p}
                  extras={artistasConhecidos}
                  aoMudar={(v) => {
                    const novos = [...participantes];
                    novos[i] = v;
                    aoMudar({ participantes: novos });
                  }}
                />
                <button
                  type="button"
                  aria-label={`Remover participante #${i + 1} da ${nome.toLowerCase()}`}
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

          <textarea
            rows={3}
            aria-label={`Letra da ${nome.toLowerCase()}`}
            value={faixa.letra || ""}
            onChange={(ev) => aoMudar({ letra: ev.target.value })}
            placeholder="Letra da música (opcional)"
            className={AREA_EDITOR}
          />

          {/* Caixa de seleção com alvo de toque de 44 px: o <input> nativo mede 20×20 e a
              auditoria acusa (alvo mínimo 44). Aqui quem recebe o toque é o botão inteiro —
              a caixinha continua com 20 px de desenho. `role="checkbox"` + `aria-checked`
              mantêm o papel para leitor de tela e para o roteiro. */}
          <button
            type="button"
            role="checkbox"
            aria-checked={!!faixa.abrirTopico}
            onClick={() => aoMudar({ abrirTopico: !faixa.abrirTopico })}
            className="flex min-h-11 w-full min-w-0 items-start gap-3 py-1.5 text-left text-[13px] leading-snug text-foreground"
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded border text-[13px] font-black ${
                faixa.abrirTopico ? "border-destaque bg-destaque text-background" : "border-linha bg-superficie-2"
              }`}
            >
              {faixa.abrirTopico ? "✓" : ""}
            </span>
            <span className="min-w-0 flex-1 break-words">
              Abrir tópico próprio pra essa faixa no fórum (senão ela fica só dentro do álbum)
            </span>
          </button>

          {focoObrigatorio && (
            <div data-bloco="foco" className="min-w-0 space-y-2">
              <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Foco do lançamento</span>
              <FocoSelect value={faixa.foco || ""} onChange={(v) => aoMudar({ foco: v })} obrigatorio className={CAMPO_EDITOR} />
            </div>
          )}
        </div>
      ) : (
        <div data-bloco="existente" className="min-w-0 space-y-2">
          {faixa.titulo ? (
            <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-folha-2 px-3 py-2">
              <span data-titulo-escolhido className="min-w-0 flex-1 break-words text-[14px] font-bold text-foreground">{faixa.titulo}</span>
              <button type="button" onClick={() => aoMudar({ titulo: "", buscaQuery: "" })} className={BOTAO_SEC}>
                <span className="min-w-0 truncate">Trocar</span>
              </button>
            </div>
          ) : (
            <>
              <input
                type="text"
                aria-label={`Buscar música já lançada para a ${nome.toLowerCase()}`}
                value={faixa.buscaQuery || ""}
                onChange={(ev) => aoMudar({ buscaQuery: ev.target.value })}
                placeholder="Busque a música já lançada nos charts..."
                className={CAMPO_EDITOR}
              />
              {erroChart ? (
                <LoadErrorState compacto onRetry={aoRecarregarChart ?? (() => {})} />
              ) : carregandoChart ? (
                consulta ? <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p> : null
              ) : consulta ? (
                <div data-resultados className="max-h-48 min-w-0 space-y-2 overflow-y-auto">
                  {resultados.slice(0, MAX_RESULTADOS).map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      data-resultado={m.label}
                      onClick={() => aoMudar({ titulo: m.label, buscaQuery: "" })}
                      className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 py-2 text-left text-[14px] font-bold text-foreground"
                    >
                      <span className="min-w-0 break-words">{m.label}</span>
                    </button>
                  ))}
                  {resultados.length === 0 && (
                    <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada nos charts.</p>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>
      )}

      <Folha aberto={aberto === "single"} titulo="Tipo de single" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="single">
            <ListaOpcoes opcoes={TIPOS_SINGLE} atual={tipoSingle} aoEscolher={(v) => { aoMudar({ tipoSingle: v }); fechar(); }} />
          </div>
        )}
      </Folha>
      <Folha aberto={aberto === "musica"} titulo="Tipo de música" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="musica">
            <ListaOpcoes opcoes={TIPOS_MUSICA} atual={tipoMusica} aoEscolher={(v) => { aoMudar({ tipoMusica: v }); fechar(); }} />
          </div>
        )}
      </Folha>
    </div>
  );
}
