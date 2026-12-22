// Fase 8, entrega 4a: a tela "Lançar faixa de álbum" do Beta — destino do item "Faixa de álbum" do
// menu Criar da casca (`/empire-play/gestao?acao=faixa-album`). Na versão anterior a mesma URL
// continua abrindo o modal de hoje (`LancarFaixaAlbumModal.tsx`, que não pode ser editado).
// Ver `docs/superpowers/specs/2026-12-22-fase-8-faixa-album-4a-design.md`.
//
// Listas, padrões, validação e corpo do POST moram em `src/lib/gestao/faixaAlbum.ts`. O que aparece
// na tela (foco fora do TRACKLIST ALBUM, participantes fora do SOLO) é decidido aqui, como no modal.
//
// Publicando, nada se edita e nenhuma outra faixa se escolhe: o "voltar" do celular ainda leva à
// lista (o histórico não se segura), mas com as linhas desligadas — o envio em curso é sempre o da
// faixa que se confirmou.
//
// Dois passos: escolher a faixa pendente e preencher o lançamento dela. O segundo é uma camada de
// histórico própria, para o "voltar" do celular levar à lista.
import { useEffect, useRef, useState } from "react";
import { ImageIcon, Trash2 } from "lucide-react";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { Folha } from "@/components/Beta/Folha";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { ExtraMaterialEditor } from "@/components/EmpirePlay/ExtraMaterial";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { CamposParticipantes } from "@/components/Lancamento/beta/CamposParticipantes";
import { AREA_EDITOR, BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, ListaOpcoes, Mensagem, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { rotuloFoco } from "@/lib/focoMusica";
import { MAX_PARTICIPANTES, TIPOS_MUSICA_FAIXA, TIPOS_SINGLE_FAIXA } from "@/lib/gestao/faixaAlbum";
import { useFaixaAlbum, type EstadoFaixaAlbum } from "./useFaixaAlbum";

const AVISO = "mx-4 break-words rounded-2xl bg-superficie-1 px-4 py-6 text-center text-[13px] text-texto-secundario";

/** As faixas pendentes e os estados da leitura: carregando, erro, vazio e a busca sem resultado. */
function ListaDeFaixas({ e }: { e: EstadoFaixaAlbum }) {
  if (e.carregandoFaixas) {
    return (
      <p role="status" className={AVISO}>
        Carregando faixas…
      </p>
    );
  }
  if (e.erroFaixas) {
    return (
      <>
        <Mensagem tipo="erro">Não deu para carregar as faixas agora.</Mensagem>
        <div className="mx-4 mt-3 flex min-w-0 justify-center">
          <button type="button" onClick={e.recarregarFaixas} className={`${BOTAO_SEC} max-w-full`}>
            <span className="min-w-0 truncate">Tentar de novo</span>
          </button>
        </div>
      </>
    );
  }
  if (e.faixas.length === 0) {
    // Sem artista nenhum também cai aqui: não há de quem listar.
    return (
      <p className={AVISO}>
        {e.semPendentes || !e.artista ? "Nenhuma faixa de álbum pendente pra esse artista." : "Nada encontrado com esse termo."}
      </p>
    );
  }
  return (
    <Grupo>
      {e.faixas.map((f) => (
        // A chave é a linha da planilha: dois álbuns podem ter faixas de mesmo título.
        <button
          key={f.musicaRowIndex}
          type="button"
          data-faixa={f.musicaRowIndex}
          disabled={e.enviando}
          onClick={() => e.escolherFaixa(f)}
          className="flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-2 text-left disabled:opacity-50"
        >
          <span className="min-w-0 flex-1">
            {/* Por inteiro: duas faixas do mesmo álbum podem começar igual. */}
            <span className="block break-words text-[14.5px] font-bold leading-snug text-foreground [overflow-wrap:anywhere]">{f.titulo}</span>
            <span className="block break-words text-[12px] text-texto-secundario [overflow-wrap:anywhere]">{f.album}</span>
          </span>
          <span className="shrink-0 rounded-full bg-fundo-amarelo-500-15 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-texto-amarelo-400">
            Pendente
          </span>
        </button>
      ))}
    </Grupo>
  );
}

const ROTULO_BLOCO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";

/** Capa e áudio da faixa. Nada é enviado aqui: o envio é do "publicar", e a barra é dele. */
function Arquivos({ e }: { e: EstadoFaixaAlbum }) {
  return (
    <Secao titulo="Arquivos">
      <div className="mx-4 min-w-0 space-y-4">
        <div className="min-w-0 space-y-2">
          <span className={ROTULO_BLOCO}>Capa</span>
          <div className="flex min-w-0 items-center gap-3">
            {e.previaCapa ? (
              <img
                data-previa-capa=""
                src={e.previaCapa}
                alt={e.capa ? "Capa escolhida" : "Capa atual"}
                className="size-16 shrink-0 rounded-xl border border-linha object-cover"
              />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <input
                id="faixa-album-capa"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) e.escolherCapa(f);
                  // Zera para a pessoa poder escolher O MESMO arquivo de novo.
                  ev.target.value = "";
                }}
              />
              <label htmlFor="faixa-album-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                <span className="min-w-0 truncate">{e.previaCapa ? "Trocar a capa" : "Selecionar a capa"}</span>
              </label>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="faixa-album-link" className={ROTULO_BLOCO}>
            Áudio: link do YouTube ou Drive
          </label>
          <input
            id="faixa-album-link"
            type="text"
            value={e.linkAudio}
            onChange={(ev) => e.setLinkAudio(ev.target.value)}
            placeholder="Link do Drive ou YouTube"
            className={CAMPO_EDITOR}
          />
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <input
              id="faixa-album-audio"
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) e.escolherAudio(f);
                ev.target.value = "";
              }}
            />
            <label htmlFor="faixa-album-audio" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
              <span className="min-w-0 truncate">Selecionar o arquivo de áudio</span>
            </label>
          </div>
          {e.audio && (
            <div className="flex min-w-0 items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[13px] text-texto-secundario">Selecionado: {e.audio.name}</p>
              <button
                type="button"
                aria-label="Tirar o arquivo de áudio"
                onClick={() => e.escolherAudio(null)}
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
  );
}

/** Letra e botões do tópico. O editor dos botões é o mesmo de hoje, com a mesma pasta e o mesmo contexto do modal. */
function Extras({ e }: { e: EstadoFaixaAlbum }) {
  return (
    <Secao titulo="Extras">
      <div className="mx-4 min-w-0 space-y-4">
        <div className="min-w-0 space-y-2">
          <label htmlFor="faixa-album-letra" className={ROTULO_BLOCO}>
            Letra
          </label>
          <textarea
            id="faixa-album-letra"
            rows={6}
            value={e.letra}
            onChange={(ev) => e.setLetra(ev.target.value)}
            placeholder="Cole ou digite a letra completa..."
            className={AREA_EDITOR}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <span className={ROTULO_BLOCO}>Botões do tópico (opcional)</span>
          {e.carregandoExtra ? (
            <p role="status" className="break-words text-[13px] text-texto-secundario">
              Carregando os botões do tópico…
            </p>
          ) : (
            <ExtraMaterialEditor
              value={e.extra}
              onChange={e.setExtra}
              folderType="materiaisMusica"
              contexto={`${e.artista} ${e.faixa?.titulo || ""}`.trim()}
            />
          )}
        </div>
      </div>
    </Secao>
  );
}

type Qual = "single" | "musica" | "foco" | null;

/** Passo 2: os tipos, o foco, quem participa, os arquivos e os extras da faixa escolhida. */
function Lancamento({ e }: { e: EstadoFaixaAlbum }) {
  const [aberto, setAberto] = useState<Qual>(null);
  // Chegou o foco salvo com a folha de escolher aberta: não há mais o que escolher.
  useEffect(() => {
    if (e.focoTravado) setAberto((a) => (a === "foco" ? null : a));
  }, [e.focoTravado]);
  const botao = (qual: Exclude<Qual, null>, nome: string) => (
    <button type="button" aria-label={`Editar ${nome}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );

  return (
    <>
      <Secao titulo="O lançamento">
        <Grupo>
          <LinhaCampo rotulo="Tipo de single" valor={e.tipoSingle} acao={botao("single", "tipo de single")} />
          <LinhaCampo rotulo="Tipo de música" valor={e.tipoMusica} acao={botao("musica", "tipo de música")} />
          {e.tipoSingle !== "TRACKLIST ALBUM" &&
            (e.focoTravado ? (
              <LinhaCampo
                rotulo="Foco do lançamento"
                valor={
                  <>
                    {rotuloFoco(e.focoTravado)}
                    <span className="block text-[12px] font-normal text-texto-secundario">Para alterar, fale com a administração.</span>
                  </>
                }
              />
            ) : (
              <LinhaCampo rotulo="Foco do lançamento" valor={e.foco ? rotuloFoco(e.foco) : "escolher"} acao={botao("foco", "foco do lançamento")} />
            ))}
        </Grupo>
      </Secao>

      {e.tipoMusica !== "SOLO" && (
        <Secao titulo="Participantes (feat)">
          <CamposParticipantes
            valores={e.participantes}
            extras={e.artistasDoJogador}
            maximo={MAX_PARTICIPANTES}
            trocar={e.trocarParticipante}
            adicionar={e.adicionarParticipante}
            tirar={e.tirarParticipante}
          />
        </Secao>
      )}

      <Arquivos e={e} />

      <Extras e={e} />

      <Folha aberto={aberto === "single"} titulo="Tipo de single" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="single">
            <ListaOpcoes opcoes={TIPOS_SINGLE_FAIXA} atual={e.tipoSingle} aoEscolher={(v) => { e.setTipoSingle(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "musica"} titulo="Tipo de música" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="musica">
            <ListaOpcoes opcoes={TIPOS_MUSICA_FAIXA} atual={e.tipoMusica} aoEscolher={(v) => { e.setTipoMusica(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "foco"} titulo="Foco do lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="foco" className="space-y-3">
            <FocoSelect value={e.foco} onChange={e.setFoco} obrigatorio className={CAMPO_EDITOR} />
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full min-w-0`}>
              <span className="min-w-0 truncate">Pronto</span>
            </button>
          </div>
        )}
      </Folha>
    </>
  );
}

export function TelaFaixaAlbum({ artistaInicial }: { artistaInicial?: string }) {
  const e = useFaixaAlbum(artistaInicial);
  const [escolhendoArtista, setEscolhendoArtista] = useState(false);
  const { fechar: voltarALista } = useHistoryOverlay(e.faixa !== null, () => e.escolherFaixa(null));
  // Publicada, a tela volta à lista com a rolagem de onde estava o botão: traz o recado à vista.
  const recados = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (e.sucesso) recados.current?.scrollIntoView({ block: "nearest" });
  }, [e.sucesso]);
  const recado = (
    <div ref={recados} data-recados="" className="min-w-0 scroll-mt-24">
      {e.sucesso && <Mensagem tipo="ok">{e.sucesso}</Mensagem>}
      {e.erro && <Mensagem tipo="erro">{e.erro}</Mensagem>}
    </div>
  );

  return (
    <div data-tela="faixa-album" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-24">
      <TituloTela>Lançar faixa de álbum</TituloTela>

      {/* Fica nos dois passos, como na tela de hoje. */}
      {e.artista && (
        <Grupo>
          <LinhaCampo
            rotulo="Artista"
            valor={e.artista}
            acao={
              e.artistasDoJogador.length > 1 ? (
                <button type="button" aria-label="Trocar artista" disabled={e.enviando} onClick={() => setEscolhendoArtista(true)} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Trocar</span>
                </button>
              ) : undefined
            }
          />
        </Grupo>
      )}

      {e.faixa ? (
        <div data-bloco="faixa-selecionada" data-faixa-linha={e.faixa.musicaRowIndex} className="min-w-0">
          <div data-bloco="formulario" inert={e.enviando} className="min-w-0">
          <Secao titulo="Faixa selecionada">
            <Grupo>
              <LinhaCampo rotulo="Faixa" valor={e.faixa.titulo} />
              <LinhaCampo rotulo="Álbum" valor={e.faixa.album} />
            </Grupo>
            <div className="mx-4 mt-3 flex min-w-0">
              <button type="button" onClick={voltarALista} className={`${BOTAO_SEC} max-w-full`}>
                <span className="min-w-0 truncate">Escolher outra faixa</span>
              </button>
            </div>
          </Secao>
          <Lancamento key={e.faixa.musicaRowIndex} e={e} />
          </div>
          {recado}
          <div className="mx-4 mt-6 flex min-w-0">
            {/* Os botões do tópico salvos ainda a caminho: publicar agora gravaria vazio por cima deles. */}
            <button type="button" disabled={e.enviando || e.carregandoExtra} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full`}>
              <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : "Lançar faixa"}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
        {recado}
        {/* Só se chega aqui publicando pelo "voltar" do celular: a barra acompanha. */}
        {e.enviando && (
          <div className="mx-4 mt-3 min-w-0">
            <p role="status" className="break-words text-[13px] text-texto-secundario">Publicando a faixa… Aguarde para escolher outra.</p>
            <FaixaEnvio envio={e.envio} />
          </div>
        )}
        <Secao titulo="Faixas pendentes">
          <div className="mx-4 mb-3 min-w-0">
            <input
              type="search"
              aria-label="Buscar faixa ou álbum"
              value={e.busca}
              onChange={(ev) => e.setBusca(ev.target.value)}
              placeholder="Buscar faixa ou álbum..."
              className={CAMPO_EDITOR}
            />
          </div>
          {/* `aria-busy` só na região da lista: na raiz, o leitor de tela poderia esconder a tela inteira. */}
          <div data-regiao="faixas" aria-busy={e.carregandoFaixas} className="min-w-0">
            <ListaDeFaixas e={e} />
          </div>
        </Secao>
        </>
      )}

      <Folha aberto={e.resumo !== null} titulo="Confirmar publicação" aoFechar={e.fecharResumo} movimento="beta">
        {(fechar) => (
          <div data-folha="confirmar" className="space-y-4">
            <dl className="space-y-3">
              {(e.resumo ?? []).map((l) => (
                <div key={l.label} className="min-w-0">
                  <dt className="text-[12px] text-texto-secundario">{l.label}</dt>
                  <dd className="break-words text-[14px] font-bold text-foreground [overflow-wrap:anywhere]">{l.valor}</dd>
                </div>
              ))}
            </dl>
            <div className="flex min-w-0 flex-col gap-2">
              <button type="button" onClick={() => void e.publicar()} className={`${BOTAO_PRI} w-full`}>
                <span className="min-w-0 truncate">Publicar agora</span>
              </button>
              <button type="button" onClick={() => fechar()} className={`${BOTAO_SEC} w-full`}>
                <span className="min-w-0 truncate">Voltar e revisar</span>
              </button>
            </div>
          </div>
        )}
      </Folha>

      <Folha aberto={escolhendoArtista} titulo="Artista" aoFechar={() => setEscolhendoArtista(false)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista">
            <ListaOpcoes
              opcoes={e.artistasDoJogador}
              atual={e.artista}
              aoEscolher={(a) => {
                e.setArtista(a);
                fechar();
              }}
            />
          </div>
        )}
      </Folha>
    </div>
  );
}
