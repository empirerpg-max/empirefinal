import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { api } from "@/lib/api";
import { LoadErrorState } from "@/components/LoadErrorState";
import { IconeProto } from "@/components/Casca/IconeProto";
import { PosterAward } from "@/components/Premiacoes/PosterAward";
import { useJogador } from "@/hooks/useJogador";
import { useMovimento } from "@/hooks/useMovimento";
import { chaveInicio, useAbertasAgoraComEstado } from "@/hooks/useDadosInicio";
import { opcoesConsulta } from "@/lib/consultas";
import { abertasAgora } from "@/lib/inicio/praFazer";
import { Secao } from "./Secao";
import { Vazio } from "./Prateleira";
import { EsqueletoPraFazer, Linha, ListaPraFazer } from "./ListaPraFazer";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

type Estado = "carregando" | "ok" | "erro";

const erro = (recarregar: () => void) => (
  <div className="mx-4">
    <LoadErrorState compacto onRetry={recarregar} />
  </div>
);

/**
 * Início › Premiações do Beta (`/?aba=premiacoes`, protótipo `inicio()` com
 * `inicioTab === 'premiacoes'`): Abertas agora (indicar, votação, festival),
 * a vitrine de Awards (os 4 primeiros pôsteres + "Ver todos") e Seus prêmios
 * (o retroativo). Cada seção lê sozinha e tem esqueleto, vazio e erro.
 */
export function PremiacoesInicio() {
  const { jogador, carregado } = useJogador();
  const { item } = useMovimento();
  const abertas = useAbertasAgoraComEstado(jogador?.id ?? null);
  const itens = abertasAgora(abertas.abertas);
  const awards = useQuery({
    queryKey: chaveInicio("awards", null),
    queryFn: () => api.listarAwards({ lancarErro: true }),
    ...CATALOGO,
  });

  // Com algo aberto, mostra (mesmo com outra fonte falhando); sem nada, só
  // diz "nenhuma aberta" quando as três leram de fato.
  const estadoAbertas: Estado = itens.length
    ? "ok"
    : !carregado || abertas.carregando
      ? "carregando"
      : abertas.erro
        ? "erro"
        : "ok";
  const estadoAwards: Estado = awards.data ? "ok" : awards.isError ? "erro" : "carregando";

  const secoes: { id: string; estado: Estado; no: ReactNode }[] = [
    {
      id: "abertas",
      estado: estadoAbertas,
      no: (
        <Secao titulo="Abertas agora">
          {estadoAbertas === "carregando" ? (
            <EsqueletoPraFazer />
          ) : estadoAbertas === "erro" ? (
            erro(abertas.recarregar)
          ) : itens.length ? (
            <ListaPraFazer itens={itens} />
          ) : (
            <p className="mx-4 rounded-[22px] bg-superficie-1 p-3.5 text-[13px] text-texto-secundario">
              Nenhuma premiação aberta agora. Quando abrir indicação, votação ou inscrição em festival, aparece aqui.
            </p>
          )}
        </Secao>
      ),
    },
    {
      id: "awards",
      estado: estadoAwards,
      no: (
        <Secao titulo="Awards" acao={{ rotulo: "Ver todos", to: "/awards" }}>
          <p className="mx-4 -mt-1 mb-2.5 text-[12.5px] leading-[1.45] text-texto-secundario">
            A vitrine de hoje: vencedores e indicados de cada premiação, todos os anos.
          </p>
          {estadoAwards === "carregando" ? (
            <div aria-hidden="true" className="grid grid-cols-2 gap-3 px-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="aspect-[4/5] animate-pulse rounded-[24px] bg-superficie-1" />
              ))}
            </div>
          ) : estadoAwards === "erro" ? (
            erro(() => void awards.refetch())
          ) : !awards.data?.length ? (
            <Vazio>Nenhum award cadastrado ainda.</Vazio>
          ) : (
            <div className="grid grid-cols-2 gap-3 px-4">
              {awards.data.slice(0, 4).map((a) => (
                <PosterAward key={a.nome} nome={a.nome} foto={a.foto} variante="beta" />
              ))}
            </div>
          )}
        </Secao>
      ),
    },
    {
      id: "seusPremios",
      estado: "ok",
      no: (
        <Secao titulo="Seus prêmios">
          <div className="mx-4 min-w-0 overflow-hidden rounded-[18px] bg-superficie-1">
            <Linha
              icone={
                <span
                  className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-texto-principal"
                  style={{ background: "#64748b" }}
                >
                  <IconeProto nome="archive" className="size-[17px]" />
                </span>
              }
              titulo="Registrar prêmios já ganhos"
              apoio="Retroativo"
              para={{ to: "/premiacoes" }}
            />
          </div>
        </Secao>
      ),
    },
  ];

  return (
    // Protótipo: 26 px da pílula até o título "Abertas agora"; a fileira já deixa 11,5 e o título 22: sobe 7,5.
    <div data-premiacoes className="-mt-[7.5px] min-w-0 pb-6 min-[1000px]:px-4">
      {secoes.map((s, i) => {
        const c = item(i);
        return (
          <motion.div key={s.id} data-secao={s.id} data-estado={s.estado} initial={c.initial as any} animate={c.animate as any}>
            {s.no}
          </motion.div>
        );
      })}
    </div>
  );
}
