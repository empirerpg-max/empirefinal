// Fase 8, entrega 3a: a tela "Novo álbum" do Beta (modo Registrar) — destino dos itens "Registrar
// novo" e "Retroativo" do menu Criar (`/empire-play/gestao?tab=album[&acao=retroativo]`). Mesmo
// desenho das telas Nova música e Novo vídeo: mesmos campos, mesma ordem, mesmas regras da tela de
// hoje; o que muda é a roupa. As regras moram em `src/lib/gestao/novoAlbum.ts` (testado).
// "Substituir nos Charts" (`?acao=substituir`) é a entrega 3b e segue na Gestão de hoje.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`).
import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { ScrollRow } from "@/components/ScrollRow";
import { IndicadorPilula, RotuloPilula, classePilula } from "@/components/Casca/FileiraSecao";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { TIPOS_ALBUM, ehRetroativo, faixaExigeFoco } from "@/lib/gestao/novoAlbum";
import { FaixaAlbum } from "./FaixaAlbum";
import { useNovoAlbum } from "./useNovoAlbum";

export function TelaNovoAlbum({ artistaInicial, retroativoInicial = false }: { artistaInicial?: string; retroativoInicial?: boolean }) {
  const e = useNovoAlbum(artistaInicial, retroativoInicial);
  const [artistaAberto, setArtistaAberto] = useState(false);
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;

  return (
    <div data-tela="novo-album" className="pb-24">
      <TituloTela>Novo álbum</TituloTela>

      <Secao titulo="O álbum">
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

      {/* Lista provisória: uma FaixaAlbum por faixa. A Tarefa 7 troca por quantidade, lista rolável e disco. */}
      <Secao titulo="Faixas">
        <div data-bloco="faixas" className="min-w-0 space-y-3">
          {e.faixas.map((f, i) => (
            <FaixaAlbum
              key={i}
              faixa={f}
              aoMudar={(patch) => e.mudarFaixa(i, patch)}
              focoObrigatorio={faixaExigeFoco(f, ehRetroativo(e))}
              musicasChart={e.musicasChart}
              erroChart={e.erroChart}
              carregandoChart={e.carregandoChart}
              aoRecarregarChart={e.recarregarChart}
              artistasConhecidos={e.artistasConhecidos}
            />
          ))}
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
        {/* Desabilitado até a Tarefa 9 (o envio ainda não existe). */}
        <button type="button" disabled onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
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
    </div>
  );
}
