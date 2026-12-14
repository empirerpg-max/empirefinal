import { useEffect } from "react";
import { BellOff, BellRing, Loader2 } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { IconeProto } from "@/components/Casca/IconeProto";
import { Switch } from "@/components/ui/switch";
import { usePreferenciasNotificacoes } from "@/hooks/usePreferenciasNotificacoes";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { PREF_LABELS, isIosForaDoApp, pushSuportado } from "@/lib/notificacoes";

const NOTA = "text-[12.5px] leading-snug text-texto-secundario";

/**
 * Folha "Configurar" da tela Notificações (o "Configurar" do protótipo): o que
 * a engrenagem do sino sempre teve — ativar/desativar o aviso no celular (push)
 * e escolher quais tipos receber —, com as mesmas leituras e ações do painel da
 * versão anterior (`usePreferenciasNotificacoes`). 1 voltar fecha só a folha.
 */
export function FolhaConfigurar({
  aberto,
  aoFechar,
  origem,
  myId,
}: {
  aberto: boolean;
  aoFechar: () => void;
  origem: { x: number; y: number } | null;
  myId: string;
}) {
  const c = usePreferenciasNotificacoes(myId);
  const { fetchConfig } = c;
  // Lê as preferências e o estado do aparelho a cada vez que abre.
  useEffect(() => {
    if (aberto) void fetchConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  const botao = (rotulo: string, icone: "ativar" | "desativar", aoTocar: () => void) => {
    const Icone = c.ativando ? Loader2 : icone === "ativar" ? BellRing : BellOff;
    const principal = icone === "ativar";
    return (
      <button
        type="button"
        onClick={aoTocar}
        disabled={c.ativando}
        data-push-botao={icone}
        className={`grid h-11 w-full min-w-0 place-items-center disabled:opacity-60 ${CLASSE_TOQUE}`}
      >
        <span
          className={`flex h-10 w-full min-w-0 items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-extrabold ${
            principal ? "bg-destaque text-sobre-destaque-2" : "bg-folha-2"
          }`}
        >
          <Icone className={`size-4 shrink-0 ${c.ativando ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
          <span className="truncate">{rotulo}</span>
        </span>
      </button>
    );
  };

  const statusPush = () => {
    if (c.carregandoConfig) {
      return (
        <div className="flex min-h-11 items-center gap-2 text-[12.5px] text-texto-secundario">
          <Loader2 className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span className="min-w-0 truncate">Verificando este aparelho…</span>
        </div>
      );
    }
    if (isIosForaDoApp()) {
      return (
        <p className={NOTA}>
          No iPhone/iPad, as notificações só funcionam com o app instalado: toque em <b>Compartilhar</b> →{" "}
          <b>Adicionar à Tela de Início</b>, abra o Empire Hub por lá e volte aqui para ativar.
        </p>
      );
    }
    if (!pushSuportado()) {
      return <p className={NOTA}>Este navegador não suporta notificações no aparelho. Tente pelo Chrome, Edge, Firefox ou Safari atualizado.</p>;
    }
    if (!c.pushDisponivel) {
      return <p className={NOTA}>As notificações no celular ainda estão sendo configuradas. Volte em breve!</p>;
    }
    if (c.permissao === "denied") {
      return (
        <p className={NOTA}>
          As notificações deste site estão bloqueadas no navegador. Libere nas configurações do site (ícone do cadeado ao lado do endereço) e volte
          aqui.
        </p>
      );
    }
    return c.inscrito
      ? botao("Desativar neste aparelho", "desativar", c.desativarPush)
      : botao("Ativar notificações no celular", "ativar", c.ativarPush);
  };

  return (
    <Folha
      aberto={aberto}
      titulo="Configurar notificações"
      aoFechar={aoFechar}
      movimento="beta"
      origem={origem}
      arrastavel
      alturaMax="max-h-[85dvh]"
    >
      {() => (
        <div data-folha-configurar="" className="min-w-0 space-y-4">
          <section aria-label="Notificações no celular" className="min-w-0 space-y-2">
            <div className="flex min-w-0 items-start gap-3">
              <span aria-hidden="true" className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-folha-2 text-foreground">
                <IconeProto nome="bell" className="size-[17px]" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-sm font-bold">Notificações no celular</b>
                <p className={`${NOTA} mt-0.5`}>
                  {c.inscrito
                    ? "Ativadas neste aparelho. Você recebe avisos mesmo com o app fechado."
                    : "Receba avisos no aparelho mesmo com o app fechado."}
                </p>
              </div>
            </div>
            {statusPush()}
          </section>

          <section aria-label="O que receber no celular" className="min-w-0">
            <h3 className="mb-2 text-[15px] font-bold">O que receber no celular</h3>
            <div className="min-w-0 divide-y divide-linha overflow-hidden rounded-[18px]">
              {PREF_LABELS.map((p) => (
                <label key={p.key} className="flex min-h-[56px] min-w-0 cursor-pointer items-center gap-3 px-3.5 py-3 hover:bg-folha-2">
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm font-bold leading-snug">{p.titulo}</b>
                    <span className={`block ${NOTA} mt-0.5`}>{p.descricao}</span>
                  </span>
                  <Switch
                    checked={c.prefs[p.key]}
                    onCheckedChange={(v) => void c.togglePref(p.key, v)}
                    aria-label={p.titulo}
                    className="data-[state=checked]:bg-destaque"
                  />
                </label>
              ))}
            </div>
            <p className={`${NOTA} mt-3`}>O sininho continua mostrando tudo; essas opções valem para os avisos no aparelho.</p>
          </section>
        </div>
      )}
    </Folha>
  );
}
