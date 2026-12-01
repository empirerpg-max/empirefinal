import { clearStoredLogin } from "@/components/LoginScreen";

/** "Sair" do /perfil (as duas versões): limpa o login e recarrega. */
export function sairDoApp() {
  clearStoredLogin();
  localStorage.removeItem("tg_user_cache");
  window.location.reload();
}
