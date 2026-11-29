import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { clearStoredLogin } from "@/components/LoginScreen";
import { useIsAdmin } from "@/hooks/useJogador";
import { EVENTO_ABRIR_BOAS_VINDAS, gruposMeuImperio } from "@/lib/beta/casca-telas";

/** Mesmo corpo do Sair do ☰ (__root.tsx). */
export function sair(): void {
  clearStoredLogin();
  localStorage.removeItem("tg_user_cache");
  window.location.reload();
}

const CLASSE_ITEM =
  "flex min-h-10 w-full items-center gap-2 px-4 py-2 text-left text-sm font-bold text-foreground hover:bg-white/5 active:bg-white/10 transition-colors";

/** Atalhos do Meu Império (Beta): tudo que saiu do ☰ e do BottomNav antigo. */
export function MeuImperioAtalhos() {
  const admin = useIsAdmin();
  const grupos = gruposMeuImperio(admin);
  return (
    <nav aria-label="Atalhos do Meu Império" className="mb-8 flex flex-col gap-5">
      {grupos.map((g) => (
        <section key={g.titulo}>
          <h2 className="mb-2 px-1 text-xs font-black uppercase tracking-[0.2em]">{g.titulo}</h2>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/5">
            {g.itens.map((i) =>
              "acao" in i ? (
                i.acao === "sair" ? (
                  <button key={i.rotulo} type="button" onClick={sair} className={`${CLASSE_ITEM} hover:text-red-400`}>
                    <span className="min-w-0 flex-1 truncate">{i.rotulo}</span>
                  </button>
                ) : (
                  <button
                    key={i.rotulo}
                    type="button"
                    onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_BOAS_VINDAS))}
                    className={CLASSE_ITEM}
                  >
                    <span className="min-w-0 flex-1 truncate">{i.rotulo}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                )
              ) : (
                <Link
                  key={i.rotulo}
                  to={i.to}
                  {...(i.search ? { search: i.search } : {})}
                  className={CLASSE_ITEM}
                >
                  <span className="min-w-0 flex-1 truncate">{i.rotulo}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              ),
            )}
          </div>
        </section>
      ))}
    </nav>
  );
}
