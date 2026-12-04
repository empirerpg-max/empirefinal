// Preferências e push das notificações (a engrenagem do sino): o estado e as
// ações que o painel da versão anterior sempre teve, num hook só para o painel
// antigo e a folha "Configurar" da tela Notificações do Beta usarem o mesmo código.
import { useState } from "react";
import { toast } from "sonner";
import { haptic } from "@/lib/telegram";
import {
  DEFAULT_PREFS,
  buscarPreferencias,
  enviarDesinscricaoPush,
  enviarInscricaoPush,
  getPushSubscriptionAtual,
  pushSuportado,
  salvarPreferencia,
  urlBase64ToUint8Array,
  type EventoPref,
  type Prefs,
} from "@/lib/notificacoes";

export function usePreferenciasNotificacoes(myId: string) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [vapidKey, setVapidKey] = useState("");
  const [pushDisponivel, setPushDisponivel] = useState(false);
  const [inscrito, setInscrito] = useState(false);
  const [permissao, setPermissao] = useState<NotificationPermission | "indisponivel">("default");
  const [carregandoConfig, setCarregandoConfig] = useState(false);
  const [ativando, setAtivando] = useState(false);

  const enviarInscricao = (sub: PushSubscription) => enviarInscricaoPush(myId, sub);

  const fetchConfig = async () => {
    if (!myId) return;
    setCarregandoConfig(true);
    try {
      setPermissao(pushSuportado() ? Notification.permission : "indisponivel");
      const sub = await getPushSubscriptionAtual();
      const cfg = await buscarPreferencias(myId, sub?.endpoint);
      if (cfg) {
        setPrefs(cfg.prefs);
        setVapidKey(cfg.vapidKey);
        setPushDisponivel(cfg.pushDisponivel);
        setInscrito(!!sub && cfg.inscritoNoServidor);
        // Aparelho tem inscrição local mas o servidor não conhece (ex: trocou
        // de conta no mesmo celular) — reenvia pra ficar consistente.
        if (sub && !cfg.inscritoNoServidor && Notification.permission === "granted" && cfg.pushDisponivel) {
          const ok = await enviarInscricao(sub);
          setInscrito(ok);
        }
      }
    } catch (err) {
      console.error("[NotificationBell] Erro ao carregar configurações:", err);
    } finally {
      setCarregandoConfig(false);
    }
  };

  const ativarPush = async () => {
    if (!pushSuportado() || !vapidKey) return;
    haptic.selection();
    setAtivando(true);
    try {
      const perm = await Notification.requestPermission();
      setPermissao(perm);
      if (perm !== "granted") {
        toast.error("Permissão negada", {
          description: "Libere as notificações deste site nas configurações do navegador e tente de novo.",
        });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
        });
      }
      const ok = await enviarInscricao(sub);
      setInscrito(ok);
      if (ok) {
        haptic.success();
        toast.success("Notificações ativadas neste aparelho!");
      } else {
        toast.error("Não foi possível ativar agora. Tente de novo em instantes.");
      }
    } catch (err) {
      console.error("[NotificationBell] Erro ao ativar push:", err);
      toast.error("Não foi possível ativar as notificações neste aparelho.");
    } finally {
      setAtivando(false);
    }
  };

  const desativarPush = async () => {
    haptic.selection();
    setAtivando(true);
    try {
      const sub = await getPushSubscriptionAtual();
      if (sub) {
        await enviarDesinscricaoPush(myId, sub.endpoint).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      setInscrito(false);
      toast("Notificações desativadas neste aparelho.");
    } finally {
      setAtivando(false);
    }
  };

  const togglePref = async (key: EventoPref, value: boolean) => {
    haptic.selection();
    const anterior = prefs;
    setPrefs({ ...prefs, [key]: value });
    try {
      setPrefs(await salvarPreferencia(myId, key, value));
    } catch {
      setPrefs(anterior);
      toast.error("Não foi possível salvar a preferência.");
    }
  };

  return {
    prefs,
    vapidKey,
    pushDisponivel,
    inscrito,
    permissao,
    carregandoConfig,
    ativando,
    fetchConfig,
    ativarPush,
    desativarPush,
    togglePref,
  };
}
