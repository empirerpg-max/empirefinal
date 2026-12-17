// Fase 8, entrega 2: a tela "Novo vídeo" do Beta — destino do item "Novo vídeo" do menu Criar da
// casca (`/empire-play/gestao?tab=video`). Mesmo desenho da "Nova música" (TelaNovaMusica.tsx):
// os mesmos campos, a mesma ordem e as mesmas regras da tela de hoje; o que muda é a roupa.
// As regras de jogo moram em `src/lib/gestao/novoVideo.ts` (testado, com catraca de fidelidade
// contra a tela de hoje) — esta tela não decide nada sozinha.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`): a versão anterior continua
// no ar e continua vendo ela, intacta.
import { useState } from "react";
import { Plus } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { LoadErrorState } from "@/components/LoadErrorState";
import { CATEGORIAS_COM_PROGRAMA_EMPIRE_TV, CATEGORIAS_VIDEO } from "@/lib/gestao/novoVideo";
import { useNovoVideo } from "./useNovoVideo";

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

export function TelaNovoVideo({ artistaInicial }: { artistaInicial?: string }) {
  const e = useNovoVideo(artistaInicial);
  const [aberto, setAberto] = useState<Qual>(null);
  const [busca, setBusca] = useState("");
  const q = busca.trim().toLowerCase();
  const achadas = e.catalogo
    .filter((s) => !q || s.title?.toLowerCase().includes(q) || s.artist?.toLowerCase().includes(q))
    .slice(0, 20);
  const noLimite = e.musicas.length >= e.limite;
  const podePrograma = (CATEGORIAS_COM_PROGRAMA_EMPIRE_TV as readonly string[]).includes(e.categoria);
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
            silenciosa de dados é o que a Regra 1 do unslop-detector pega). Se o dono preferir
            calado como hoje, sai com esta linha só (o corte em si é `aoTrocarCategoria`). */}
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
