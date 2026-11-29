import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Archive, MessagesSquare, PenLine, Sparkles, Tv, UserRound, type LucideIcon } from "lucide-react";
import { isImpersonating } from "@/components/LoginScreen";
import { useBeta, lerPendente } from "@/hooks/useBeta";
import { useJogador } from "@/hooks/useJogador";
import { ITENS_BOAS_VINDAS, deveMostrarBoasVindas } from "@/lib/beta/inicio";
import { EVENTO_ABRIR_BOAS_VINDAS } from "@/lib/beta/casca-telas";
import { Folha } from "./Folha";

const ICONES: Record<string, LucideIcon> = {
  tv: Tv,
  archive: Archive,
  pen: PenLine,
  user: UserRound,
  forum: MessagesSquare,
};

// Fechada nesta sessão: não abre de novo sozinha até fechar o app (mesmo se o POST falhar).
// Por jogador: outra conta na mesma aba ainda vê as próprias boas-vindas.
const chaveSessao = (jogadorId: string) => `beta-boas-vindas-fechada:${jogadorId}`;
const fechadasNestaSessao = new Set<string>();

function jaFechadaNestaSessao(jogadorId: string | null): boolean {
  if (!jogadorId) return false;
  if (fechadasNestaSessao.has(jogadorId)) return true;
  try {
    return sessionStorage.getItem(chaveSessao(jogadorId)) === "1";
  } catch {
    return false;
  }
}

function lembrarFechada(jogadorId: string | null): void {
  if (!jogadorId) return;
  fechadasNestaSessao.add(jogadorId);
  try {
    sessionStorage.setItem(chaveSessao(jogadorId), "1");
  } catch {
    // sem armazenamento: vale a marca do módulo
  }
}

type Modo = "primeira" | "reaberta";

/**
 * Boas-vindas ao Beta test: abre sozinha na 1ª vez no Beta (fora do "Vendo
 * como"); fechar de qualquer jeito marca como vista. "Onde ficou cada coisa"
 * (Meu Império) reabre só a lista, sem os botões e sem falar com o servidor.
 */
export function FolhaBoasVindas() {
  const { estado, carregado, trocarVersao, marcarBoasVindas } = useBeta();
  const navigate = useNavigate();
  const { jogador } = useJogador();
  const [modo, setModo] = useState<Modo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const concluida = useRef(false);

  const mostrar =
    carregado &&
    deveMostrarBoasVindas({
      versao: estado.versao,
      boasVindasVistas: estado.boasVindasVistas,
      impersonando: isImpersonating(),
      jaFechadaNestaSessao: jaFechadaNestaSessao(jogador?.id ?? null),
      pendente: jogador ? lerPendente(jogador.id) : false,
    });

  useEffect(() => {
    if (!mostrar) return;
    concluida.current = false;
    setErro("");
    setEnviando(false);
    setModo((m) => m ?? "primeira");
  }, [mostrar]);

  useEffect(() => {
    const abrir = () => setModo((m) => m ?? "reaberta");
    window.addEventListener(EVENTO_ABRIR_BOAS_VINDAS, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_BOAS_VINDAS, abrir);
  }, []);

  /** Só na 1ª abertura: marca uma vez (aparelho + servidor). */
  const concluir = () => {
    if (modo !== "primeira" || concluida.current) return;
    concluida.current = true;
    lembrarFechada(jogador?.id ?? null);
    void marcarBoasVindas();
  };

  const primeira = modo === "primeira";

  return (
    <Folha
      aberto={modo !== null}
      titulo={primeira ? "Bem-vindo ao Beta test" : "Onde ficou cada coisa"}
      aoFechar={() => {
        concluir();
        setModo(null);
      }}
    >
      {(fechar) => (
        <div className="space-y-3">
          {primeira && (
            <p className="px-1 text-sm text-muted-foreground">
              Esta é a versão nova do Empire Hub. Nada saiu do app: seus artistas, lançamentos e comentários estão aqui.
              Veja onde ficou cada coisa:
            </p>
          )}

          <ul className="rounded-2xl bg-muted/40 border border-border overflow-hidden divide-y divide-border">
            {ITENS_BOAS_VINDAS.map((i) => {
              const Icone = ICONES[i.icone] ?? Sparkles;
              return (
                <li key={i.titulo} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                  <span className="shrink-0 size-9 grid place-items-center rounded-xl bg-primary text-primary-foreground" aria-hidden="true">
                    <Icone className="size-[18px] shrink-0" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm font-bold">{i.titulo}</b>
                    <small className="block text-xs text-muted-foreground">{i.onde}</small>
                  </span>
                </li>
              );
            })}
          </ul>

          {primeira && (
            <>
              <p className="px-1 text-sm text-muted-foreground">
                Se algo der errado, toque em <b className="text-foreground">BETA</b> no topo para reportar ou voltar para a
                versão anterior.
              </p>

              {erro && <p role="alert" className="px-1 text-sm text-destructive">{erro}</p>}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={enviando}
                  onClick={() => fechar(() => navigate({ to: "/tutorial" }))}
                  className="min-w-0 min-h-11 px-3 rounded-2xl bg-muted text-foreground text-sm font-bold disabled:opacity-40 active:scale-[0.98] transition-transform"
                >
                  <span className="block truncate">Ver o tutorial</span>
                </button>
                <button
                  type="button"
                  disabled={enviando}
                  onClick={() => fechar()}
                  className="min-w-0 min-h-11 px-3 rounded-2xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-40 active:scale-[0.98] transition-transform"
                >
                  <span className="block truncate">Começar no Beta</span>
                </button>
              </div>

              {estado.podeVoltar && (
                <button
                  type="button"
                  disabled={enviando}
                  onClick={async () => {
                    setEnviando(true);
                    setErro("");
                    concluir();
                    const ok = await trocarVersao("anterior");
                    setEnviando(false);
                    if (ok) {
                      toast.success("Pronto! Você está na versão anterior.");
                      fechar();
                    } else setErro("Não deu para voltar agora. Tente de novo.");
                  }}
                  className="mx-auto flex min-w-0 max-w-full min-h-10 items-center px-3 text-sm font-bold text-muted-foreground underline disabled:opacity-40"
                >
                  <span className="truncate">Prefiro a versão anterior</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </Folha>
  );
}
