// Regras de cache da página de lançamento (Fórum do Beta, fase 1 de velocidade).
//
// POR QUE EXISTE (relato do dono, 09/12: "ao abrir um tópico do fórum ele demora MUITO...
// eu quero um site fluido, que eu clique e abra na hora"): o tópico era lido com
// `useState` + `useEffect` + `fetch` cru, sem cache nenhum. Abrir o MESMO tópico cinco vezes
// custava cinco buscas completas idênticas — voltar e entrar de novo nunca era instantâneo,
// por construção. A lista do Fórum já usava React Query com cache; só o tópico ficou de fora.
//
// Aqui moram as duas decisões que não são "chamar a biblioteca": o que vira chave e o que
// conta como falha que NÃO pode ser guardada.
import { carregarComentarios } from "./topico";
import type { ResultadoComentarios } from "./topico";
import type { RefLancamento } from "./topico";

/** 30 s: depois disso a tela ainda abre na hora (com o que está guardado) e atualiza por trás. */
export const TEMPO_FRESCO_TOPICO_MS = 30_000;

/** Chave do tópico no cache. `origem` entra porque álbum antigo e álbum novo têm ids iguais. */
export function chaveTopico(ref: RefLancamento): (string | undefined)[] {
  return ["forum", "topico", ref.tipo, ref.id, ref.origem];
}

/**
 * Esta resposta pode ser guardada?
 *
 * `false` = falha dura (a tela mostra "Não deu para carregar"). Guardar isso seria pior que
 * não ter cache: a pessoa sairia, voltaria e veria o MESMO erro na hora, sem nova tentativa.
 * Quem chama transforma em erro de verdade, que o React Query não serve como dado velho.
 *
 * Tópico que não existe (404) é resposta boa e fica guardada — é informação, não falha.
 * `falhaNoTopico` sozinho também fica: significa que a rota principal falhou mas os
 * comentários vieram pela reserva, ou seja, há conteúdo de verdade pra mostrar.
 */
export function respostaGuardavel(r: ResultadoComentarios): boolean {
  return !r.erro;
}

/**
 * As opções da consulta do tópico, num lugar só: a página usa com `useQuery` e a LISTA usa com
 * `prefetchQuery` no toque. Tem de ser o mesmo objeto de regras nos dois, senão o pré-carregado
 * entra com outra chave (ou outro frescor) e a página busca de novo — pré-carregar à toa.
 */
export function opcoesTopico(ref: RefLancamento) {
  return {
    queryKey: chaveTopico(ref),
    // `signal` é o cancelamento do próprio React Query: trocar de tópico descarta o resultado
    // em voo, que era o papel do token de corrida da versão anterior.
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<ResultadoComentarios> => {
      const r = await carregarComentarios(ref, () => !signal.aborted);
      // Falha dura não pode virar dado guardado (ver respostaGuardavel): virando erro, o React
      // Query não a serve como dado velho e "Tentar de novo" busca de verdade.
      if (!respostaGuardavel(r)) throw new Error("Não deu para carregar o tópico");
      return r;
    },
    staleTime: TEMPO_FRESCO_TOPICO_MS,
    // `carregarComentarios` já tenta duas vezes por dentro; repetir aqui dobraria a espera.
    retry: false,
    refetchOnWindowFocus: false,
  };
}

/**
 * Vale pré-buscar o tópico já no APERTAR (antes do clique)?
 *
 * Só com mouse/caneta. No dedo, `pointerdown` também acontece quando a pessoa só começou a ROLAR a lista — pré-buscar
 * ali gastaria uma leitura de verdade no servidor a cada arrastão, e o Fórum é uma lista longa. Com o dedo a busca
 * continua saindo no toque (clique), que é no máximo uns 150 ms depois; com mouse não existe esse risco, porque apertar
 * o botão não é gesto de rolagem.
 */
export function valePreBuscarNoApertar(tipoDePonteiro: string | undefined | null): boolean {
  return tipoDePonteiro === "mouse" || tipoDePonteiro === "pen";
}
