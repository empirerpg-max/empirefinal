import { useCallback, useEffect, useState } from "react";
import { HelpCircle, ListMusic, Target } from "lucide-react";
import { api } from "@/lib/api";
import { useTelegramUser } from "@/lib/telegram";
import { getStoredLogin } from "@/components/LoginScreen";
import { CronometroSemana } from "@/components/Inicio/CronometroSemana";
import { LinhaImperio } from "@/components/MeuImperio/Grupo";
import { LoadErrorState } from "@/components/LoadErrorState";
import { formatarPontos, resumoPontos, type ResumoPontos } from "@/lib/ponto/resumo";

type Dados = { nomeOff?: string; artistas: string[]; resumo: ResumoPontos | null };

const CONTEUDO = "px-4 pt-3.5 pb-24 w-full max-w-[640px] mx-auto min-w-0";

/** Estado de tela inteira (Identifique-se / Jogador não encontrado), com o visual do Beta. */
function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className={`${CONTEUDO} pt-12 text-center`}>
      <span className="mx-auto mb-4 grid size-12 place-items-center rounded-[10px] bg-superficie-1 text-texto-secundario">
        <Target className="size-6" aria-hidden="true" />
      </span>
      <h1 className="text-lg font-bold tracking-[-0.02em]">{titulo}</h1>
      <p className="mt-1.5 text-[13px] text-texto-secundario">{texto}</p>
    </div>
  );
}

/** Esqueleto no formato da tela: cartão da semana, faixa da semana e o grupo de 3 linhas. */
function Esqueleto() {
  return (
    <div aria-hidden="true" data-ponto-carregando="" className={CONTEUDO}>
      <div className="h-[68px] rounded-[22px] bg-superficie-1 animate-pulse" />
      <div className="mt-2.5 h-9 rounded-xl bg-superficie-1 animate-pulse" />
      <div className="mt-4 h-4 w-40 rounded-md bg-superficie-1 animate-pulse" />
      <div className="mt-2 h-[162px] rounded-[18px] bg-superficie-1 animate-pulse" />
    </div>
  );
}

/**
 * Início do Ponto no Beta (protótipo `ponto()`): cartão "Semana da
 * divulgação" com saldo e % distribuído, a faixa da semana, "O que você quer
 * fazer?" e as 3 linhas para as telas de hoje. Mesma leitura da versão
 * anterior (`api.listarPontos`, uma vez ao abrir), nenhuma nova.
 */
export function PontoInicioBeta() {
  const { user, ready } = useTelegramUser();
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(() => {
    if (!user?.id) {
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErro(false);
    api
      .listarPontos(String(user.id))
      .then((r) => setDados({ nomeOff: getStoredLogin()?.nome || user.name, artistas: r.artistas, resumo: resumoPontos(r.grupos) }))
      .catch(() => setErro(true))
      .finally(() => setCarregando(false));
  }, [user]);

  useEffect(() => {
    if (ready) carregar();
  }, [ready, carregar]);

  if (!ready || carregando) return <Esqueleto />;
  if (!user?.id) return <Aviso titulo="Identifique-se" texto="Entre na sua conta para acessar o Ponto." />;
  if (erro)
    return (
      <div className={CONTEUDO}>
        <LoadErrorState compacto onRetry={carregar} />
      </div>
    );
  if (!dados?.nomeOff) return <Aviso titulo="Jogador não encontrado" texto="Sua conta não está cadastrada na aba Jogadores." />;

  const { resumo, artistas } = dados;
  return (
    <div className={CONTEUDO}>
      <section aria-label="Semana da divulgação" className="min-w-0 overflow-hidden rounded-[22px] bg-superficie-1 p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-[#0ea5e9] text-texto-principal">
            <Target className="size-[17px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[15px] font-bold">Semana da divulgação</b>
            <span data-ponto-resumo="" className="block truncate text-[12.5px] text-texto-secundario">
              {resumo ? (
                <>
                  Saldo: <b className="font-bold tabular-nums text-foreground">{formatarPontos(resumo.saldo)}</b> pontos ·
                  distribuídos <span className="tabular-nums">{resumo.percentual}%</span>
                </>
              ) : (
                "Saldo: —"
              )}
            </span>
          </div>
        </div>
        {artistas.length > 0 && (
          <ul aria-label="Seus artistas" className="mt-3 flex min-w-0 flex-wrap gap-1.5">
            {artistas.map((nome) => (
              <li
                key={nome}
                className="flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-superficie-2 py-1 pl-1 pr-2.5 text-[12px] font-semibold text-texto-secundario"
              >
                <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center rounded-full bg-superficie-1 text-[9px] font-bold">
                  {nome.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 truncate">{nome}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="h-2.5" />
      <CronometroSemana className="!mx-0" />

      <p className="mt-1.5 mb-2 text-[13px] text-texto-secundario">O que você quer fazer?</p>
      <div className="min-w-0 overflow-hidden rounded-[18px] bg-superficie-1 divide-y divide-linha">
        <LinhaImperio to="/ponto/distribuir" icone={Target} cor="bg-[#0ea5e9]" rotulo="Distribuir pontos" apoio="Aleatório ou manual" />
        <LinhaImperio to="/ponto/playlists" icone={ListMusic} cor="bg-[#7c3aed]" rotulo="Aplicar playlists" apoio="Conforme saldo ou manual" />
        <LinhaImperio
          to="/ponto/valores"
          icone={HelpCircle}
          cor="bg-[#64748b]"
          rotulo="O que vale ponto"
          apoio="Tabela de referência: Geral, Extra, Featuring"
        />
      </div>
    </div>
  );
}
