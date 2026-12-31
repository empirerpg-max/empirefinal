// Fase 8, entrega 2: a tela "Novo vídeo" do Beta — destino do item "Novo vídeo" do menu Criar da
// casca (`/empire-play/gestao?tab=video`). Mesmo desenho da "Nova música" (TelaNovaMusica.tsx):
// os mesmos campos, a mesma ordem e as mesmas regras da tela de hoje; o que muda é a roupa.
// As regras de jogo moram em `src/lib/gestao/novoVideo.ts` (testado, com catraca de fidelidade
// contra a tela de hoje) — esta tela não decide nada sozinha.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`): a versão anterior continua
// no ar e continua vendo ela, intacta.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, FileVideo, ImageIcon, Plus, Trash2 } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { AREA_EDITOR, BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { LoadErrorState } from "@/components/LoadErrorState";
import { CATEGORIAS_COM_PROGRAMA_EMPIRE_TV, CATEGORIAS_VIDEO } from "@/lib/gestao/novoVideo";
import { MAX_FOTOS, MIN_FOTOS, MIN_PARAGRAFOS, contarParagrafos } from "@/lib/lancamento/performanceFotos";
import { TEXTO_FORMATOS_VIDEO } from "@/lib/formatoVideo";
import { MAX_PARTICIPANTES, useNovoVideo } from "./useNovoVideo";

type Qual = "artista" | "categoria" | "musicas" | null;

/** Lista de opções numa folha: uma escolha fecha e grava. */
function ListaOpcoes({ opcoes, atual, aoEscolher }: { opcoes: readonly string[]; atual: string; aoEscolher: (v: string) => void }) {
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

export function TelaNovoVideo({ artistaInicial }: { artistaInicial?: string }) {
  const e = useNovoVideo(artistaInicial);
  const [aberto, setAberto] = useState<Qual>(null);
  const [busca, setBusca] = useState("");
  const q = busca.trim().toLowerCase();
  const achadas = e.catalogo
    .filter((s) => !q || s.title?.toLowerCase().includes(q) || s.artist?.toLowerCase().includes(q))
    .slice(0, 20);
  const noLimite = e.musicas.length >= e.limite;
  const podePrograma = !e.performanceEmFotos && (CATEGORIAS_COM_PROGRAMA_EMPIRE_TV as readonly string[]).includes(e.categoria);
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;

  return (
    <div data-tela="novo-video" className="pb-24">
      <TituloTela>Novo vídeo</TituloTela>

      <Secao titulo="O vídeo">
        <button
          type="button"
          role="switch"
          aria-checked={e.materialAntigo}
          data-chave="material-antigo"
          onClick={() => e.setMaterialAntigo(!e.materialAntigo)}
          className="mx-4 mb-3 flex min-h-11 w-[calc(100%-2rem)] min-w-0 items-center justify-between gap-3 rounded-xl bg-superficie-1 px-3 text-left"
        >
          <span className="min-w-0 flex-1 break-words text-[14px] font-semibold text-foreground">Material antigo</span>
          <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${e.materialAntigo ? "justify-end bg-destaque" : "justify-start bg-superficie-3"}`}>
            <span className="size-5 rounded-full bg-foreground" />
          </span>
        </button>

        {e.materialAntigo && (
          <div data-bloco="data-antiga" className="mx-4 mb-3 min-w-0 space-y-2 rounded-2xl bg-superficie-1 px-4 py-3">
            <label htmlFor="novo-video-data" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Data real de lançamento
            </label>
            <input
              id="novo-video-data"
              type="date"
              value={e.dataAntiga}
              onChange={(ev) => e.setDataAntiga(ev.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={CAMPO_EDITOR}
            />
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              Vídeo antigo só pode ser vinculado a uma música que já existe no catálogo — selecione abaixo.
            </p>
          </div>
        )}

        {/* "Performance em fotos" (23/12): o lançamento vira uma galeria de 3 a 10 fotos com um
            texto de pelo menos 5 parágrafos, e não tem vídeo nenhum — por isso a caixinha esconde
            a categoria (ela É a categoria), o programa da Empire TV e o campo do vídeo. */}
        <button
          type="button"
          role="switch"
          aria-checked={e.performanceEmFotos}
          data-chave="performance-fotos"
          onClick={() => e.setPerformanceEmFotos(!e.performanceEmFotos)}
          className="mx-4 mb-3 flex min-h-11 w-[calc(100%-2rem)] min-w-0 items-center justify-between gap-3 rounded-xl bg-superficie-1 px-3 text-left"
        >
          <span className="min-w-0 flex-1 break-words text-[14px] font-semibold text-foreground">Performance em fotos</span>
          <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${e.performanceEmFotos ? "justify-end bg-destaque" : "justify-start bg-superficie-3"}`}>
            <span className="size-5 rounded-full bg-foreground" />
          </span>
        </button>
        {e.performanceEmFotos && (
          <p className="mx-4 mb-3 break-words text-[11px] leading-relaxed text-texto-secundario">
            Sem vídeo: {MIN_FOTOS} a {MAX_FOTOS} fotos e um texto de pelo menos {MIN_PARAGRAFOS} parágrafos. Vira um tópico no Fórum, com comentários.
          </p>
        )}

        <Grupo>
          {semVinculo ? (
            <div className="min-w-0 px-4 py-2">
              <label htmlFor="novo-video-artista" className="block text-[12px] text-texto-secundario">Artista Responsável</label>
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
              rotulo="Artista Responsável"
              valor={e.carregandoPerfil ? "Carregando…" : e.artista || "—"}
              acao={
                e.carregandoPerfil ? undefined : (
                  <button type="button" aria-label="Editar artista responsável" onClick={() => setAberto("artista")} className={BOTAO_SEC}>
                    <span className="min-w-0 truncate">Editar</span>
                  </button>
                )
              }
            />
          )}
          {!e.performanceEmFotos && (
            <LinhaCampo
              rotulo="Categoria / Tipo de Vídeo"
              valor={e.categoria}
              acao={
                <button type="button" aria-label="Editar categoria / tipo de vídeo" onClick={() => setAberto("categoria")} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Editar</span>
                </button>
              }
            />
          )}
        </Grupo>

        {podePrograma && (
          <div data-bloco="programa" className="mx-4 mt-3 min-w-0 space-y-2 rounded-2xl bg-superficie-1 p-3">
            <button
              type="button"
              role="switch"
              aria-checked={e.programa}
              data-chave="programa"
              onClick={() => e.setPrograma(!e.programa)}
              className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 text-left"
            >
              <span className="min-w-0 flex-1 break-words text-[14px] font-semibold text-foreground">Lançar em um programa dessa semana?</span>
              <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${e.programa ? "justify-end bg-destaque" : "justify-start bg-superficie-3"}`}>
                <span className="size-5 rounded-full bg-foreground" />
              </span>
            </button>
            {e.programa && (
              <div className="min-w-0 space-y-2 pt-1">
                <label htmlFor="novo-video-programa" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Data do programa</label>
                <input
                  id="novo-video-programa"
                  type="date"
                  value={e.dataPrograma}
                  onChange={(ev) => e.setDataPrograma(ev.target.value)}
                  className={CAMPO_EDITOR}
                />
                <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
                  O vídeo não é publicado agora — fica pendente até o Admin da Empire TV aprovar e liberar o tópico, mantendo seus dados e sua autoria.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mx-4 mt-3 min-w-0 space-y-2">
          <label htmlFor="novo-video-titulo" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Título do Vídeo</label>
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
      </Secao>

      <Secao titulo="Músicas vinculadas">
        <p className="mx-4 mb-2 break-words text-[12px] text-texto-secundario">
          {e.programa
            ? "Opcional — o Admin preenche antes de publicar, se faltar."
            : e.categoria === "Music Video"
              ? "1 obrigatória."
              : `1 a ${e.limite} obrigatórias.`}
        </p>
        {/* ÚNICA divergência proposital em relação à tela de hoje: lá o corte para 1 música ao
            trocar para Music Video é calado. Aqui a frase abaixo diz o que aconteceu (perda
            silenciosa de dados é o que a Regra 1 do unslop-detector pega). **O dono aprovou
            em 17/12** ("mantém a frase"); o corte em si continua igual ao de hoje. */}
        {e.cortadas > 0 && <p role="status" data-aviso="corte" className="mx-4 mb-2 break-words rounded-xl bg-superficie-1 px-3 py-2 text-[13px] font-bold text-foreground">Music Video aceita uma música só — as outras foram tiradas.</p>}
        {e.musicas.length > 0 && (
          <ul data-lista="musicas" className="mx-4 mb-3 min-w-0 space-y-2">
            {e.musicas.map((m) => (
              <li key={m.id} data-musica-escolhida={m.id} className="flex min-w-0 items-center gap-3 rounded-2xl bg-superficie-1 py-1.5 pl-4 pr-2">
                <span className="min-w-0 flex-1 break-words text-[14px] font-bold text-foreground"><span className="[overflow-wrap:anywhere]">{m.artist} - {m.title}</span></span>
                <button type="button" aria-label={`Tirar ${m.artist} - ${m.title}`} onClick={() => e.removerMusica(m.id)} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Tirar</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!noLimite && (
          <div className="mx-4 min-w-0">
            <button type="button" data-acao="acrescentar-musica" onClick={() => setAberto("musicas")} className={`${BOTAO_SEC} w-full`}>
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{e.musicas.length === 0 ? "Escolher música" : "Acrescentar outra música"}</span>
            </button>
          </div>
        )}
        {e.categoria === "Music Video" && (
          <p className="mx-4 mt-2 break-words text-[11px] leading-relaxed text-texto-secundario">
            Ao publicar, a linha dessa música na aba de Pontos será marcada como videoclipe lançado.
          </p>
        )}
      </Secao>

      <Secao titulo={e.performanceEmFotos ? "Sobre a performance" : "Sobre o vídeo"}>
        <div className="mx-4 min-w-0 space-y-2">
          <label htmlFor="novo-video-descricao" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
            {e.performanceEmFotos ? `Descrição da performance (obrigatória, ${MIN_PARAGRAFOS} parágrafos)` : "Descrição do Vídeo (Opcional)"}
          </label>
          <textarea
            id="novo-video-descricao"
            rows={e.performanceEmFotos ? 8 : 3}
            value={e.descricao}
            onChange={(ev) => e.setDescricao(ev.target.value)}
            placeholder={e.performanceEmFotos ? "Conte a performance — um parágrafo por linha." : "Descreva detalhes, sinopse ou contexto do vídeo..."}
            className={AREA_EDITOR}
          />
          {e.performanceEmFotos && (
            <p data-contador-paragrafos="" className="break-words text-[11px] leading-relaxed text-texto-secundario">
              {contarParagrafos(e.descricao)} de {MIN_PARAGRAFOS} parágrafos
              {contarParagrafos(e.descricao) >= MIN_PARAGRAFOS ? " — pode publicar." : " — cada linha vira um parágrafo."}
            </p>
          )}
        </div>
      </Secao>

      <Secao titulo="Quem participa">
        <div className="mx-4 min-w-0 space-y-3">
          <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
            Participantes (Artistas 2 a 6)
          </span>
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
            <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Capa do Vídeo / Thumbnail
            </span>
            <div className="flex min-w-0 items-center gap-3">
              {/* 16:9, como a capa de vídeo de verdade (a de música é quadrada). */}
              {e.previaCapa ? (
                <img src={e.previaCapa} alt="Capa escolhida" className="aspect-video h-16 shrink-0 rounded-xl border border-linha object-cover" />
              ) : (
                <div className="grid aspect-video h-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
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
                    // Zera para a pessoa poder escolher O MESMO arquivo de novo depois de trocar.
                    ev.target.value = "";
                    if (f) void e.porCapa(f);
                  }}
                />
                {/* Sem `truncate` de propósito: em 320 px o rótulo "Selecionar a capa" pede 114 px e
                    só sobram ~106 px ao lado da prévia 16:9, então o texto saía cortado com "…" —
                    o que o CLAUDE.md não aceita. Sem o `truncate` ele quebra em duas linhas e o
                    `min-h-11` do BOTAO_SEC mantém o alvo de toque. Achado da auditoria da cena
                    `gestao-novo-video-confirmar` em 320 px (17/12). */}
                <label htmlFor="novo-video-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer py-1.5 text-center leading-tight`}>
                  <span className="min-w-0">{e.previaCapa ? "Trocar a capa" : "Selecionar a capa"}</span>
                </label>
              </div>
            </div>
          </div>

          {e.performanceEmFotos ? (
            <div data-campo="fotos" className="min-w-0 space-y-2">
              <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
                Fotos da performance ({MIN_FOTOS} a {MAX_FOTOS})
              </span>
              <input
                id="novo-video-fotos"
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(ev) => {
                  const fs = ev.target.files;
                  // Zera para dar pra escolher O MESMO arquivo de novo depois de tirar.
                  if (fs && fs.length) e.porFotos(fs);
                  ev.target.value = "";
                }}
              />
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {e.fotos.length < MAX_FOTOS && (
                  <label htmlFor="novo-video-fotos" className={`${BOTAO_SEC} max-w-full cursor-pointer py-1.5 text-center leading-tight`}>
                    <ImageIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">{e.fotos.length === 0 ? "Selecionar as fotos" : "Acrescentar fotos"}</span>
                  </label>
                )}
                <span data-contador-fotos="" className="min-w-0 break-words text-[12px] font-bold text-texto-secundario">
                  {e.fotos.length} de {MAX_FOTOS}
                </span>
              </div>
              {e.fotos.length > 0 && (
                <ul className="min-w-0 space-y-2">
                  {e.fotos.map((f, i) => (
                    <li key={`${f.name}:${i}`} data-foto-previa={i} className="flex min-w-0 items-center gap-2 rounded-2xl bg-superficie-1 p-2">
                      {e.previasFotos[i] ? (
                        <img src={e.previasFotos[i]} alt={`Foto ${i + 1}`} className="size-12 shrink-0 rounded-lg border border-linha object-cover" />
                      ) : (
                        <div aria-hidden="true" className="size-12 shrink-0 rounded-lg border border-linha bg-superficie-2" />
                      )}
                      <span className="min-w-0 flex-1 break-words text-[12px] font-bold text-foreground">
                        <span className="[overflow-wrap:anywhere]">{i + 1}. {f.name}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Mover a foto ${i + 1} para trás`}
                        disabled={i === 0}
                        onClick={() => e.moverFoto(i, i - 1)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-foreground disabled:opacity-40"
                      >
                        <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Mover a foto ${i + 1} para a frente`}
                        disabled={i === e.fotos.length - 1}
                        onClick={() => e.moverFoto(i, i + 1)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-foreground disabled:opacity-40"
                      >
                        <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Tirar a foto ${i + 1}`}
                        onClick={() => e.tirarFoto(i)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                      >
                        <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
                A primeira foto vira a capa do tópico se você não escolher uma capa acima.
              </p>
            </div>
          ) : (
            <div className="min-w-0 space-y-2">
              <label htmlFor="novo-video-link" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
                Arquivo ou Link do Vídeo (YouTube / Drive)
              </label>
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
                  <FileVideo className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">Selecionar o arquivo de vídeo</span>
                </label>
              </div>
              <p className="break-words text-[12px] text-texto-secundario">Formatos: {TEXTO_FORMATOS_VIDEO}.</p>
              {e.erroMedia && <p role="alert" data-erro="formato-video" className="break-words text-[13px] font-bold text-texto-perigo">{e.erroMedia}</p>}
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
          )}

          <FaixaEnvio envio={e.envio} />
        </div>
      </Secao>

      <div className="mx-4 mt-6 min-w-0 space-y-3">
        {e.erro && (
          <div role="alert" data-bloco="erro" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-perigo" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.erro}</p>
          </div>
        )}
        {e.sucesso && (
          <div role="status" data-bloco="sucesso" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-destaque" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.sucesso}</p>
          </div>
        )}
        <button type="button" disabled={e.enviando} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
          <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : "Publicar"}</span>
        </button>
      </div>

      {e.recorte}

      <Folha aberto={e.resumo !== null} titulo="Confirmar publicação" aoFechar={e.fecharResumo} movimento="beta">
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
              <p data-aviso="confirmar" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3 text-[12.5px] leading-relaxed text-foreground">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-perigo" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words">{e.resumo.aviso}</span>
              </p>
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

      <Folha aberto={aberto === "artista"} titulo="Artista Responsável" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista">
            <ListaOpcoes opcoes={e.artistasDoJogador} atual={e.artista} aoEscolher={(v) => { e.setArtista(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "categoria"} titulo="Categoria / Tipo de Vídeo" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="categoria">
            <ListaOpcoes opcoes={CATEGORIAS_VIDEO} atual={e.categoria} aoEscolher={(v) => { e.trocarCategoria(v); fechar(); }} />
          </div>
        )}
      </Folha>
      <Folha
        aberto={aberto === "musicas"}
        titulo="Músicas vinculadas"
        aoFechar={() => { setAberto(null); setBusca(""); }}
        movimento="beta"
      >
        {(fechar) => (
          <div data-folha="musicas" className="space-y-3">
            <input
              type="text"
              aria-label="Buscar música"
              value={busca}
              onChange={(ev) => setBusca(ev.target.value)}
              placeholder="Busque pelo título ou artista..."
              className={CAMPO_EDITOR}
            />
            <p className="px-1 text-[12px] text-texto-secundario">{e.musicas.length} de {e.limite} escolhida{e.limite === 1 ? "" : "s"}</p>
            {e.erroCatalogo ? (
              <LoadErrorState compacto onRetry={e.recarregarCatalogo} />
            ) : e.carregandoCatalogo ? (
              <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p>
            ) : achadas.length === 0 ? (
              <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada.</p>
            ) : (
              <div className="space-y-2">
                {achadas.map((s) => {
                  const jaEscolhida = e.musicas.some((m) => m.id === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-musica={s.id}
                      aria-pressed={jaEscolhida}
                      // aria-disabled (e não `disabled`): travar o botão tocado tiraria o foco do teclado
                      // de dentro da folha e o Esc deixaria de fechá-la.
                      aria-disabled={jaEscolhida}
                      onClick={() => {
                        if (jaEscolhida) return;
                        e.adicionarMusica(s);
                        if (e.musicas.length + 1 >= e.limite) fechar();
                      }}
                      className={`flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl px-4 text-left text-[14px] ${jaEscolhida ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
                    >
                      <span className="min-w-0 truncate"><b>{s.artist}</b> - {s.title}</span>
                      {jaEscolhida && <span className="shrink-0 text-[12px] font-bold">Escolhida</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Folha>
    </div>
  );
}
