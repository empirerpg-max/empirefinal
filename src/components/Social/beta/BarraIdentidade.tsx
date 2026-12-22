// Barra de identidade do Social no Beta (fase 4b, Task 5; R4): a pílula "Interagindo como" e o "+" de publicar na MESMA
// linha, grudada (`sticky`) logo abaixo da casca. Substitui o botão flutuante, que na fusão cairia em cima do trilho de
// ações (a borda direita do cartão é o trilho). A pílula não é enfeite: ela diz quem age e pinta o anel do avatar com a
// cor do artista, e o "+" diz "Publicar como <nome>" — trocar quem age muda os dois.
//
// `top-0` gruda sob a casca porque o `#app-scroll` tem `padding-top: var(--casca-topo)` (conferido no roteiro: a barra
// rolada fica a ≤ 2 px da base da casca). Texto longo QUEBRA (zero reticência), então a barra cresce em vez de cortar.
import { ChevronDown, Plus } from "lucide-react";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { AvatarSocial } from "./AvatarSocial";

export function BarraIdentidade({
  ativo,
  carregando,
  corDoAnel,
  aoTrocar,
  aoPublicar,
}: {
  ativo: { nome: string; foto?: string } | null;
  carregando: boolean;
  /** Cor do anel do avatar (token de cor do artista, ver `anelDoArtista`). */
  corDoAnel?: string;
  aoTrocar: () => void;
  /** Sem ela (ou sem perfil ativo) o "+" não aparece. */
  aoPublicar?: () => void;
}) {
  return (
    <div data-barra-identidade="" className="sticky top-0 z-30 border-b border-linha bg-background/[0.82] backdrop-blur">
      <div className="flex min-h-14 min-w-0 items-center gap-2 px-4 py-1.5">
        <button
          type="button"
          data-interagindo-como=""
          onClick={aoTrocar}
          aria-label={ativo ? `Interagindo como ${ativo.nome}. Trocar` : "Escolher com qual perfil interagir"}
          className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-superficie-1 py-1 pl-1.5 pr-3 text-left ${CLASSE_TOQUE}`}
        >
          <span data-anel="" className="shrink-0 rounded-full" style={{ boxShadow: `0 0 0 2px ${corDoAnel ?? "var(--superficie-2)"}` }}>
            {ativo ? <AvatarSocial nome={ativo.nome} foto={ativo.foto} className="size-8" /> : <span className="block size-8 rounded-full bg-superficie-2" />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[12px] text-texto-secundario">Interagindo como</span>
            <span className="block break-words text-[15px] font-bold text-foreground">{ativo ? ativo.nome : carregando ? "…" : "Nenhum perfil"}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
        </button>
        {ativo && aoPublicar && (
          <button
            type="button"
            data-publicar=""
            onClick={aoPublicar}
            aria-label={`Publicar como ${ativo.nome}`}
            title={`Publicar como ${ativo.nome}`}
            className={`grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background ${CLASSE_TOQUE}`}
          >
            <Plus aria-hidden="true" className="size-6 stroke-[2.5]" />
          </button>
        )}
      </div>
    </div>
  );
}
