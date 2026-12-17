import { useState, type MouseEvent } from "react";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { useLembretesTV } from "../useLembretesTV";
import { origemDoToque } from "./FaixaPrograma";
import { FolhaLembrar } from "./FolhaLembrar";

/** Sino do protótipo (`const I.bell`), traço 2; `cheio` pinta o corpo (há lembrete). */
export function IconeSino({ className, cheio = false }: { className?: string; cheio?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={cheio ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}
    >
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    </svg>
  );
}

/**
 * Sininho "Lembrar" (protótipo `.bellBtn`: círculo de 36 px, contorno `linha`,
 * cinza; com lembrete, cor e contorno de texto e o sino preenchido). O toque é
 * de 44×44 (o círculo visual fica no centro). Abre a `FolhaLembrar`.
 * `variante="cartao"`: sobre o cartão escuro do alto da aba (fundo preto 35%, branco).
 * `quando`: a linha de apoio da folha ("Empire TV · hoje 20:00").
 */
export function SinoLembrar({
  programa,
  variante = "linha",
  className = "",
}: {
  programa: { id: string; titulo: string; quando: string };
  variante?: "linha" | "cartao";
  className?: string;
}) {
  const { porPrograma, gravar } = useLembretesTV();
  const [aberto, setAberto] = useState(false);
  const [origem, setOrigem] = useState<{ x: number; y: number } | null>(null);
  const atual = porPrograma.get(programa.id) ?? null;
  const ativo = atual != null;
  const cor =
    variante === "cartao"
      ? `bg-veu-35 text-texto-sobre-midia ${ativo ? "border-white" : "border-transparent"}`
      : ativo
        ? "border-foreground text-foreground"
        : "border-linha text-texto-secundario";
  return (
    <>
      <button
        type="button"
        data-sino-lembrar={programa.id}
        aria-pressed={ativo}
        aria-label={`Lembrar: ${programa.titulo}`}
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          haptic.light();
          setOrigem(origemDoToque(e));
          setAberto(true);
        }}
        className={`grid size-11 shrink-0 place-items-center ${CLASSE_TOQUE} ${className}`}
      >
        <span className={`grid size-9 place-items-center rounded-full border ${cor}`}>
          <IconeSino className="size-[17px]" cheio={ativo} />
        </span>
      </button>
      <FolhaLembrar
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        origem={origem}
        titulo={programa.titulo}
        quando={programa.quando}
        atual={atual}
        aoEscolher={(min) => void gravar(programa.id, min)}
      />
    </>
  );
}
