import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { LoadErrorState } from "@/components/LoadErrorState";
import { PosterAward } from "@/components/Premiacoes/PosterAward";
import { chaveInicio } from "@/hooks/useDadosInicio";
import { opcoesConsulta } from "@/lib/consultas";

// Mesma leitura (e a mesma chave) do Início › Premiações: vindo de lá, nada é lido de novo.
const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

// Protótipo `.awGrid`: 2 colunas, gap 12, padding 0 16. No tablet 3 e no computador 4 colunas
// (a vitrine inteira; os pôsteres ficam perto do tamanho do celular em vez de 500 px de largura).
const GRADE = "grid grid-cols-2 gap-3 px-4 min-[700px]:grid-cols-3 min-[1000px]:grid-cols-4";

/**
 * `/awards` do Beta (protótipo `awardsAll()`): tela empilhada "Awards" com o
 * texto de apoio e a grade de todos os pôsteres (`PosterAward variante="beta"`).
 * Carregando (esqueleto no formato), vazio (frase + ação) e erro ("Tentar novamente").
 */
export function AwardsBeta() {
  const awards = useQuery({
    queryKey: chaveInicio("awards", null),
    queryFn: () => api.listarAwards({ lancarErro: true }),
    ...CATALOGO,
  });
  const estado = awards.data ? "ok" : awards.isError ? "erro" : "carregando";

  return (
    <div data-awards-beta data-estado={estado} className="w-full min-w-0 pb-6">
      <p className="mx-4 mb-3 mt-3.5 text-[13px] text-texto-secundario">
        Histórico completo de vencedores e indicados de cada premiação.
      </p>
      {estado === "carregando" ? (
        <div aria-hidden="true" className={GRADE}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <div key={k} className="aspect-[4/5] animate-pulse rounded-[24px] bg-superficie-1" />
          ))}
        </div>
      ) : estado === "erro" ? (
        <div className="mx-4">
          <LoadErrorState compacto onRetry={() => void awards.refetch()} />
        </div>
      ) : !awards.data?.length ? (
        <div className="mx-4 rounded-[22px] bg-superficie-1 p-3.5 text-[13px] text-texto-secundario">
          <p>Nenhum award cadastrado ainda. Quando a primeira premiação entrar, os vencedores e indicados aparecem aqui.</p>
          <Link
            to="/"
            search={{ aba: "premiacoes" } as never}
            className="mt-1 inline-flex min-h-11 min-w-0 items-center rounded-[10px] px-1 font-bold text-destaque"
          >
            <span className="truncate">Ver premiações abertas</span>
          </Link>
        </div>
      ) : (
        <div className={GRADE}>
          {awards.data.map((a) => (
            <PosterAward key={a.nome} nome={a.nome} foto={a.foto} variante="beta" />
          ))}
        </div>
      )}
    </div>
  );
}
