// Fase 8, entrega 3b — modo "Substituir nos Charts": troca a capa, edita o encarte e/ou acrescenta
// faixas a um álbum JÁ LANÇADO, sem duplicar o registro nos charts. Vive ao lado do Registrar
// (`RegistrarAlbum`), com o seletor de `TelaNovoAlbum` trocando entre os dois.
//
// As regras moram em `src/lib/gestao/substituirAlbum.ts` (testado) — inclusive a do encarte, onde
// campo ausente e lista vazia dizem coisas OPOSTAS ao servidor.
//
// No fim: erro/sucesso, andamento do envio, botão "Salvar Alterações" e a folha de confirmação.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`).
import { AlertTriangle, CheckCircle2, ImageIcon, Minus, Plus, Trash2, Upload } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { Secao, BOTAO_PRI, BOTAO_SEC, BOTAO_SETA, CAMPO_EDITOR } from "@/components/Lancamento/beta/PecasEditor";
import { driveImg } from "@/lib/api";
import { FAIXAS_MAX, FAIXAS_SUBST_MIN, rotuloNovaFaixa } from "@/lib/gestao/substituirAlbum";
import { faixaExigeFoco } from "@/lib/gestao/novoAlbum";
import { FaixaAlbum } from "./FaixaAlbum";
import { LoadErrorState } from "@/components/LoadErrorState";
import { useSubstituirAlbum } from "./useSubstituirAlbum";

/** Hoje: a lista de resultados da busca mostra no máximo 20. */
const MAX_RESULTADOS = 20;

/**
 * Campo numérico estreito (quantidade de faixas). NÃO é `${CAMPO_EDITOR} w-16`: o `w-full` do
 * CAMPO_EDITOR vence e o campo esticava empurrando o "+" para fora da tela. Mesma classe do
 * `CAMPO_NUMERO` do RegistrarAlbum (duplicada para não exportar nada novo de lá).
 */
const CAMPO_NUMERO =
  "min-h-11 w-16 shrink-0 rounded-xl bg-folha-2 px-3 text-center text-[14px] text-foreground outline-none focus:ring-2 focus:ring-destaque/60 disabled:opacity-60";

const ROTULO = "block text-[12px] font-bold uppercase tracking-wider text-texto-secundario";

export function SubstituirAlbum({ ativo = true }: { ativo?: boolean }) {
  const e = useSubstituirAlbum(ativo);
  const consulta = e.consulta.trim();
  const resultados = consulta ? e.albuns.filter((a) => a.label.toLowerCase().includes(consulta.toLowerCase())) : [];

  // Igual ao Registrar: desligado não desenha nada e continua montado, guardando o preenchido.
  if (!ativo) return null;

  return (
    <>
      <Secao titulo="Qual álbum">
        <div data-bloco="album" className="mx-4 min-w-0 space-y-2">
          {e.album ? (
            <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-folha-2 px-3 py-2">
              <span data-album-escolhido className="min-w-0 flex-1 break-words text-[14px] font-bold text-foreground">{e.album.label}</span>
              <button type="button" onClick={e.trocarAlbum} className={BOTAO_SEC}>
                <span className="min-w-0 truncate">Trocar</span>
              </button>
            </div>
          ) : (
            <>
              <input
                type="text"
                aria-label="Buscar álbum já lançado"
                value={e.consulta}
                onChange={(ev) => e.setConsulta(ev.target.value)}
                placeholder="Busque pelo título do álbum já lançado..."
                className={CAMPO_EDITOR}
              />
              {e.erroAlbuns ? (
                <LoadErrorState compacto onRetry={e.recarregarAlbuns} />
              ) : e.carregandoAlbuns ? (
                <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p>
              ) : e.albuns.length === 0 ? (
                <p data-sem-albuns className="px-1 text-[13px] italic text-texto-secundario">
                  Você ainda não tem álbum lançado para substituir.
                </p>
              ) : consulta ? (
                // Em fluxo (nunca `absolute`): a lista de hoje cobre o que está embaixo.
                <div data-resultados className="max-h-48 min-w-0 space-y-2 overflow-y-auto">
                  {resultados.slice(0, MAX_RESULTADOS).map((a) => (
                    <button
                      key={a.topicId}
                      type="button"
                      data-resultado={a.label}
                      onClick={() => e.escolherAlbum(a)}
                      className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 py-2 text-left text-[14px] font-bold text-foreground"
                    >
                      <span className="min-w-0 break-words">{a.label}</span>
                    </button>
                  ))}
                  {resultados.length === 0 && (
                    <p data-sem-resultado className="px-1 text-[13px] italic text-texto-secundario">Nenhum álbum encontrado.</p>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>
      </Secao>

      {e.album && (
        <>
          <Secao titulo="Faixas novas">
            {/* Teto de 30 nos dois caminhos (botões e campo digitável), como o Registrar. Mínimo 0:
                faixa nova é opcional, dá para salvar só trocando a capa. */}
            <div data-bloco="quantidade" className="mx-4 min-w-0 space-y-2">
              <span id="subst-album-qtd-rotulo" className={ROTULO}>
                Adicionar Faixas Novas (Opcional) ({e.faixas.length})
                {/* O que o álbum já tem hoje: sem isso a pessoa não sabe de onde a numeração parte.
                    Só aparece quando a tracklist do álbum é conhecida (`null` = álbum antigo). */}
                {typeof e.album?.faixas === "number" && (
                  <span className="font-normal text-texto-secundario"> · {e.album.faixas} faixas hoje</span>
                )}
              </span>
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  aria-label="Diminuir quantidade de faixas"
                  disabled={e.faixas.length <= FAIXAS_SUBST_MIN}
                  onClick={() => e.mudarQuantidade(Math.max(FAIXAS_SUBST_MIN, e.faixas.length - 1))}
                  className={BOTAO_SETA}
                >
                  <Minus className="size-4 shrink-0" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={FAIXAS_SUBST_MIN}
                  max={FAIXAS_MAX}
                  aria-labelledby="subst-album-qtd-rotulo"
                  value={e.faixas.length}
                  onChange={(ev) => e.mudarQuantidade(Math.min(FAIXAS_MAX, Math.max(FAIXAS_SUBST_MIN, parseInt(ev.target.value, 10) || 0)))}
                  className={CAMPO_NUMERO}
                />
                <button
                  type="button"
                  aria-label="Aumentar quantidade de faixas"
                  disabled={e.faixas.length >= FAIXAS_MAX}
                  onClick={() => e.mudarQuantidade(Math.min(FAIXAS_MAX, e.faixas.length + 1))}
                  className={BOTAO_SETA}
                >
                  <Plus className="size-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            {e.faixas.length > 0 && (
              <div data-bloco="faixas" className="mx-4 mt-4 min-w-0 space-y-3">
                <span className={ROTULO}>Lista de Faixas Novas</span>
                {/* Sem multidisco: o Substituir não manda `disco` ao servidor. */}
                {e.faixas.map((f, i) => (
                  <div key={i} className="min-w-0 space-y-2">
                    <FaixaAlbum
                      faixa={f}
                      nomeVisivel={rotuloNovaFaixa(f.num, e.album?.faixas)}
                      aoMudar={(patch) => e.mudarFaixa(i, patch)}
                      focoObrigatorio={faixaExigeFoco(f)}
                      musicasChart={e.musicasChart}
                      erroChart={e.erroChart}
                      carregandoChart={e.carregandoChart}
                      aoRecarregarChart={e.recarregarChart}
                      artistasConhecidos={e.artistasConhecidos}
                    />
                  </div>
                ))}
              </div>
            )}
          </Secao>

          <Secao titulo="Capa e encartes">
            <div className="mx-4 min-w-0 space-y-4">
              {e.encarteAtual.length > 0 && (
                <div data-bloco="encarte-atual" className="min-w-0 space-y-2">
                  <span className={ROTULO}>Encarte Atual</span>
                  <div className="grid grid-cols-3 gap-2">
                    {e.encarteAtual.map((url, i) => (
                      <div
                        key={`${url}-${i}`}
                        data-encarte={i}
                        className="relative aspect-square min-w-0 overflow-hidden rounded-lg border border-linha bg-superficie-1"
                      >
                        <img src={driveImg(url, 200)} alt={`Encarte ${i + 1}`} className="size-full object-cover" />
                        {/* Hoje este botão tem 24 px; aqui 44 px (alvo de toque mínimo). */}
                        <button
                          type="button"
                          data-remover-encarte={i}
                          aria-label={`Remover a imagem ${i + 1} do encarte`}
                          onClick={() => e.removerDoEncarte(i)}
                          className="absolute right-0 top-0 grid min-h-11 min-w-11 place-items-center text-foreground"
                        >
                          <span className="grid size-7 place-items-center rounded-full bg-folha-2 shadow">
                            <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div data-bloco="capa" className="min-w-0 space-y-2">
                <span className={ROTULO}>Nova Capa (Opcional)</span>
                <div className="flex min-w-0 items-center gap-3">
                  {e.previaCapa ? (
                    <img src={e.previaCapa} alt="Capa escolhida" className="size-16 shrink-0 rounded-xl border border-linha object-cover" />
                  ) : (
                    <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                      <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <input
                      id="subst-album-capa"
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(ev) => {
                        const f = ev.target.files?.[0];
                        if (f) e.setCapaFile(f);
                        // Zera para poder escolher O MESMO arquivo de novo: sem isto o `change` não dispara.
                        ev.target.value = "";
                      }}
                    />
                    <label htmlFor="subst-album-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                      <Upload className="size-4 shrink-0 text-destaque" aria-hidden="true" />
                      <span className="min-w-0">Selecione a Capa</span>
                    </label>
                  </div>
                </div>
                {/* Alternativa de emergência: o link ganha do arquivo. */}
                <input
                  type="text"
                  aria-label="Link da nova capa"
                  value={e.capaUrl}
                  onChange={(ev) => e.setCapaUrl(ev.target.value)}
                  placeholder="Ou cole o link da capa (Drive) aqui"
                  className={CAMPO_EDITOR}
                />
              </div>

              <div data-bloco="encartes" className="min-w-0 space-y-2">
                <span className={ROTULO}>Adicionar Imagens ao Encarte</span>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                    <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <input
                      id="subst-album-encartes"
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(ev) => {
                        if (ev.target.files) e.setEncartesFiles(Array.from(ev.target.files));
                        // Zera como a capa: sem isto, escolher OS MESMOS arquivos de novo não dispara `change`.
                        ev.target.value = "";
                      }}
                    />
                    <label htmlFor="subst-album-encartes" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                      <Upload className="size-4 shrink-0 text-destaque" aria-hidden="true" />
                      <span className="min-w-0">Selecione os Encartes (Fotos)</span>
                    </label>
                  </div>
                </div>
                {e.encartesFiles.length > 0 && (
                  <p data-contagem-encartes className="text-[11px] text-destaque">{e.encartesFiles.length} encarte(s) selecionado(s)</p>
                )}
              </div>
            </div>
          </Secao>
        </>
      )}

      {/* Sem álbum escolhido não há o que salvar; mas erro/sucesso ficam visíveis (depois de salvar
          o álbum é solto, e o sucesso precisa continuar na tela). */}
      <div className="mx-4 mt-6 min-w-0 space-y-3">
        <FaixaEnvio envio={e.envio} />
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
        {e.album && (
          <button type="button" disabled={e.enviando} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
            <span className="min-w-0 truncate">{e.enviando ? "Salvando…" : "Salvar Alterações"}</span>
          </button>
        )}
      </div>

      <Folha aberto={e.resumo !== null} titulo="Confirmar alterações" aoFechar={e.fecharResumo} movimento="beta">
        {(fechar) => (
          <div data-folha="confirmar" className="space-y-4">
            <dl className="space-y-3">
              {(e.resumo?.itens ?? []).map((l, i) => (
                <div key={`${l.label}-${i}`} className="min-w-0">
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
              <button type="button" disabled={e.enviando} onClick={() => void e.salvar()} className={`${BOTAO_PRI} w-full min-w-0`}>
                <span className="min-w-0 truncate">Salvar agora</span>
              </button>
              <button type="button" onClick={() => fechar()} className={`${BOTAO_SEC} w-full min-w-0`}>
                <span className="min-w-0 truncate">Voltar e revisar</span>
              </button>
            </div>
          </div>
        )}
      </Folha>
    </>
  );
}
