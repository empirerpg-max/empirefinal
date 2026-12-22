// Fase 8, entrega 4a: a tela "Lançar faixa de álbum" do Beta — destino do item "Faixa de álbum" do
// menu Criar da casca (`/empire-play/gestao?acao=faixa-album`). Na versão anterior a mesma URL
// continua abrindo o modal de hoje (`LancarFaixaAlbumModal.tsx`, que não pode ser editado).
// Ver `docs/superpowers/specs/2026-12-22-fase-8-faixa-album-4a-design.md`.
//
// Dois passos: escolher a faixa pendente e preencher o lançamento dela. O segundo é uma camada de
// histórico própria, para o "voltar" do celular levar à lista.
import { useState } from "react";
import { Folha } from "@/components/Beta/Folha";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Mensagem, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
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
          onClick={() => e.escolherFaixa(f)}
          className="flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] font-bold leading-snug text-foreground">{f.titulo}</span>
            <span className="block truncate text-[12px] text-texto-secundario">{f.album}</span>
          </span>
          <span className="shrink-0 rounded-full bg-fundo-amarelo-500-15 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-texto-amarelo-400">
            Pendente
          </span>
        </button>
      ))}
    </Grupo>
  );
}

export function TelaFaixaAlbum({ artistaInicial }: { artistaInicial?: string }) {
  const e = useFaixaAlbum(artistaInicial);
  const [escolhendoArtista, setEscolhendoArtista] = useState(false);
  const { fechar: voltarALista } = useHistoryOverlay(e.faixa !== null, () => e.escolherFaixa(null));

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
                <button type="button" aria-label="Trocar artista" onClick={() => setEscolhendoArtista(true)} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Trocar</span>
                </button>
              ) : undefined
            }
          />
        </Grupo>
      )}

      {e.faixa ? (
        <div data-bloco="faixa-selecionada" data-faixa-linha={e.faixa.musicaRowIndex} className="min-w-0">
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
        </div>
      ) : (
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
      )}

      <Folha aberto={escolhendoArtista} titulo="Artista" aoFechar={() => setEscolhendoArtista(false)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista" className="space-y-2">
            {e.artistasDoJogador.map((a) => (
              <button
                key={a}
                type="button"
                data-opcao={a}
                aria-pressed={a === e.artista}
                onClick={() => {
                  e.setArtista(a);
                  fechar();
                }}
                className={`flex min-h-11 w-full min-w-0 items-center rounded-xl px-4 text-left text-[14px] font-bold ${a === e.artista ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
              >
                <span className="min-w-0 truncate">{a}</span>
              </button>
            ))}
          </div>
        )}
      </Folha>
    </div>
  );
}
