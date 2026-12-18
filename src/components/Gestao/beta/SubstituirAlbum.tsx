// Fase 8, entrega 3b — modo "Substituir nos Charts". Por enquanto só a seção "Qual álbum" (busca
// do álbum já lançado). Encarte, faixas novas, folha e salvar são dos próximos grupos; as regras
// puras já estão em `src/lib/gestao/substituirAlbum.ts`.
import { Secao, BOTAO_SEC, CAMPO_EDITOR } from "@/components/Lancamento/beta/PecasEditor";
import { LoadErrorState } from "@/components/LoadErrorState";
import { useSubstituirAlbum } from "./useSubstituirAlbum";

/** Hoje: a lista de resultados da busca mostra no máximo 20. */
const MAX_RESULTADOS = 20;

export function SubstituirAlbum() {
  const e = useSubstituirAlbum();
  const consulta = e.consulta.trim();
  const resultados = consulta ? e.albuns.filter((a) => a.label.toLowerCase().includes(consulta.toLowerCase())) : [];

  return (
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
  );
}
