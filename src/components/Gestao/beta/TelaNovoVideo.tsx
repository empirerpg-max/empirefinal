// Fase 8, entrega 2: a tela "Novo vídeo" do Beta — destino de `/empire-play/gestao?tab=video`.
//
// Os mesmos campos, a mesma ordem e as mesmas regras da aba "Vídeos" da tela de hoje
// (`components/EmpirePlay/Gestao.tsx`, que não pode ser editada); o que muda é a roupa e que
// escolha vira folha. As regras moram em `src/lib/gestao/novoVideo.ts`, testadas contra a tela
// de hoje — esta tela não decide nada sozinha.
//
// Não há caixa "Material Antigo": o campo "Data real de lançamento" (opcional) a substitui.
// Data preenchida É material antigo; por isso o erro "Informe a data real…" de `novoVideo.ts`
// não é alcançável daqui — ele fica lá por fidelidade à regra de hoje.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { BOTAO_PRI, BOTAO_SEC, AREA_EDITOR, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { AlertTriangle, CheckCircle2, ImageIcon, Plus, Trash2 } from "lucide-react";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { LoadErrorState } from "@/components/LoadErrorState";
import { formatarDataBR } from "@/lib/api";
import { CATEGORIAS_COM_PROGRAMA_EMPIRE_TV, CATEGORIAS_VIDEO, rotuloMusicasVinculadas } from "@/lib/gestao/novoVideo";
import { MAX_PARTICIPANTES, useNovoVideo } from "./useNovoVideo";

type Qual = "artista" | "categoria" | "data" | "programa" | "musica" | null;

/** Lista de opções numa folha: uma escolha fecha e grava. */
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

/**
 * Um campo de participante. `ArtistaParticipanteInput` (da tela de hoje, importado sem
 * alteração) não aceita `aria-label`; o nome acessível entra direto no <input> dele.
 */
function CampoParticipante({ numero, valor, extras, aoMudar }: { numero: number; valor: string; extras: string[]; aoMudar: (v: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  const nome = `Artista participante #${numero}`;
  useEffect(() => {
    raiz.current?.querySelector("input")?.setAttribute("aria-label", nome);
  });
  return (
    <div ref={raiz} className="min-w-0 flex-1">
      <ArtistaParticipanteInput value={valor} onChange={aoMudar} placeholder={nome} extras={extras} className={CAMPO_EDITOR} />
    </div>
  );
}

const ROTULO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";

export function TelaNovoVideo({ artistaInicial }: { artistaInicial?: string }) {
  const e = useNovoVideo(artistaInicial);
  const [aberto, setAberto] = useState<Qual>(null);
  const [busca, setBusca] = useState("");
  const botao = (qual: Exclude<Qual, null>, nome: string): ReactNode => (
    <button type="button" aria-label={`Editar ${nome}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );
  const q = busca.trim().toLowerCase();
  const achadas = e.opcoesMusica
    .filter((s) => !q || s.title?.toLowerCase().includes(q) || s.artist?.toLowerCase().includes(q))
    .slice(0, 20);
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;
  const aceitaPrograma = CATEGORIAS_COM_PROGRAMA_EMPIRE_TV.includes(e.categoria);
  const dataBR = (d: string) => formatarDataBR(d) || "definir";

  return (
    <div data-tela="novo-video" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-24">
      <TituloTela>Novo vídeo</TituloTela>

      <Secao titulo="O vídeo">
        <Grupo>
          {semVinculo ? (
            <div className="min-w-0 px-4 py-2">
              <label htmlFor="novo-video-artista" className="block text-[12px] text-texto-secundario">Artista responsável</label>
              <input
                id="novo-video-artista"
                type="text"
                value={e.artista}
                onChange={(ev) => e.setArtista(ev.target.value)}
                placeholder="Ex: Taylor Swift"
                className={`${CAMPO_EDITOR} mt-1`}
              />
            </div>
          ) : (
            <LinhaCampo
              rotulo="Artista responsável"
              valor={e.carregandoPerfil ? "Carregando…" : e.artista || "—"}
              acao={e.carregandoPerfil || e.artistasDoJogador.length < 2 ? undefined : botao("artista", "artista responsável")}
            />
          )}
        </Grupo>

        <div className="mx-4 mt-3 min-w-0 space-y-2">
          <label htmlFor="novo-video-titulo" className={ROTULO}>Título do Vídeo</label>
          <input
            id="novo-video-titulo"
            type="text"
            value={e.titulo}
            onChange={(ev) => e.setTitulo(ev.target.value)}
            placeholder="Ex: Entrevista Exclusiva no Empire Hub"
            className={CAMPO_EDITOR}
          />
          <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
            Só o título — o artista já vem do campo acima e é adicionado automaticamente.
            <br />
            <span className="font-bold text-destaque">Certo:</span> "Entrevista Exclusiva"
            <span> → vira "Taylor Swift - Entrevista Exclusiva"</span>
          </p>
        </div>

        <div className="mt-3">
          <Grupo>
            <LinhaCampo rotulo="Categoria" valor={e.categoria} acao={botao("categoria", "categoria")} />
            <LinhaCampo rotulo="Data real de lançamento" valor={dataBR(e.dataAntiga)} acao={botao("data", "data real de lançamento")} />
          </Grupo>
        </div>
      </Secao>

      {aceitaPrograma && (
        <Secao titulo="Na Empire TV">
          <div className="mx-4 min-w-0 space-y-3 rounded-2xl bg-superficie-1 p-4">
            <label htmlFor="novo-video-programa" className="flex min-h-11 min-w-0 cursor-pointer items-center gap-3 text-[14px] font-bold text-foreground">
              <input
                id="novo-video-programa"
                type="checkbox"
                checked={e.noPrograma}
                onChange={(ev) => e.setNoPrograma(ev.target.checked)}
                className="size-5 shrink-0 accent-destaque"
              />
              <span className="min-w-0 break-words">Lançar em um programa dessa semana?</span>
            </label>
            {e.noPrograma && (
              <>
                <Grupo>
                  <LinhaCampo rotulo="Data do programa" valor={dataBR(e.dataPrograma)} acao={botao("programa", "data do programa")} />
                </Grupo>
                <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
                  O vídeo não é publicado agora — fica pendente até o Admin da Empire TV aprovar e liberar o tópico,
                  mantendo seus dados e sua autoria.
                </p>
              </>
            )}
          </div>
        </Secao>
      )}

      <Secao titulo={`Música vinculada ${rotuloMusicasVinculadas(e.categoria, e.noPrograma)}`}>
        <div className="mx-4 min-w-0 space-y-2">
          {e.musicas.map((s) => (
            <div key={s.id} data-musica-vinculada={s.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-superficie-1 pl-4">
              <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-foreground">{s.artist} - {s.title}</span>
              <button
                type="button"
                aria-label={`Tirar ${s.artist} - ${s.title}`}
                onClick={() => e.tirarMusica(s.id)}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-texto-perigo"
              >
                <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ))}
          {e.musicas.length < e.maxMusicas && (
            <button type="button" onClick={() => setAberto("musica")} className={`${BOTAO_SEC} max-w-full`}>
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">Escolher música</span>
            </button>
          )}
          {e.categoria === "Music Video" && (
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              Ao publicar, a linha dessa música na aba de Pontos será marcada como videoclipe lançado.
            </p>
          )}
        </div>
      </Secao>

      <Secao titulo="Quem participa">
        <div className="mx-4 min-w-0 space-y-3">
          <span className={ROTULO}>Participantes (Artistas 2 a 6)</span>
          {e.participantes.map((p, i) => (
            <div key={i} className="flex min-w-0 items-center gap-2">
              <CampoParticipante numero={i + 2} valor={p} extras={e.artistasConhecidos} aoMudar={(v) => e.trocarParticipante(i, v)} />
              {e.participantes.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remover artista participante #${i + 2}`}
                  onClick={() => e.tirarParticipante(i)}
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                >
                  <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {e.participantes.length < MAX_PARTICIPANTES && (
            <button type="button" onClick={e.adicionarParticipante} className={`${BOTAO_SEC} max-w-full`}>
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">Adicionar participante</span>
            </button>
          )}
        </div>
      </Secao>

      <Secao titulo="Arquivos">
        <div className="mx-4 min-w-0 space-y-4">
          <div className="min-w-0 space-y-2">
            <span className={ROTULO}>Capa do vídeo / thumbnail</span>
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              {e.previaCapa ? (
                <img src={e.previaCapa} alt="Capa escolhida" className="h-16 w-28 shrink-0 rounded-xl border border-linha object-cover" />
              ) : (
                <div className="grid h-16 w-28 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                  <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <input
                  id="novo-video-capa"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    // Zera para a pessoa poder escolher O MESMO arquivo de novo depois de cancelar o recorte.
                    ev.target.value = "";
                    if (f) void e.escolherCapa(f);
                  }}
                />
                <label htmlFor="novo-video-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                  <span className="min-w-0 truncate">Selecionar a capa</span>
                </label>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="novo-video-link" className={ROTULO}>Link do vídeo (YouTube / Drive)</label>
            <input
              id="novo-video-link"
              type="text"
              value={e.linkMedia}
              onChange={(ev) => e.setLinkMedia(ev.target.value)}
              placeholder="Cole o Link (YouTube, Drive, MP4 URL) ou selecione abaixo"
              className={CAMPO_EDITOR}
            />
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                id="novo-video-arquivo"
                type="file"
                accept="video/*"
                className="sr-only"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) e.porMedia(f);
                  ev.target.value = "";
                }}
              />
              <label htmlFor="novo-video-arquivo" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                <span className="min-w-0 truncate">Enviar arquivo de vídeo</span>
              </label>
            </div>
            {e.media && (
              <div className="flex min-w-0 items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] text-texto-secundario">Selecionado: {e.media.name}</p>
                <button
                  type="button"
                  aria-label="Tirar o arquivo de vídeo"
                  onClick={() => e.porMedia(null)}
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                >
                  <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <FaixaEnvio envio={e.envio} />
        </div>
      </Secao>

      <Secao titulo="Extras">
        <div className="mx-4 min-w-0 space-y-2">
          <label htmlFor="novo-video-descricao" className={ROTULO}>Descrição do vídeo (opcional)</label>
          <textarea
            id="novo-video-descricao"
            rows={3}
            value={e.descricao}
            onChange={(ev) => e.setDescricao(ev.target.value)}
            placeholder="Descreva detalhes, sinopse ou contexto do vídeo..."
            className={AREA_EDITOR}
          />
        </div>
      </Secao>

      <div className="mx-4 mt-6 min-w-0 space-y-3">
        {e.erro && (
          <div role="alert" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-perigo" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.erro}</p>
          </div>
        )}
        {e.sucesso && (
          <div role="status" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-destaque" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.sucesso}</p>
          </div>
        )}
        <button type="button" disabled={e.enviando} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
          <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : e.categoria === "Music Video" ? "Publicar Music Video" : "Publicar vídeo"}</span>
        </button>
      </div>

      <Folha aberto={e.resumo !== null} titulo="Confirmar Lançamento de Vídeo" aoFechar={e.fecharResumo} movimento="beta">
        {(fechar) => (
          <div data-folha="confirmar" className="space-y-4">
            <dl className="space-y-3">
              {(e.resumo?.itens ?? []).map((l) => (
                <div key={l.label} className="min-w-0">
                  <dt className="text-[12px] text-texto-secundario">{l.label}</dt>
                  <dd className="break-words text-[14px] font-bold text-foreground">{l.valor}</dd>
                </div>
              ))}
            </dl>
            {e.resumo?.aviso && (
              <div role="status" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha-ambar-500-30 bg-fundo-ambar-500-10 px-4 py-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-ambar-400" aria-hidden="true" />
                <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.resumo.aviso}</p>
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-2">
              <button type="button" disabled={e.enviando} onClick={() => void e.publicar()} className={`${BOTAO_PRI} w-full min-w-0`}>
                <span className="min-w-0 truncate">Publicar agora</span>
              </button>
              <button type="button" onClick={() => fechar()} className={`${BOTAO_SEC} w-full min-w-0`}>
                <span className="min-w-0 truncate">Voltar e revisar</span>
              </button>
            </div>
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "artista"} titulo="Artista responsável" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista">
            <ListaOpcoes opcoes={e.artistasDoJogador} atual={e.artista} aoEscolher={(v) => { e.setArtista(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "categoria"} titulo="Categoria / Tipo de vídeo" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="categoria">
            <ListaOpcoes opcoes={CATEGORIAS_VIDEO} atual={e.categoria} aoEscolher={(v) => { e.trocarCategoria(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha
        aberto={aberto === "musica"}
        titulo="Música vinculada"
        aoFechar={() => { setAberto(null); setBusca(""); }}
        movimento="beta"
      >
        {(fechar) => (
          <div data-folha="musica" className="space-y-3">
            <input
              type="text"
              aria-label="Buscar música"
              value={busca}
              onChange={(ev) => setBusca(ev.target.value)}
              placeholder="Busque pelo título ou artista da música lançada..."
              className={CAMPO_EDITOR}
            />
            {e.erroCatalogo ? (
              <LoadErrorState compacto onRetry={e.recarregarCatalogo} />
            ) : e.carregandoCatalogo ? (
              <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p>
            ) : achadas.length === 0 ? (
              <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada.</p>
            ) : (
              <div className="space-y-2">
                {achadas.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-musica={s.id}
                    onClick={() => {
                      e.juntarMusica({ id: s.id, artist: s.artist, title: s.title });
                      setBusca("");
                      fechar();
                    }}
                    className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 text-left text-[14px] text-foreground"
                  >
                    <span className="min-w-0 truncate"><b>{s.artist}</b> - {s.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "data"} titulo="Data real de lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="data" className="space-y-3">
            <input
              type="date"
              aria-label="Data real de lançamento"
              value={e.dataAntiga}
              onChange={(ev) => e.setDataAntiga(ev.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={CAMPO_EDITOR}
            />
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              Só para material antigo: o vídeo entra nos charts já na semana correspondente a essa data. Deixe em branco para
              um lançamento de agora.
            </p>
            <div className="flex min-w-0 gap-2">
              {e.dataAntiga && (
                <button type="button" onClick={() => e.setDataAntiga("")} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Limpar</span>
                </button>
              )}
              <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} min-w-0 flex-1`}>
                <span className="min-w-0 truncate">Pronto</span>
              </button>
            </div>
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "programa"} titulo="Data do programa" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="programa" className="space-y-3">
            <input
              type="date"
              aria-label="Data do programa"
              value={e.dataPrograma}
              onChange={(ev) => e.setDataPrograma(ev.target.value)}
              className={CAMPO_EDITOR}
            />
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full min-w-0`}>
              <span className="min-w-0 truncate">Pronto</span>
            </button>
          </div>
        )}
      </Folha>

      {e.recorte}
    </div>
  );
}
