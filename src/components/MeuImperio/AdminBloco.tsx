import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserCog, Users, Activity, Bug, Loader2, ListChecks } from "lucide-react";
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

/** Campo "usuário do jogador" + Entrar + erro (o miolo do bloco de hoje). */
export function CamposEntrarComo({ imp }: { imp: Impersonacao }) {
  const {
    impersonarUsuario,
    setImpersonarUsuario,
    impersonarCarregando,
    impersonarErro,
    handleEntrarComoUsuario,
  } = imp;
  return (
    <>
      <div className="flex items-center gap-2">
        <input
          value={impersonarUsuario}
          onChange={(e) => setImpersonarUsuario(e.target.value)}
          placeholder="usuário do jogador"
          className="min-w-0 flex-1 px-3 py-2.5 rounded-xl bg-veu-30 border border-linha text-xs text-texto-principal placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
        />
        <button
          onClick={handleEntrarComoUsuario}
          disabled={impersonarCarregando || !impersonarUsuario.trim()}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-black text-xs uppercase tracking-widest disabled:opacity-50"
        >
          {impersonarCarregando ? <Loader2 className="size-3.5 animate-spin" /> : "Entrar"}
        </button>
      </div>
      {impersonarErro && <p className="text-[11px] text-texto-vermelho-400">{impersonarErro}</p>}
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
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-fundo-ambar-500-10 border border-linha-ambar-500-30 text-texto-ambar-400 hover:bg-fundo-ambar-500-15 transition-all"
        >
          <UserCog className="size-5" />
          <span className="flex-1 text-left font-black uppercase text-xs tracking-widest">
            Vendo como "{login?.usuario}" — Voltar a ser admin
          </span>
        </button>
      )}
      {isAdminUser && !impersonando && (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 space-y-2.5">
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
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-linha-2 hover:border-primary/40 transition"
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
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-linha-2 hover:border-primary/40 transition"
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
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-linha-2 hover:border-primary/40 transition"
        >
          <Bug className="size-5 text-primary shrink-0" />
          <span className="flex-1 min-w-0 text-left font-black uppercase text-xs tracking-widest truncate">
            Beta test (reportes e chave)
          </span>
        </Link>
      )}
      {isAdminUser && !impersonando && (
        <Link
          to="/registro-album-pendente"
          className="w-full flex items-center gap-3 min-w-0 px-4 py-3.5 rounded-2xl bg-white/[0.02] border border-linha-2 hover:border-primary/40 transition"
        >
          <ListChecks className="size-5 text-primary shrink-0" />
          <span className="flex-1 min-w-0 text-left font-black uppercase text-xs tracking-widest truncate">
            Registro de álbuns pendente
          </span>
        </Link>
      )}
    </>
  );
}
