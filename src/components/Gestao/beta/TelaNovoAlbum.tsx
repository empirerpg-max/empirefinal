// Fase 8: a tela do álbum no Beta — hospeda os DOIS modos do Criar, como a aba de hoje faz:
// "Registrar novo"/"Retroativo" (entrega 3a, `RegistrarAlbum`) e "Substituir nos Charts"
// (entrega 3b, `SubstituirAlbum`). O seletor "O que você quer fazer?" troca entre eles.
//
// Cada modo vive no seu arquivo, e os DOIS ficam montados o tempo todo: o modo que não está na
// tela desenha `null` mas guarda o que o jogador já preencheu, então trocar de modo e voltar
// devolve tudo — é o que a tela de hoje faz, onde os dois formulários moram no mesmo componente.
// Para isso não custar leitura de planilha, cada modo recebe `ativo` e só lê quando aparece pela
// primeira vez (ver `jaAtivou` nos dois hooks); antes dessa tranca, o `useNovoAlbum` lia as
// músicas em chart e o perfil mesmo com o Substituir na tela.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`).
import { useState, type KeyboardEvent } from "react";
import { Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { RegistrarAlbum } from "./RegistrarAlbum";
import { SubstituirAlbum } from "./SubstituirAlbum";

export type ModoAlbum = "registrar" | "substituir";

// Textos de hoje (Gestao.tsx ~2823-2838).
const MODOS: { id: ModoAlbum; titulo: string; descricao: string }[] = [
  { id: "registrar", titulo: "Registrar", descricao: "Cadastra um álbum novo com suas faixas." },
  { id: "substituir", titulo: "Substituir nos Charts", descricao: "Troca capa, encarte e/ou adiciona faixas a um álbum já lançado." },
];

export function TelaNovoAlbum({
  artistaInicial,
  retroativoInicial = false,
  modoInicial = "registrar",
}: {
  artistaInicial?: string;
  retroativoInicial?: boolean;
  modoInicial?: ModoAlbum;
}) {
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

      <SubstituirAlbum ativo={modo === "substituir"} />
      <RegistrarAlbum ativo={modo === "registrar"} artistaInicial={artistaInicial} retroativoInicial={retroativoInicial} />
    </div>
  );
}
