// Fase 8, entrega 2: a tela "Novo álbum" do Beta — destino de `/empire-play/gestao?tab=album` e de
// `?acao=retroativo`.
//
// Os mesmos campos, a mesma ordem e as mesmas regras do formulário de álbum da tela de hoje
// (`components/EmpirePlay/Gestao.tsx`, que não pode ser editada); o que muda é a roupa e que
// escolha vira folha. As regras moram em `src/lib/gestao/novoAlbum.ts`, a faixa em
// `FaixaAlbumEditor.tsx` e o envio em `useNovoAlbum.ts` — esta tela não decide nada sozinha.
//
// Publica DIRETO, sem folha de confirmação: é o que a tela de hoje faz com álbum.
// Não há o seletor "Registrar / Substituir nos Charts" nem o botão "retroativo": o campo "Data real
// de lançamento" (preenchida = retroativo) e a linha "Substituir nos Charts" no fim os substituem.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, CAMPO_EDITOR_BASE, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { AlertTriangle, CheckCircle2, ImageIcon, Minus, Plus } from "lucide-react";
import { ExtraMaterialEditor } from "@/components/EmpirePlay/ExtraMaterial";
import { formatarDataBR } from "@/lib/api";
import { TIPOS_ALBUM, TIPOS_ALBUM_MULTIDISCO, faixaExigeFoco } from "@/lib/gestao/novoAlbum";
import { FaixaAlbumEditor } from "./FaixaAlbumEditor";
import { MAX_FAIXAS, useNovoAlbum } from "./useNovoAlbum";

type Qual = "artista" | "tipo" | "data" | null;

const ROTULO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";
const PASSO = "grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-foreground disabled:opacity-30";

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

export function TelaNovoAlbum({ artistaInicial, retroativoInicial }: { artistaInicial?: string; retroativoInicial?: boolean }) {
  const e = useNovoAlbum(artistaInicial, retroativoInicial);
  const [aberto, setAberto] = useState<Qual>(null);
  const botao = (qual: Exclude<Qual, null>, nome: string) => (
    <button type="button" aria-label={`Editar ${nome}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;
  const multidisco = TIPOS_ALBUM_MULTIDISCO.includes(e.tipo);
  const discoDe = (i: number) => (e.faixas[i].disco && e.faixas[i].disco! > 0 ? e.faixas[i].disco! : 1);

  return (
    <div data-tela="novo-album" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-24">
      <TituloTela>Novo álbum</TituloTela>

      <Secao titulo="O álbum">
        <Grupo>
          {semVinculo ? (
            <div className="min-w-0 px-4 py-2">
              <label htmlFor="novo-album-artista" className="block text-[12px] text-texto-secundario">Artista do álbum</label>
              <input
                id="novo-album-artista"
                type="text"
                value={e.artista}
                onChange={(ev) => e.setArtista(ev.target.value)}
                placeholder="Ex: Taylor Swift"
                className={`${CAMPO_EDITOR} mt-1`}
              />
            </div>
          ) : (
            <LinhaCampo
              rotulo="Artista do álbum"
              valor={e.carregandoPerfil ? "Carregando…" : e.artista || "—"}
              acao={e.carregandoPerfil || e.artistasDoJogador.length < 2 ? undefined : botao("artista", "artista do álbum")}
            />
          )}
        </Grupo>

        <div className="mx-4 mt-3 min-w-0 space-y-2">
          <label htmlFor="novo-album-titulo" className={ROTULO}>Título do Álbum</label>
          <input
            id="novo-album-titulo"
            type="text"
            value={e.titulo}
            onChange={(ev) => e.setTitulo(ev.target.value)}
            placeholder="Ex: Midnights"
            className={CAMPO_EDITOR}
          />
          <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
            Só o título — o artista já vem do campo acima e é adicionado automaticamente.
            <br />
            <span className="font-bold text-destaque">Certo:</span> "Midnights"
            <span> → vira "Taylor Swift - Midnights"</span>
          </p>
        </div>

        <div className="mt-3">
          <Grupo>
            <LinhaCampo rotulo="Tipo" valor={e.tipo} acao={botao("tipo", "tipo do álbum")} />
            <LinhaCampo
              rotulo="Data real de lançamento"
              valor={formatarDataBR(e.dataRetroativo) || "definir"}
              acao={botao("data", "data real de lançamento")}
            />
          </Grupo>
        </div>
        {e.retroativo && (
          <p className="mx-4 mt-2 break-words text-[11px] leading-relaxed text-texto-secundario">
            Álbum retroativo: ele entra nos charts já na semana correspondente a essa data (em vez de estrear na semana 1), e
            todas as faixas entram como pendentes — você relança cada uma quando quiser.
          </p>
        )}
      </Secao>

      <Secao titulo={`Faixas (${e.quantidade})`}>
        <div className="mx-4 min-w-0 space-y-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Diminuir quantidade de faixas"
              disabled={e.quantidade <= 1}
              onClick={() => e.setQuantidade(e.quantidade - 1)}
              className={PASSO}
            >
              <Minus className="size-4 shrink-0" aria-hidden="true" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              aria-label="Quantidade de faixas"
              min={1}
              max={MAX_FAIXAS}
              value={e.quantidade}
              onChange={(ev) => e.setQuantidade(parseInt(ev.target.value, 10))}
              className={`${CAMPO_EDITOR_BASE} w-20 shrink-0 text-center`}
            />
            <button
              type="button"
              aria-label="Aumentar quantidade de faixas"
              disabled={e.quantidade >= MAX_FAIXAS}
              onClick={() => e.setQuantidade(e.quantidade + 1)}
              className={PASSO}
            >
              <Plus className="size-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
          {multidisco && (
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              Álbum com mais de um disco (Deluxe/Edição Especial): marque o número do disco de cada faixa abaixo — a posição
              reinicia em 1 a cada disco, igual no Spotify.
            </p>
          )}
        </div>
        <div className="mt-3 space-y-3">
          {e.faixas.map((faixa, i) => (
            <div key={i} className="min-w-0">
              {multidisco && (i === 0 || discoDe(i) !== discoDe(i - 1)) && (
                <p className="mx-4 mb-1 text-[12px] font-black uppercase tracking-wider text-destaque">Disco {discoDe(i)}</p>
              )}
              <FaixaAlbumEditor
                faixa={faixa}
                aoMudar={(patch) => e.mudarFaixa(i, patch)}
                multidisco={multidisco}
                pedeFoco={faixaExigeFoco(faixa, e.retroativo)}
                catalogo={e.catalogo}
                rotulo={`Faixa #${faixa.num}`}
                numeroVisivel={faixa.num}
              />
            </div>
          ))}
        </div>
      </Secao>

      <Secao titulo="Arquivos">
        <div className="mx-4 min-w-0 space-y-4">
          <div className="min-w-0 space-y-2">
            <span className={ROTULO}>Capa do Álbum</span>
            <div className="flex min-w-0 items-center gap-3">
              {e.previaCapa ? (
                <img src={e.previaCapa} alt="Capa escolhida" className="size-16 shrink-0 rounded-xl border border-linha object-cover" />
              ) : (
                <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                  <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <input
                  id="novo-album-capa"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    ev.target.value = "";
                    if (f) e.escolherCapa(f);
                  }}
                />
                <label htmlFor="novo-album-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                  <span className="min-w-0 truncate">Selecione a Capa</span>
                </label>
              </div>
            </div>
            <label htmlFor="novo-album-capa-link" className="block text-[12px] text-texto-secundario">Ou cole o link da capa (Drive) aqui</label>
            <input
              id="novo-album-capa-link"
              type="text"
              value={e.capaLink}
              onChange={(ev) => e.setCapaLink(ev.target.value)}
              placeholder="Ou cole o link da capa (Drive) aqui"
              className={CAMPO_EDITOR}
            />
          </div>

          <div className="min-w-0 space-y-2">
            <span className={ROTULO}>Encartes / Imagens Adicionais</span>
            <input
              id="novo-album-encartes"
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(ev) => {
                const lista = ev.target.files ? Array.from(ev.target.files) : null;
                ev.target.value = "";
                if (lista && lista.length > 0) e.setEncartes(lista); // cancelar não limpa o que já estava escolhido
              }}
            />
            <label htmlFor="novo-album-encartes" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
              <span className="min-w-0 truncate">Selecione os Encartes (Fotos)</span>
            </label>
            {e.encartes.length > 0 && (
              <p className="text-[12px] text-destaque">{e.encartes.length} encarte(s) selecionado(s)</p>
            )}
          </div>

          <FaixaEnvio envio={e.envio} />
        </div>
      </Secao>

      <Secao titulo="Extras">
        <div className="mx-4 min-w-0 space-y-2">
          <span className={ROTULO}>Botões do Tópico (Opcional)</span>
          <ExtraMaterialEditor
            value={e.extra}
            onChange={e.setExtra}
            folderType="materiaisAlbum"
            contexto={`${e.artista} ${e.titulo}`.trim()}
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
        <button type="button" disabled={e.enviando} onClick={() => void e.publicar()} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
          <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : e.retroativo ? "Publicar álbum retroativo" : "Publicar álbum"}</span>
        </button>
        <p className="break-words text-[12.5px] leading-relaxed text-texto-secundario">
          Quer acrescentar faixas a um álbum que já lançou?{" "}
          <Link
            to="/empire-play/gestao"
            search={{ tab: "album", acao: "substituir" }}
            className="inline-flex min-h-11 items-center font-bold text-destaque underline"
          >
            Substituir nos Charts
          </Link>
        </p>
      </div>

      <Folha aberto={aberto === "artista"} titulo="Artista do álbum" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista">
            <ListaOpcoes opcoes={e.artistasDoJogador} atual={e.artista} aoEscolher={(v) => { e.setArtista(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "tipo"} titulo="Tipo" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="tipo">
            <ListaOpcoes opcoes={TIPOS_ALBUM} atual={e.tipo} aoEscolher={(v) => { e.trocarTipo(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "data"} titulo="Data real de lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="data" className="space-y-3">
            <input
              type="date"
              aria-label="Data real de lançamento"
              value={e.dataRetroativo}
              onChange={(ev) => e.setDataRetroativo(ev.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={CAMPO_EDITOR}
            />
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              Só para álbum retroativo: ele entra nos charts já na semana correspondente a essa data (em vez de estrear na
              semana 1), e todas as faixas entram como pendentes. Deixe em branco para um lançamento de agora.
            </p>
            <div className="flex min-w-0 gap-2">
              {(e.dataRetroativo || e.retroativo) && (
                <button type="button" onClick={() => e.setDataRetroativo("")} className={BOTAO_SEC}>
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
    </div>
  );
}
