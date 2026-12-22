// Escolha de comentários/curtidas automáticos (NPC) no compositor do Social.
// A lógica de "o que pode" fica em src/lib/social/npc/engajamento.ts (opcaoNpcPermitida).
import { useId } from "react";
import { artistaValido, opcaoNpcPermitida, type ModoNpc } from "@/lib/social/npc/engajamento";

export const CHAVE_NPC_MODO = "social-npc-modo";

const OPCOES: { valor: ModoNpc; rotulo: string }[] = [
  { valor: "nenhum", rotulo: "Sem comentários automáticos" },
  { valor: "fa", rotulo: "Fãs" },
  { valor: "fa_hater", rotulo: "Fãs e haters" },
];

export function npcModoSalvo(): ModoNpc {
  try {
    const v = typeof localStorage === "undefined" ? null : localStorage.getItem(CHAVE_NPC_MODO);
    return v === "fa" || v === "fa_hater" ? v : "nenhum";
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

interface Props {
  modo: ModoNpc;
  onModo: (m: ModoNpc) => void;
  perfilDeMidia: boolean;
  artistaMarcado: string;
  onArtistaMarcado: (a: string) => void;
  /** Artistas (perfis que não são de mídia, com perfil na rede escolhida) para marcar. */
  artistas: string[];
}

export function OpcaoComentariosNpc({ modo, onModo, perfilDeMidia, artistaMarcado, onArtistaMarcado, artistas }: Props) {
  const id = useId();
  const permitido = opcaoNpcPermitida({ perfilDeMidia, artistaMarcado }) && (!perfilDeMidia || artistaValido(artistaMarcado, artistas) !== null);
  return (
    <div className="space-y-2 min-w-0">
      <p className="text-[10px] font-black uppercase text-muted-foreground">Comentários automáticos</p>
      {perfilDeMidia && (
        <div className="min-w-0">
          <label htmlFor={`${id}-artista`} className="block text-[10px] font-bold text-muted-foreground mb-1">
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
      <div className="flex flex-wrap gap-2 min-w-0" role="radiogroup" aria-label="Comentários automáticos">
        {OPCOES.map((o) => {
          const desabilitada = o.valor !== "nenhum" && !permitido;
          const ativa = modo === o.valor && !desabilitada;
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
      {perfilDeMidia && !permitido && (
        <p className="text-[10px] text-muted-foreground">Escolha um artista da lista para ativar fãs e haters.</p>
      )}
      <p className="text-[10px] text-texto-secundario">Por enquanto chegam só as curtidas; os comentários vêm depois.</p>
    </div>
  );
}
