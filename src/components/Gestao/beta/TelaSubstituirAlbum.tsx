// Fase 8, entrega 2: a tela "Substituir nos Charts" do Beta — destino de `?tab=album&acao=substituir`.
//
// Os mesmos campos, a mesma ordem e as mesmas regras do fluxo "Substituir nos Charts" da tela de
// hoje (`components/EmpirePlay/Gestao.tsx:3127-3345`, que não pode ser editada): trocar a capa e o
// encarte e/ou acrescentar faixas a um álbum já lançado. As regras moram em
// `src/lib/gestao/novoAlbum.ts`, a faixa em `FaixaAlbumEditor.tsx` e o envio em
// `useSubstituirAlbum.ts` — esta tela não decide nada sozinha. Substitui DIRETO, sem confirmação.
//
// O rótulo da faixa soma as que o álbum já tem ("Nova faixa #13" num álbum de 12) e a linha "12
// faixas hoje" aparece sob o álbum escolhido. É SÓ rótulo: o `num` do POST segue 1, 2, 3… Sem a
// contagem (álbum sem tracklist e leitura que não chegou ou falhou) vale o rótulo de hoje e some a linha.
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, CAMPO_EDITOR_BASE, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { AlertTriangle, CheckCircle2, ImageIcon, Minus, Plus, Trash2 } from "lucide-react";
import { LoadErrorState } from "@/components/LoadErrorState";
import { driveImg } from "@/lib/api";
import { faixaExigeFoco, linhaFaixasHoje, numeroNovaFaixa, rotuloNovaFaixa } from "@/lib/gestao/novoAlbum";
import { FaixaAlbumEditor } from "./FaixaAlbumEditor";
import { MAX_FAIXAS } from "./useNovoAlbum";
import { useSubstituirAlbum } from "./useSubstituirAlbum";

const ROTULO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";
const PASSO = "grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-foreground disabled:opacity-30";

// `artistaInicial` chega da rota como nas outras telas, mas aqui não se aplica: o álbum é escolhido
// numa busca entre os álbuns do jogador (a tela de hoje também não o usa nesse fluxo).
export function TelaSubstituirAlbum(_props: { artistaInicial?: string }) {
  const e = useSubstituirAlbum();

  return (
    <div data-tela="substituir-album" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-24">
      <TituloTela>Substituir nos Charts</TituloTela>

      <Secao titulo="Qual álbum">
        <div className="mx-4 min-w-0 space-y-2">
          {e.album ? (
            <>
              <div className="flex min-w-0 items-center gap-2 rounded-xl bg-superficie-1 pl-4">
                <span className="min-w-0 flex-1 break-words text-[14px] font-bold text-foreground">{e.album.label}</span>
                <button type="button" aria-label="Trocar o álbum escolhido" onClick={() => e.escolherAlbum(null)} className={`${BOTAO_SEC} shrink-0`}>
                  <span className="min-w-0 truncate">Trocar</span>
                </button>
              </div>
              {linhaFaixasHoje(e.faixasDoAlbum) && (
                <p data-faixas-hoje="" className="px-1 text-[13px] text-texto-secundario">{linhaFaixasHoje(e.faixasDoAlbum)}</p>
              )}
            </>
          ) : (
            <>
              {e.erroLeitura && <LoadErrorState compacto onRetry={e.recarregar} />}
              <label htmlFor="substituir-busca" className={ROTULO}>Qual álbum você quer substituir?</label>
              <input
                id="substituir-busca"
                type="text"
                value={e.consulta}
                onChange={(ev) => e.setConsulta(ev.target.value)}
                placeholder="Busque pelo título do álbum já lançado..."
                className={CAMPO_EDITOR}
              />
              {e.consulta.trim() && (
                <div className="max-h-56 min-w-0 space-y-2 overflow-y-auto">
                  {e.achados.map((a) => (
                    <button
                      key={a.topicId}
                      type="button"
                      data-album={a.topicId}
                      onClick={() => e.escolherAlbum(a)}
                      className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 text-left text-[14px] text-foreground"
                    >
                      <span className="min-w-0 break-words">{a.label}</span>
                    </button>
                  ))}
                  {e.achados.length === 0 && (
                    <p className="px-1 text-[13px] italic text-texto-secundario">
                      {e.carregandoAlbuns ? "Carregando…" : e.erroLeitura ? "Não deu para carregar os álbuns." : "Nenhum álbum encontrado."}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </Secao>

      {e.album && (
        <>
          <Secao titulo={`Faixas novas (${e.quantidade})`}>
            <div className="mx-4 min-w-0 space-y-3">
              <span className={ROTULO}>Adicionar Faixas Novas (Opcional)</span>
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  aria-label="Diminuir quantidade de faixas novas"
                  disabled={e.quantidade <= 0}
                  onClick={() => e.setQuantidade(e.quantidade - 1)}
                  className={PASSO}
                >
                  <Minus className="size-4 shrink-0" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label="Quantidade de faixas novas"
                  min={0}
                  max={MAX_FAIXAS}
                  value={e.quantidade}
                  onChange={(ev) => e.setQuantidade(parseInt(ev.target.value, 10))}
                  className={`${CAMPO_EDITOR_BASE} w-20 shrink-0 text-center`}
                />
                <button
                  type="button"
                  aria-label="Aumentar quantidade de faixas novas"
                  disabled={e.quantidade >= MAX_FAIXAS}
                  onClick={() => e.setQuantidade(e.quantidade + 1)}
                  className={PASSO}
                >
                  <Plus className="size-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="mt-3 space-y-3">
              {e.faixas.map((faixa, i) => (
                <FaixaAlbumEditor
                  key={i}
                  faixa={faixa}
                  aoMudar={(patch) => e.mudarFaixa(i, patch)}
                  multidisco={false}
                  pedeFoco={faixaExigeFoco(faixa)}
                  catalogo={e.catalogo}
                  rotulo={rotuloNovaFaixa(faixa.num, e.faixasDoAlbum)}
                  numeroVisivel={numeroNovaFaixa(faixa.num, e.faixasDoAlbum)}
                />
              ))}
            </div>
          </Secao>

          <Secao titulo="Trocar arquivos (opcional)">
            <div className="mx-4 min-w-0 space-y-4">
              <div className="min-w-0 space-y-2">
                <span className={ROTULO}>Nova Capa (Opcional)</span>
                <div className="flex min-w-0 items-center gap-3">
                  {e.previaCapa ? (
                    <img src={e.previaCapa} alt="Nova capa escolhida" className="size-16 shrink-0 rounded-xl border border-linha object-cover" />
                  ) : (
                    <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                      <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <input
                      id="substituir-capa"
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        ev.target.value = "";
                        if (f) e.escolherCapa(f);
                      }}
                    />
                    <label htmlFor="substituir-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                      <span className="min-w-0 truncate">Selecione a Capa</span>
                    </label>
                  </div>
                </div>
                <label htmlFor="substituir-capa-link" className="block text-[12px] text-texto-secundario">Ou cole o link da nova capa (Drive) aqui</label>
                <input
                  id="substituir-capa-link"
                  type="text"
                  value={e.capaLink}
                  onChange={(ev) => e.setCapaLink(ev.target.value)}
                  placeholder="Ou cole o link da nova capa (Drive) aqui"
                  className={CAMPO_EDITOR}
                />
              </div>

              <div className="min-w-0 space-y-2">
                <span className={ROTULO}>Encarte</span>
                {e.encarteAtual.length > 0 && (
                  <div className="flex min-w-0 flex-wrap gap-2">
                    {e.encarteAtual.map((url, i) => (
                      <div key={`${url}-${i}`} data-encarte-atual={i} className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-linha bg-superficie-1">
                        <img src={driveImg(url, 200)} alt={`Encarte ${i + 1}`} className="size-full object-cover" />
                        <button
                          type="button"
                          aria-label={`Remover a imagem ${i + 1} do encarte atual`}
                          onClick={() => e.tirarDoEncarte(i)}
                          className="absolute right-0 top-0 grid size-11 place-items-center text-texto-perigo"
                        >
                          <span className="grid size-7 place-items-center rounded-full bg-superficie-2">
                            <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[12px] text-texto-secundario">Adicionar imagens novas:</p>
                <input
                  id="substituir-encartes"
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
                <label htmlFor="substituir-encartes" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                  <span className="min-w-0 truncate">Selecione os Encartes (Fotos)</span>
                </label>
                {e.encartes.length > 0 && <p className="text-[12px] text-destaque">{e.encartes.length} encarte(s) selecionado(s)</p>}
              </div>

              <FaixaEnvio envio={e.envio} />
            </div>
          </Secao>
        </>
      )}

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
        {e.album && (
          <button type="button" disabled={e.enviando} onClick={() => void e.publicar()} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
            <span className="min-w-0 truncate">{e.enviando ? "Substituindo…" : "Substituir no álbum"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
