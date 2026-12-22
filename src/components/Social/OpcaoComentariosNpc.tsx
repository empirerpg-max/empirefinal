// Escolha de comentários/curtidas automáticos (NPC) no compositor do Social.
// A lógica de "o que pode" fica em src/lib/social/npc/engajamento.ts (opcaoNpcPermitida).
import { useId } from "react";
import { artistaValido, opcaoNpcPermitida, type ModoNpc } from "@/lib/social/npc/engajamento";

export const CHAVE_NPC_MODO = "social-npc-modo";

const OPCOES: { valor: ModoNpc; rotulo: string }[] = [
  { valor: "fa_hater", rotulo: "Fãs, haters e jogadores" },
  { valor: "fa", rotulo: "Fãs e jogadores" },
  { valor: "nenhum", rotulo: "Apenas jogadores" },
  { valor: "trancado", rotulo: "Trancado para comentários" },
];

export function npcModoSalvo(): ModoNpc {
  try {
    const v = typeof localStorage === "undefined" ? null : localStorage.getItem(CHAVE_NPC_MODO);
    return v === "fa" || v === "fa_hater" || v === "trancado" ? v : "nenhum";
  } catch {
    return "nenhum";
  }
}

export function salvarNpcModo(m: ModoNpc) {
  try {
    localStorage.setItem(CHAVE_NPC_MODO, m);
  } catch {
    /* sem armazenamento: só não lembra */
  }
}

const pedeNpc = (m: ModoNpc) => m === "fa" || m === "fa_hater";

interface Props {
  modo: ModoNpc;
  onModo: (m: ModoNpc) => void;
  perfilDeMidia: boolean;
  artistaMarcado: string;
  onArtistaMarcado: (a: string) => void;
  /** Artistas (perfis que não são de mídia, com perfil na rede escolhida) para marcar. */
  artistas: string[];
}

export function OpcaoComentariosNpc({
  modo,
  onModo,
  perfilDeMidia,
  artistaMarcado,
  onArtistaMarcado,
  artistas,
}: Props) {
  const id = useId();
  const permitido =
    opcaoNpcPermitida({ perfilDeMidia, artistaMarcado }) &&
    (!perfilDeMidia || artistaValido(artistaMarcado, artistas) !== null);
  return (
    <div className="space-y-2 min-w-0">
      <p className="text-[10px] font-black uppercase text-muted-foreground">
        Comentários automáticos
      </p>
      {perfilDeMidia && modo !== "trancado" && (
        <div className="min-w-0">
          <label
            htmlFor={`${id}-artista`}
            className="block text-[10px] font-bold text-muted-foreground mb-1"
          >
            Artista marcado
          </label>
          <input
            id={`${id}-artista`}
            list={`${id}-lista`}
            value={artistaMarcado}
            onChange={(e) => onArtistaMarcado(e.target.value)}
            placeholder="Escolha o artista do post"
            className="w-full min-w-0 bg-superficie-1 border border-linha rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:border-primary/50"
          />
          <datalist id={`${id}-lista`}>
            {artistas.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </div>
      )}
      <div
        className="flex flex-wrap gap-2 min-w-0"
        role="radiogroup"
        aria-label="Comentários automáticos"
      >
        {OPCOES.map((o) => {
          const desabilitada = pedeNpc(o.valor) && !permitido;
          // Fãs sem artista marcado não vale: o post sai como "Apenas jogadores".
          const ativa = o.valor === (pedeNpc(modo) && !permitido ? "nenhum" : modo);
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={ativa}
              disabled={desabilitada}
              onClick={() => onModo(o.valor)}
              className={
                "min-w-0 px-3 py-2 rounded-xl border text-xs font-bold text-left transition-colors disabled:opacity-40 " +
                (ativa
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-linha bg-superficie-1 text-muted-foreground")
              }
            >
              {o.rotulo}
            </button>
          );
        })}
      </div>
      {perfilDeMidia && modo !== "trancado" && !permitido && (
        <p className="text-[10px] text-muted-foreground">
          Escolha um artista da lista para ativar fãs e haters.
        </p>
      )}
    </div>
  );
}
