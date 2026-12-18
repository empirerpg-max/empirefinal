// Fase 8, entrega 3a: a tela "Novo álbum" do Beta (modo Registrar) — destino dos itens "Registrar
// novo" e "Retroativo" do menu Criar (`/empire-play/gestao?tab=album[&acao=retroativo]`). Mesmo
// desenho das telas Nova música e Novo vídeo: mesmos campos, mesma ordem, mesmas regras da tela de
// hoje; o que muda é a roupa. As regras moram em `src/lib/gestao/novoAlbum.ts` (testado).
// "Substituir nos Charts" (`?acao=substituir`, entrega 3b) mora na mesma tela: o seletor "O que
// você quer fazer?" troca entre os dois modos (o conteúdo do Substituir é `SubstituirAlbum`).
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`).
import { useState, type KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, ImageIcon, Minus, Plus, Upload } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { ScrollRow } from "@/components/ScrollRow";
import { IndicadorPilula, RotuloPilula, classePilula } from "@/components/Casca/FileiraSecao";
import { BOTAO_PRI, BOTAO_SEC, BOTAO_SETA, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { ExtraMaterialEditor } from "@/components/EmpirePlay/ExtraMaterial";

/**
 * Campo numérico estreito (quantidade de faixas, disco da faixa).
 *
 * NÃO é `${CAMPO_EDITOR} w-16`: CAMPO_EDITOR traz `w-full`, e no Tailwind a ordem das classes
 * no atributo não decide qual vence — decide a ordem no CSS gerado. O `w-16` escrito depois era
 * ignorado, o campo esticava e empurrava o botão "+" para fora da tela (medido: 44 px fora em
 * 390 px e em 320 px). Por isso as classes vão escritas aqui sem o `w-full`.
 */
const CAMPO_NUMERO =
  "min-h-11 w-16 shrink-0 rounded-xl bg-folha-2 px-3 text-center text-[14px] text-foreground outline-none focus:ring-2 focus:ring-destaque/60 disabled:opacity-60";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { AVISO_RETROATIVO, FAIXAS_MAX, FAIXAS_MIN, TIPOS_ALBUM, TIPOS_ALBUM_MULTIDISCO, ehRetroativo, faixaExigeFoco } from "@/lib/gestao/novoAlbum";
import { FaixaAlbum } from "./FaixaAlbum";
import { useNovoAlbum } from "./useNovoAlbum";
import { SubstituirAlbum } from "./SubstituirAlbum";

export type ModoAlbum = "registrar" | "substituir";

// Textos de hoje (Gestao.tsx ~2823-2838).
const MODOS: { id: ModoAlbum; titulo: string; descricao: string }[] = [
  { id: "registrar", titulo: "Registrar", descricao: "Cadastra um álbum novo com suas faixas." },
  { id: "substituir", titulo: "Substituir nos Charts", descricao: "Troca capa, encarte e/ou adiciona faixas a um álbum já lançado." },
];

const discoDe = (d?: number) => (d && d > 0 ? d : 1);

export function TelaNovoAlbum({
  artistaInicial,
  retroativoInicial = false,
  modoInicial = "registrar",
}: {
  artistaInicial?: string;
  retroativoInicial?: boolean;
  modoInicial?: ModoAlbum;
}) {
  const e = useNovoAlbum(artistaInicial, retroativoInicial);
  const [modo, setModo] = useState<ModoAlbum>(modoInicial);
  // Radiogrupo: setas movem a seleção (e o foco), como o padrão ARIA; só o marcado entra no Tab.
  const aoTeclar = (ev: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const passo = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : ev.key === "ArrowLeft" || ev.key === "ArrowUp" ? -1 : 0;
    if (!passo) return;
    ev.preventDefault();
    const alvo = MODOS[(i + passo + MODOS.length) % MODOS.length];
    setModo(alvo.id);
    const grupo = ev.currentTarget.parentElement;
    requestAnimationFrame(() => grupo?.querySelector<HTMLButtonElement>(`[data-modo="${alvo.id}"]`)?.focus());
  };
  const [artistaAberto, setArtistaAberto] = useState(false);
  const multidisco = TIPOS_ALBUM_MULTIDISCO.includes(e.tipo);
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;

  return (
    <div data-tela="novo-album" className="pb-24">
      <TituloTela>{modo === "substituir" ? "Substituir nos Charts" : "Novo álbum"}</TituloTela>

      <Secao titulo="O que você quer fazer?">
        <div role="radiogroup" aria-label="O que você quer fazer?" data-seletor="modo-album" className="mx-4 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          {MODOS.map((m, i) => {
            const ativo = m.id === modo;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={ativo}
                tabIndex={ativo ? 0 : -1}
                data-modo={m.id}
                onClick={() => setModo(m.id)}
                onKeyDown={(ev) => aoTeclar(ev, i)}
                className={`flex min-h-11 min-w-0 flex-col justify-center rounded-2xl px-4 py-3 text-left ${ativo ? "bg-destaque text-background" : "bg-superficie-1 text-foreground"}`}
              >
                <span className="min-w-0 break-words text-[14px] font-bold">{m.titulo}</span>
                <span className={`mt-0.5 min-w-0 break-words text-[12px] leading-snug ${ativo ? "text-background" : "text-texto-secundario"}`}>{m.descricao}</span>
              </button>
            );
          })}
        </div>
      </Secao>

      {modo === "substituir" ? (
        <SubstituirAlbum />
      ) : (
        <>
        <Secao titulo="O álbum">
          {/* Retroativo (Gestao.tsx ~2749): com "Material antigo" ligado o retroativo liga sozinho e a
              data vem da data do material antigo; o interruptor do retroativo some e entra o aviso. */}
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
          {e.materialAntigo ? (
            <p data-aviso="material-antigo" className="mx-4 mb-3 min-w-0 break-words rounded-xl bg-superficie-1 px-3 py-3 text-[12px] leading-relaxed text-foreground">
              <span className="font-bold text-destaque">Material antigo</span> — a data real de lançamento abaixo é obrigatória; o álbum entra nos charts já na semana correspondente a ela (em vez de estrear na semana 1), e todas as faixas entram como pendentes.
            </p>
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={e.retroativo}
              data-chave="retroativo"
              onClick={() => e.setRetroativo(!e.retroativo)}
              className="mx-4 mb-3 flex min-h-11 w-[calc(100%-2rem)] min-w-0 items-center justify-between gap-3 rounded-xl bg-superficie-1 px-3 py-2 text-left"
            >
              <span className="min-w-0 flex-1 break-words text-[14px] font-semibold text-foreground">Álbum retroativo</span>
              <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${e.retroativo ? "justify-end bg-destaque" : "justify-start bg-superficie-3"}`}>
                <span className="size-5 rounded-full bg-foreground" />
              </span>
            </button>
          )}
          {ehRetroativo(e) && (
            <div data-bloco="data-retroativa" className="mx-4 mb-3 min-w-0 space-y-2 rounded-2xl bg-superficie-1 px-4 py-3">
              <label htmlFor="novo-album-data" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
                Data real de lançamento
              </label>
              <input
                id="novo-album-data"
                type="date"
                value={e.materialAntigo ? e.dataAntiga : e.dataRetroativa}
                onChange={(ev) => (e.materialAntigo ? e.setDataAntiga(ev.target.value) : e.setDataRetroativa(ev.target.value))}
                max={new Date().toISOString().slice(0, 10)}
                className={CAMPO_EDITOR}
              />
              {!e.materialAntigo && <p className="break-words text-[11px] leading-relaxed text-texto-secundario">{AVISO_RETROATIVO}</p>}
            </div>
          )}

          <Grupo>
            {semVinculo ? (
              <div className="min-w-0 px-4 py-2">
                <label htmlFor="novo-album-artista" className="block text-[12px] text-texto-secundario">Artista do Álbum</label>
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
                rotulo="Artista do Álbum"
                valor={e.carregandoPerfil ? "Carregando…" : e.artista || "—"}
                acao={
                  e.carregandoPerfil ? undefined : (
                    <button type="button" aria-label="Editar artista do álbum" onClick={() => setArtistaAberto(true)} className={BOTAO_SEC}>
                      <span className="min-w-0 truncate">Editar</span>
                    </button>
                  )
                }
              />
            )}
          </Grupo>

          <div className="mx-4 mt-3 min-w-0 space-y-2">
            <label htmlFor="novo-album-titulo" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Título do Álbum</label>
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

          <div className="mt-3 min-w-0 space-y-2">
            <span id="novo-album-tipo-rotulo" className="mx-4 block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Tipo</span>
            {/* Fileira rolável: texto de aba nunca sai cortado (CLAUDE.md). Itens com shrink-0 e
                padding real (classePilula), sem truncate; "Edição Especial" rola em tela estreita. */}
            <ScrollRow rotulo="Tipo do álbum" selecionado={e.tipo}>
              {TIPOS_ALBUM.map((t, i) => (
                <div key={t} data-scroll-item={t} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === TIPOS_ALBUM.length - 1 ? "pr-4" : "pr-2"}`}>
                  <button type="button" data-tipo={t} aria-pressed={t === e.tipo} onClick={() => e.setTipo(t)} className={classePilula(t === e.tipo)}>
                    <IndicadorPilula ativa={t === e.tipo} grupo="novo-album-tipo" />
                    <RotuloPilula>{t}</RotuloPilula>
                  </button>
                </div>
              ))}
            </ScrollRow>
          </div>
        </Secao>

        <Secao titulo="Faixas">
          {/* Quantidade: 1–30 nos dois caminhos (botões e campo digitável).
              DIVERGÊNCIA PROPOSITAL de hoje, autorizada pelo dono em 17/12: lá o teto de 30 vale só
              para o botão + (Math.min(30, n + 1)); o campo digitável só tem piso (Gestao.tsx ~2938),
              então digitando dá para pedir 99 faixas e a tela cria as 99 linhas. Aqui o teto vale nos
              dois caminhos. A tela de hoje fica como está (sai de cena quando o Beta virar oficial). */}
          <div data-bloco="quantidade" className="mx-4 min-w-0 space-y-2">
            <span id="novo-album-qtd-rotulo" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Quantidade de Faixas ({e.faixas.length})
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Diminuir quantidade de faixas"
                disabled={e.faixas.length <= FAIXAS_MIN}
                onClick={() => e.mudarQuantidade(Math.max(FAIXAS_MIN, e.faixas.length - 1))}
                className={BOTAO_SETA}
              >
                <Minus className="size-4 shrink-0" aria-hidden="true" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={FAIXAS_MIN}
                max={FAIXAS_MAX}
                aria-labelledby="novo-album-qtd-rotulo"
                value={e.faixas.length}
                onChange={(ev) => e.mudarQuantidade(Math.min(FAIXAS_MAX, Math.max(FAIXAS_MIN, parseInt(ev.target.value, 10) || 1)))}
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

          <div data-bloco="faixas" className="mx-4 mt-4 min-w-0 space-y-3">
            <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Lista de Faixas do Álbum</span>
            {multidisco && (
              <p data-ajuda="multidisco" className="break-words text-[11px] leading-relaxed text-texto-secundario">
                Álbum com mais de um disco (Deluxe/Edição Especial): marque o número do disco de cada faixa abaixo — a posição reinicia em 1 a cada disco, igual no Spotify.
              </p>
            )}
            {/* key por índice: a lista não é reordenável aqui e `ajustarQuantidade` preserva o conteúdo. */}
            {e.faixas.map((f, i) => {
              const disco = discoDe(f.disco);
              const mostraCabecalho = multidisco && (i === 0 || disco !== discoDe(e.faixas[i - 1].disco));
              return (
                <div key={i} className="min-w-0 space-y-2">
                  {mostraCabecalho && (
                    <p data-cabecalho-disco={disco} className="mt-3 text-[12px] font-black uppercase tracking-wider text-destaque">Disco {disco}</p>
                  )}
                  {multidisco && (
                    <div data-disco-faixa={i + 1} className="flex min-w-0 items-center gap-2">
                      <label htmlFor={`novo-album-disco-${i}`} className="min-w-0 text-[11px] font-bold uppercase tracking-wider text-texto-secundario">
                        Disco desta faixa
                      </label>
                      <input
                        id={`novo-album-disco-${i}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={20}
                        value={disco}
                        onChange={(ev) => e.mudarFaixa(i, { disco: Math.max(1, parseInt(ev.target.value, 10) || 1) })}
                        className={CAMPO_NUMERO}
                      />
                    </div>
                  )}
                  <FaixaAlbum
                    faixa={f}
                    aoMudar={(patch) => e.mudarFaixa(i, patch)}
                    focoObrigatorio={faixaExigeFoco(f, ehRetroativo(e))}
                    musicasChart={e.musicasChart}
                    erroChart={e.erroChart}
                    carregandoChart={e.carregandoChart}
                    aoRecarregarChart={e.recarregarChart}
                    artistasConhecidos={e.artistasConhecidos}
                  />
                </div>
              );
            })}
          </div>
        </Secao>

        <Secao titulo="Capa e encartes">
          <div className="mx-4 min-w-0 space-y-4">
            <div data-bloco="capa" className="min-w-0 space-y-2">
              <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Capa do Álbum</span>
              <div className="flex min-w-0 items-center gap-3">
                {e.previaCapa ? (
                  <img src={e.previaCapa} alt="Capa escolhida" className="size-16 shrink-0 rounded-xl border border-linha object-cover" />
                ) : (
                  <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                    <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {/* Sem recorte de imagem aqui (pedido do dono: capa de música/álbum fica fora do editor de recorte). */}
                  <input
                    id="novo-album-capa"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(ev) => {
                      const f = ev.target.files?.[0];
                      if (f) e.setCapaFile(f);
                      // Zera para poder escolher O MESMO arquivo de novo depois de trocar.
                      ev.target.value = "";
                    }}
                  />
                  <label htmlFor="novo-album-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                    <Upload className="size-4 shrink-0 text-destaque" aria-hidden="true" />
                    <span className="min-w-0">Selecione a Capa</span>
                  </label>
                </div>
              </div>
              {/* Alternativa de emergência: o link ganha do arquivo (subirArquivosAlbum). */}
              <input
                type="text"
                aria-label="Link da capa do álbum"
                value={e.capaUrl}
                onChange={(ev) => e.setCapaUrl(ev.target.value)}
                placeholder="Ou cole o link da capa (Drive) aqui"
                className={CAMPO_EDITOR}
              />
            </div>

            <div data-bloco="encartes" className="min-w-0 space-y-2">
              <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Encartes / Imagens Adicionais</span>
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                  <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <input
                    id="novo-album-encartes"
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(ev) => {
                      if (ev.target.files) e.setEncartes(Array.from(ev.target.files));
                      // Zera como o campo da capa acima: sem isto, escolher OS MESMOS arquivos
                      // depois de publicar (a limpeza esvazia `encartes`) não dispara `change`,
                      // e o álbum seguinte subia sem encarte nenhum, sem avisar.
                      ev.target.value = "";
                    }}
                  />
                  <label htmlFor="novo-album-encartes" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                    <Upload className="size-4 shrink-0 text-destaque" aria-hidden="true" />
                    <span className="min-w-0">Selecione os Encartes (Fotos)</span>
                  </label>
                </div>
              </div>
              {e.encartes.length > 0 && (
                <p data-contagem-encartes className="text-[11px] text-destaque">{e.encartes.length} encarte(s) selecionado(s)</p>
              )}
            </div>

            {/* "Botões do Tópico (Opcional)" — a aba de hoje tem este bloco no modo Registrar
                (Gestao.tsx ~3101, folderType "materiaisAlbum") e a Nova música do Beta também.
                Sem ele a canalização do hook (extra / saveExtraMaterial) existia mas nunca era
                alimentada, e quem publica álbum com botão de loja perdia isso em silêncio. */}
            <div data-bloco="extra" className="min-w-0 space-y-2">
              <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
                Botões do tópico (opcional)
              </span>
              <ExtraMaterialEditor
                value={e.extra}
                onChange={e.setExtra}
                folderType="materiaisAlbum"
                contexto={`${e.artista} ${e.titulo}`.trim()}
              />
            </div>
          </div>
        </Secao>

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
          <button type="button" disabled={e.enviando} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
            <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : "Publicar"}</span>
          </button>
        </div>

        <Folha aberto={e.resumo !== null} titulo="Confirmar publicação" aoFechar={e.fecharResumo} movimento="beta">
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

        <Folha aberto={artistaAberto} titulo="Artista do Álbum" aoFechar={() => setArtistaAberto(false)} movimento="beta">
          {(fechar) => (
            <div data-folha="artista" className="space-y-2">
              {e.artistasDoJogador.map((o) => (
                <button
                  key={o}
                  type="button"
                  data-opcao={o}
                  aria-pressed={o === e.artista}
                  onClick={() => { e.setArtista(o); fechar(); }}
                  className={`flex min-h-11 w-full min-w-0 items-center rounded-xl px-4 text-left text-[14px] font-bold ${o === e.artista ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
                >
                  <span className="min-w-0 truncate">{o}</span>
                </button>
              ))}
            </div>
          )}
        </Folha>
        </>
      )}
    </div>
  );
}
