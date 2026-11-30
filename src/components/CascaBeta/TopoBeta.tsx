import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import logoIcon from "@/assets/logo-icon.png";
import { haptic } from "@/lib/telegram";
import { driveImg, driveRawImg } from "@/lib/api";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { BuscaRapida } from "@/components/BuscaRapida";
import { NotificationBell } from "@/components/NotificationBell";
import { IconeMais, IconePessoa } from "./IconesPrototipo";
import { getStoredLogin, isImpersonating, stopImpersonating } from "@/components/LoginScreen";
import {
  ALTURA_TOPO_BETA,
  ALTURA_VENDO_COMO,
  alturaTopoBeta,
  itensTopoBeta,
  mostrarVendoComo,
} from "@/lib/beta/casca-telas";

export { ALTURA_TOPO_BETA, ALTURA_VENDO_COMO, alturaTopoBeta };

/** Iniciais para a foto do protótipo ("RV"): 1ª letra do 1º e do último nome, ou as 2 primeiras. */
function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function FotoPerfil() {
  const login = getStoredLogin();
  const foto = login?.fotoPerfil || "";
  // "sized" → "raw" (proxy autenticado) → "falhou", como no BottomNav.
  const [estagio, setEstagio] = useState<"sized" | "raw" | "falhou">("sized");
  useEffect(() => {
    setEstagio("sized");
  }, [foto]);
  const letras = iniciais(login?.usuario || "");
  // Desenho de 32 px do protótipo (fundo --p-surface2, borda --p-line) dentro de alvo de 40.
  return (
    <Link
      to="/perfil"
      aria-label="Meu Império"
      onClick={() => haptic.selection()}
      className="relative -ml-[2px] grid size-10 shrink-0 place-items-center rounded-full px-1"
    >
      <span className="grid size-8 place-items-center overflow-hidden rounded-full border border-[var(--p-line)] bg-[var(--p-surface2)] text-xs font-extrabold text-[var(--p-fg)]">
        {foto && estagio !== "falhou" ? (
          <img
            src={estagio === "raw" ? driveRawImg(foto) : driveImg(foto, 60)}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setEstagio((s) => (s === "sized" ? "raw" : "falhou"))}
            className="size-full object-cover"
          />
        ) : letras ? (
          letras
        ) : (
          <IconePessoa className="size-4 shrink-0" />
        )}
      </span>
    </Link>
  );
}

/**
 * Topo da casca nova do Beta no visual do protótipo aprovado: logo, selo BETA,
 * lupa, Criar, sino e foto. 58 px (8 de folga em cima), padding `8 8 0 10`,
 * gap 6 (telas < 380 px; acima, `8 12 0 14` e gap 10; no computador `24/20`),
 * fundo `--p-bar` com blur. Desenhos do protótipo dentro de alvos de 40 px.
 */
export function TopoBeta({
  aoCriar,
  mostrarCriar,
  mostrarLogo = true,
  esquerda = 0,
}: {
  aoCriar: () => void;
  mostrarCriar: boolean;
  /** Logo e nome (no computador ficam só na barra lateral). */
  mostrarLogo?: boolean;
  /** Px livres à esquerda (trilho/barra lateral no tablet e no computador). */
  esquerda?: number;
}) {
  const vendoComo = mostrarVendoComo(isImpersonating());
  const itens = itensTopoBeta({ mostrarCriar });
  const tem = (id: string) => itens.some((i) => i.id === id);
  // Computador (sem logo no topo): busca vira o campo do protótipo, logo depois do selo.
  const computador = !mostrarLogo;
  // z-[60]: acima da fileira do Início (z-[59]), porque o painel do sino mora
  // dentro do topo e começa logo abaixo dele, por cima da fileira. Telas cheias
  // em z-[60] (zoom de foto da TV, confirmação do Fórum) vêm depois no DOM e
  // ficam por cima do topo.
  return (
    <header
      className="@container fixed top-0 inset-x-0 z-[60] border-b border-[var(--p-line)] bg-[var(--p-bar)] pt-[env(safe-area-inset-top)]"
      style={{ backdropFilter: "blur(20px) saturate(1.7)", left: esquerda }}
    >
      <div
        className={`@container flex items-center ${
          computador
            ? "gap-2.5 pl-6 pr-5"
            : "gap-1.5 pl-2.5 pr-2 @min-[380px]:gap-2.5 @min-[380px]:pl-3.5 @min-[380px]:pr-3"
        }`}
        // 58 px com a borda de baixo (como no protótipo): 8 de folga + 49.
        style={{ height: ALTURA_TOPO_BETA - 1, paddingTop: 8 }}
      >
        {mostrarLogo && (
          <Link
            to="/"
            onClick={() => haptic.selection()}
            aria-label="Início"
            className="relative flex min-h-10 shrink-0 items-center gap-[7px]"
          >
            <img src={logoIcon} alt="Empire" className="h-8 w-[22px] shrink-0 object-contain" />
            <span
              className="whitespace-nowrap uppercase @max-[369px]:hidden"
              style={{ fontWeight: 900, fontStyle: "italic", letterSpacing: "-0.03em", fontSize: 15 }}
            >
              Empire <span className="text-[var(--p-accent)]">Hub</span>
            </span>
          </Link>
        )}
        <SeloBeta aparencia="prototipo" />
        {computador && tem("busca") ? <BuscaRapida aparencia="prototipo-barra" /> : null}
        <div className="flex-1 min-w-0" />
        {/* Alvos de 40 px com o desenho de 36 do protótipo: entre os ícones o
            gap visual de 6 (10) vira 2 (6); a foto (32 px) encosta com -2. */}
        <div className={`-mr-1 flex shrink-0 items-center ${computador ? "gap-1.5" : "gap-0.5 @min-[380px]:gap-1.5"}`}>
          {!computador && tem("busca") && <BuscaRapida aparencia="prototipo" />}
          {tem("criar") && (
            <button
              type="button"
              aria-label="Criar"
              onClick={() => {
                haptic.light();
                aoCriar();
              }}
              className="group relative grid size-10 shrink-0 place-items-center rounded-full text-[var(--p-fg)]"
            >
              <span className="grid size-9 place-items-center rounded-full border border-[var(--p-line)] transition-colors group-hover:bg-[var(--p-surface)]">
                <IconeMais className="size-[18px] shrink-0" />
              </span>
            </button>
          )}
          {tem("sino") && <NotificationBell aparencia="prototipo" />}
          {tem("perfil") && <FotoPerfil />}
        </div>
      </div>
      {vendoComo && (
        <div
          className="flex items-center justify-between gap-2 px-3 sm:px-6 bg-amber-400/15 border-t border-amber-400/30 text-xs"
          style={{ height: ALTURA_VENDO_COMO }}
        >
          <span className="min-w-0 truncate font-semibold text-amber-300">
            Vendo como @{getStoredLogin()?.usuario}
          </span>
          <button
            type="button"
            onClick={() => {
              if (stopImpersonating()) window.location.reload();
            }}
            className="shrink-0 min-h-10 -my-2 px-2 font-bold text-amber-300 underline underline-offset-2"
          >
            Voltar a ser admin
          </button>
        </div>
      )}
    </header>
  );
}
