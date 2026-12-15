import { useEffect, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useBeta } from "@/hooks/useBeta";
import { acoesBoasVindas, mostrarBoasVindas } from "@/lib/beta/regras";
import type { NomeIconeProto } from "@/lib/casca/criar";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { IconeProto } from "@/components/Casca/IconeProto";
import { Folha } from "./Folha";
import { FolhaVoltarVersao } from "./FolhaVoltarVersao";

/** Reabre o popup em modo revisão ("Ver de novo o que mudou", no Como usar): sem marcar, sem "Prefiro…". */
export const EVENTO_ABRIR_BOAS_VINDAS = "empire:abrir-boas-vindas";

/**
 * Onde ficou cada coisa (protótipo, bloco `data-oque-mudou`). Só o que o Beta
 * já tem.
 */
const ONDE_FICOU: readonly [NomeIconeProto, string, string][] = [
  ["tv", "Empire TV, Turnês e Premiações", "Início › abas no topo"],
  ["archive", "Acervo (agora Imprensa)", "Social › Imprensa"],
  ["pen", "Gestão e Pre-save", "botão ＋ Criar"],
  ["user", "Perfil, Ponto, Market, Premiações", "sua foto, no topo"],
  ["forum", "Fórum", "aba própria na barra de baixo"],
  ["play", "Playlists ao vivo", "Charts › Ao vivo"],
];

// Botão do protótipo (.btn: 40 px visíveis, pílula, 13,5 px); a área de toque tem 44 px.
const BOTAO = `relative min-w-0 min-h-11 flex items-center justify-center px-4 text-[13.5px] font-bold ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-x-0 before:inset-y-0.5 before:rounded-full [&>*]:relative`;

/**
 * Popup de boas-vindas do Beta: abre sozinho na primeira vez (estado do
 * servidor diz `boasVindasVistas: false`), uma vez por jogador. Qualquer saída
 * (Começar, Ver o tutorial, Prefiro…, voltar, ✕, fundo, Esc) marca como visto.
 * `aoMudarAberto` avisa a raiz enquanto ele (ou a folha "Voltar para a versão
 * anterior" aberta dele) está na tela, para os popups diários esperarem.
 */
export function BoasVindasBeta({ aoMudarAberto }: { aoMudarAberto?: (aberto: boolean) => void } = {}) {
  const { estado, carregado, marcarBoasVindas } = useBeta();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [revisao, setRevisao] = useState(false);
  const [voltar, setVoltar] = useState(false);
  const mostrar = mostrarBoasVindas(estado, carregado);
  const beta = estado.versao === "beta";
  // Uma abertura automática por montagem; o POST sai uma vez só.
  const abriuSozinho = useRef(false);
  const marcou = useRef(false);

  useEffect(() => {
    if (!mostrar || abriuSozinho.current) return;
    abriuSozinho.current = true;
    setRevisao(false);
    setAberto(true);
  }, [mostrar]);

  useEffect(() => {
    if (!beta) return;
    const abrir = () => {
      setRevisao(true);
      setAberto(true);
    };
    window.addEventListener(EVENTO_ABRIR_BOAS_VINDAS, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_BOAS_VINDAS, abrir);
  }, [beta]);

  const naTela = aberto || voltar;
  useEffect(() => {
    aoMudarAberto?.(naTela);
  }, [naTela, aoMudarAberto]);
  useEffect(() => () => aoMudarAberto?.(false), [aoMudarAberto]);

  const aoFechar = () => {
    setAberto(false);
    if (revisao || marcou.current) return;
    marcou.current = true;
    void marcarBoasVindas();
  };
  const acoes = acoesBoasVindas(estado, revisao);

  return (
    <>
      <Folha
        aberto={aberto}
        titulo="Bem-vindo ao Beta test"
        aoFechar={aoFechar}
        movimento="beta"
        classeTitulo="text-[19px]"
        antesDoTitulo={
          // Selo do protótipo (.betaPill): 22 px, âmbar, 10,5 px 900.
          <span className="grid h-[22px] shrink-0 place-items-center rounded-full bg-[#f59e0b] px-2 text-[10.5px] font-black leading-none tracking-[.08em] text-[#1a1200]">
            BETA
          </span>
        }
      >
        {(fechar) => (
          <div data-boas-vindas={revisao ? "revisao" : ""}>
            {/* O ✕ da Folha (44 px) deixa a linha do título mais alta que a do protótipo; o texto começa 4 px abaixo do círculo dele. */}
            <p className="-mt-2.5 mb-3 text-[12.5px] leading-[1.45] text-texto-secundario">
              Esta é a versão nova do Empire Hub. Nada saiu do app: seus artistas, lançamentos e comentários estão
              aqui. Veja onde ficou cada coisa:
            </p>
            <ul aria-label="Onde ficou cada coisa" className="min-w-0 overflow-hidden rounded-[18px] divide-y divide-linha">
              {ONDE_FICOU.map(([icone, titulo, onde]) => (
                <li key={titulo} className="flex min-w-0 items-center gap-3 px-3.5 py-3">
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-destaque text-sobre-destaque-2">
                    <IconeProto nome={icone} className="size-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-bold leading-[1.45]">{titulo}</b>
                    <small className="block truncate text-[12.5px] leading-[1.45] text-texto-secundario">{onde}</small>
                  </span>
                </li>
              ))}
            </ul>
            <p className="my-3 text-[12.5px] leading-[1.45] text-texto-secundario">
              Se algo der errado, toque em <b className="font-bold">BETA</b> no topo para reportar ou voltar para a
              versão anterior.
            </p>
            {/* Os 2 botões do protótipo: 40 px visíveis com 8 px entre eles (o toque de 44 px avança 2 px em cima e embaixo). */}
            <div className="-my-0.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                // muda de tela: só depois que a entrada da folha saiu do histórico
                onClick={() => fechar(() => router.navigate({ to: "/tutorial" }))}
                className={`${BOTAO} text-foreground before:bg-folha-2`}
              >
                <span className="truncate">Ver o tutorial</span>
              </button>
              <button type="button" onClick={() => fechar()} className={`${BOTAO} text-sobre-destaque-2 before:bg-destaque`}>
                <span className="truncate">Começar no Beta</span>
              </button>
            </div>
            {acoes.includes("anterior") && (
              <button
                type="button"
                // troca no mesmo toque: a folha nova reaproveita a entrada desta
                onClick={() => {
                  fechar();
                  setVoltar(true);
                }}
                // 18 px de texto a 12 px dos botões (protótipo); a área de toque tem 44 px.
                className={`mx-auto -mb-[13px] mt-[-1px] flex min-h-11 max-w-full min-w-0 items-center px-2 text-[12.5px] font-bold leading-[1.45] text-texto-secundario underline ${CLASSE_TOQUE}`}
              >
                <span className="truncate">Prefiro a versão anterior</span>
              </button>
            )}
          </div>
        )}
      </Folha>
      <FolhaVoltarVersao aberto={voltar} aoFechar={() => setVoltar(false)} />
    </>
  );
}
