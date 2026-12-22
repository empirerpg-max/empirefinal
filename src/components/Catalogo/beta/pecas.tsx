// Peças pequenas das telas do Catálogo do Beta (fase 2+3): campo de busca, fileira de opções (ScrollRow),
// quadro da tela e estados. Tudo com tokens do Beta; texto em botão nunca escapa (CLAUDE.md).
import type { ReactNode } from "react";
import { Disc3, Search, X } from "lucide-react";
import { ScrollRow } from "@/components/ScrollRow";
import { SmartImg } from "@/components/SmartImg";
import { IndicadorPilula, RotuloPilula, classePilula } from "@/components/Casca/FileiraSecao";
import { CapaReserva } from "@/components/Inicio/Prateleira";

/** Tela do Catálogo: compensa o respiro da rota-mãe (`/empire-play`), que a tela nova não usa (as prateleiras vão de ponta a ponta). */
export function Quadro({ tela, children }: { tela: string; children: ReactNode }) {
  return (
    <main data-tela={tela} className="-mx-3 -my-4 min-w-0 pb-6 sm:-mx-4 sm:-my-6">
      {children}
    </main>
  );
}

export function TituloTela({ children }: { children: ReactNode }) {
  return (
    <h1 className="mx-4 mb-3 mt-1.5 min-w-0 break-words font-['Fjalla_One'] text-[30px] font-black uppercase italic leading-[1.05] tracking-[-0.02em]">
      {children}
    </h1>
  );
}

export type OpcaoFileira = { id: string; rotulo: string; inv?: string; desabilitado?: boolean };

/** Fileira de pílulas (ScrollRow): o texto inteiro, a fileira é que rola. `inv` põe `data-inv` na pílula. */
export function FileiraOpcoes({
  rotulo,
  grupo,
  itens,
  selecionado,
  onEscolher,
  className = "",
}: {
  rotulo: string;
  grupo: string;
  itens: OpcaoFileira[];
  selecionado?: string;
  onEscolher: (id: string) => void;
  className?: string;
}) {
  return (
    <ScrollRow rotulo={rotulo} selecionado={selecionado} className={className}>
      {itens.map((it, i) => (
        <div key={it.id} data-scroll-item={it.id} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}>
          <button
            type="button"
            aria-pressed={it.id === selecionado}
            disabled={it.desabilitado}
            onClick={() => onEscolher(it.id)}
            data-inv={it.inv}
            className={`${classePilula(it.id === selecionado)} ${it.desabilitado ? "opacity-50" : ""}`}
          >
            <IndicadorPilula ativa={it.id === selecionado} grupo={grupo} />
            <RotuloPilula>{it.rotulo}</RotuloPilula>
          </button>
        </div>
      ))}
    </ScrollRow>
  );
}

/** Campo de busca do protótipo (`.search`): pílula de 44 px com a lupa e o X para limpar. */
export function CampoBusca({
  valor,
  onMudar,
  placeholder,
  rotulo,
  inv,
}: {
  valor: string;
  onMudar: (v: string) => void;
  placeholder: string;
  rotulo: string;
  inv?: string;
}) {
  return (
    <label className="mx-4 mb-3 flex h-11 min-w-0 items-center gap-2 rounded-full bg-superficie-1 px-3.5 text-texto-secundario focus-within:ring-2 focus-within:ring-destaque/60">
      <Search aria-hidden="true" className="size-[17px] shrink-0" />
      <input
        type="text"
        data-inv={inv}
        aria-label={rotulo}
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-texto-secundario"
      />
      {valor && (
        <button
          type="button"
          aria-label="Limpar a busca"
          onClick={() => onMudar("")}
          className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-foreground"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </label>
  );
}

/** Capa quadrada com SmartImg; sem imagem (ou se falhar), a capa de reserva em degradê com o título. */
export function CapaQuadrada({ capa, titulo, className = "size-12 rounded-lg", tamanho = 200 }: { capa: string | null | undefined; titulo: string; className?: string; tamanho?: number }) {
  return (
    <span className={`block shrink-0 overflow-hidden bg-superficie-2 ${className}`}>
      <SmartImg
        src={capa || null}
        size={tamanho}
        alt=""
        className="size-full object-cover"
        fallback={capa ? <span className="grid size-full place-items-center text-texto-secundario"><Disc3 aria-hidden="true" className="size-1/3" /></span> : <CapaReserva chave={titulo} />}
      />
    </span>
  );
}

export function EsqueletoLinhas({ n = 6, alto = "h-16" }: { n?: number; alto?: string }) {
  return (
    <div aria-hidden="true" data-estado="carregando" className="mx-4 space-y-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`${alto} animate-pulse rounded-2xl bg-superficie-1`} />
      ))}
    </div>
  );
}

export function EsqueletoGrade({ n = 6, colunas = "grid-cols-2" }: { n?: number; colunas?: string }) {
  return (
    <div aria-hidden="true" data-estado="carregando" className={`mx-4 grid gap-4 ${colunas}`}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="aspect-square animate-pulse rounded-[18px] bg-superficie-1" />
      ))}
    </div>
  );
}

/** Frase de estado (vazio, sem resultado): centralizada, em itálico, como hoje. */
export function Aviso({ children, inv }: { children: ReactNode; inv?: string }) {
  return (
    <p data-inv={inv} className="mx-4 break-words py-10 text-center text-[13px] italic text-texto-secundario">
      {children}
    </p>
  );
}
