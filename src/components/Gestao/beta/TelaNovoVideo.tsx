// Fase 8, entrega 2: a tela "Novo vídeo" do Beta — destino do item "Novo vídeo" do menu Criar da
// casca (`/empire-play/gestao?tab=video`). Mesmo desenho da "Nova música" (TelaNovaMusica.tsx):
// os mesmos campos, a mesma ordem e as mesmas regras da tela de hoje; o que muda é a roupa.
// As regras de jogo moram em `src/lib/gestao/novoVideo.ts` (testado, com catraca de fidelidade
// contra a tela de hoje) — esta tela não decide nada sozinha.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`): a versão anterior continua
// no ar e continua vendo ela, intacta.
import { useState } from "react";
import { Folha } from "@/components/Beta/Folha";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { CATEGORIAS_VIDEO } from "@/lib/gestao/novoVideo";
import { useNovoVideo } from "./useNovoVideo";

type Qual = "artista" | "categoria" | null;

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

export function TelaNovoVideo({ artistaInicial }: { artistaInicial?: string }) {
  const e = useNovoVideo(artistaInicial);
  const [aberto, setAberto] = useState<Qual>(null);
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
          <LinhaCampo
            rotulo="Categoria / Tipo de Vídeo"
            valor={e.categoria}
            acao={
              <button type="button" aria-label="Editar categoria / tipo de vídeo" onClick={() => setAberto("categoria")} className={BOTAO_SEC}>
                <span className="min-w-0 truncate">Editar</span>
              </button>
            }
          />
        </Grupo>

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

      <div className="mx-4 mt-6 min-w-0 space-y-3">
        {/* Publicar entra na Tarefa 8; até lá o botão existe e fica desabilitado. */}
        <button type="button" disabled className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
          <span className="min-w-0 truncate">Publicar</span>
        </button>
      </div>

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
    </div>
  );
}
