import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserCog, Users, Activity, Bug, Loader2 } from "lucide-react";
import { CLASSE_TOQUE } from "@/lib/movimento";
import {
  getStoredSessionToken,
  startImpersonating,
  isImpersonating,
  stopImpersonating,
  type LoginResult,
} from "@/components/LoginScreen";

/**
 * "Entrar como usuário" (admin) — ver LoginScreen.tsx (startImpersonating/
 * stopImpersonating). Estado e ações compartilhados pelas duas versões.
 */
export function useImpersonacao() {
  const [impersonando, setImpersonando] = useState(() => isImpersonating());
  const [impersonarUsuario, setImpersonarUsuario] = useState("");
  const [impersonarCarregando, setImpersonarCarregando] = useState(false);
  const [impersonarErro, setImpersonarErro] = useState<string | null>(null);

  async function handleEntrarComoUsuario() {
    const alvo = impersonarUsuario.trim();
    if (!alvo) return;
    setImpersonarCarregando(true);
    setImpersonarErro(null);
    try {
      const res = await fetch("/api/auth/admin-impersonar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getStoredSessionToken() || ""}`,
        },
        body: JSON.stringify({ usuario: alvo }),
      });
      const json = await res.json().catch(() => null);
      if (!json?.success) throw new Error(json?.error || "Não achei esse usuário.");
      startImpersonating(json.data as LoginResult, json.token as string);
      window.location.reload();
    } catch (err: any) {
      setImpersonarErro(err?.message || "Falha ao entrar como esse usuário.");
      setImpersonarCarregando(false);
    }
  }

  function handleVoltarAdmin() {
    if (stopImpersonating()) {
      window.location.reload();
    } else {
      setImpersonando(false);
    }
  }
  return {
    impersonando,
    impersonarUsuario,
    setImpersonarUsuario,
    impersonarCarregando,
    impersonarErro,
    handleEntrarComoUsuario,
    handleVoltarAdmin,
  };
}

export type Impersonacao = ReturnType<typeof useImpersonacao>;

/**
 * Campo "usuário do jogador" + Entrar + erro (o miolo do bloco de hoje).
 * `variante="beta"` (Meu Império): rótulo visível, anel de foco, Enter envia,
 * botão do protótipo (.btn.pri) em caixa normal e o erro ligado ao campo.
 */
export function CamposEntrarComo({ imp, variante = "anterior" }: { imp: Impersonacao; variante?: "anterior" | "beta" }) {
  const {
    impersonarUsuario,
    setImpersonarUsuario,
    impersonarCarregando,
    impersonarErro,
    handleEntrarComoUsuario,
  } = imp;
  if (variante === "beta") {
    return (
      <form
        className="min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          void handleEntrarComoUsuario();
        }}
      >
        <label htmlFor="imperio-entrar-como" className="mb-1.5 block text-[13px] font-bold">
          Usuário do jogador
        </label>
        <div className="flex min-w-0 items-center gap-2">
          <input
            id="imperio-entrar-como"
            value={impersonarUsuario}
            onChange={(e) => setImpersonarUsuario(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={impersonarErro ? true : undefined}
            aria-describedby={impersonarErro ? "imperio-entrar-como-erro" : undefined}
            className="min-h-11 min-w-0 flex-1 rounded-xl bg-superficie-2 px-3 text-[15px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
          />
          <button
            type="submit"
            disabled={impersonarCarregando || !impersonarUsuario.trim()}
            className={`relative flex min-h-11 shrink-0 items-center gap-1.5 px-4 text-[13.5px] font-bold text-[#0b0620] before:absolute before:inset-x-0 before:inset-y-0.5 before:rounded-full before:bg-destaque before:content-[''] disabled:opacity-50 [&>*]:relative ${CLASSE_TOQUE}`}
          >
            {impersonarCarregando && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
            <span className="truncate">{impersonarCarregando ? "Entrando…" : "Entrar"}</span>
          </button>
        </div>
        {impersonarErro && (
          <p id="imperio-entrar-como-erro" role="alert" className="mt-1.5 text-[12.5px] text-queda">
            {impersonarErro}
          </p>
        )}
      </form>
    );
  }
  return (
    <>
      <div className="flex items-center gap-2">
        <input
          value={impersonarUsuario}
          onChange={(e) => setImpersonarUsuario(e.target.value)}
          placeholder="usuário do jogador"
          className="min-w-0 flex-1 px-3 py-2.5 rounded-xl bg-black/30 border border-white/10 text-xs text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
        />
        <button
          onClick={handleEntrarComoUsuario}
          disabled={impersonarCarregando || !impersonarUsuario.trim()}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-black text-xs uppercase tracking-widest disabled:opacity-50"
        >
          {impersonarCarregando ? <Loader2 className="size-3.5 animate-spin" /> : "Entrar"}
        </button>
      </div>
      {impersonarErro && <p className="text-[11px] text-red-400">{impersonarErro}</p>}
    </>
  );
}

/**
 * Bloco de admin do /perfil de hoje (versão anterior): "Vendo como" /
 * Entrar como usuário, Gestão de usuários, Uso do app e Beta test.
 * Quem vê: `isAdminUser` (critério único isAdminLogin, LoginScreen.tsx).
 */
export function AdminBloco({
  imp,
  isAdminUser,
  login,
}: {
  imp: Impersonacao;
  isAdminUser: boolean;
  login: LoginResult | null;
}) {
  const { impersonando, handleVoltarAdmin } = imp;
  return (
    <>
      {impersonando && (
        <button
          onClick={handleVoltarAdmin}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/15 transition-all"
        >
          <UserCog className="size-5" />
          <span className="flex-1 text-left font-black uppercase text-xs tracking-widest">
            Vendo como "{login?.usuario}" — Voltar a ser admin
          </span>
        </button>
      )}
      {isAdminUser && !impersonando && (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <UserCog className="size-4 text-primary shrink-0" />
            <span className="font-black uppercase text-xs tracking-widest truncate">
              Entrar como usuário (admin)
            </span>
          </div>
          <CamposEntrarComo imp={imp} />
        </div>
      )}
      {isAdminUser && !impersonando && (
        <Link
          to="/gestao-usuarios"
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-primary/40 transition"
        >
          <Users className="size-5 text-primary shrink-0" />
          <span className="flex-1 min-w-0 text-left font-black uppercase text-xs tracking-widest truncate">
            Gestão de usuários (admin)
          </span>
        </Link>
      )}
      {isAdminUser && !impersonando && (
        <Link
          to="/uso-do-app"
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-primary/40 transition"
        >
          <Activity className="size-5 text-primary shrink-0" />
          <span className="flex-1 min-w-0 text-left font-black uppercase text-xs tracking-widest truncate">
            Uso do app (admin)
          </span>
        </Link>
      )}
      {isAdminUser && !impersonando && (
        <Link
          to="/beta-admin"
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-primary/40 transition"
        >
          <Bug className="size-5 text-primary shrink-0" />
          <span className="flex-1 min-w-0 text-left font-black uppercase text-xs tracking-widest truncate">
            Beta test (reportes e chave)
          </span>
        </Link>
      )}
    </>
  );
}
