// Atalhos ("Abrir … ›") e capturas de cada tema do tutorial, na ordem dos temas
// dos .md (protótipo: TUTMAP). A versão anterior não tem botões.
import { EVENTO_ABRIR_CRIAR } from "../casca/criar";
import { EVENTO_ABRIR_FOLHA_BETA } from "../beta/regras";

export type Atalho = {
  rotulo: string;
  /** Uma rota (navega) ou um evento (abre uma folha da casca sem mudar de tela). */
  destino: { to: string; search?: Record<string, string> } | { evento: string };
};

const ir = (rotulo: string, to: string, search?: Record<string, string>): Atalho => ({
  rotulo,
  destino: search ? { to, search } : { to },
});

export const ATALHOS_TUTORIAL: { beta: (Atalho | null)[]; anterior: (Atalho | null)[] } = {
  beta: [
    ir("Abrir o Início", "/"),
    ir("Abrir Meu Império", "/perfil"),
    ir("Abrir Meus artistas", "/perfil"),
    ir("Abrir um artista", "/artistas", { filter: "mine" }),
    { rotulo: "Abrir o Criar", destino: { evento: EVENTO_ABRIR_CRIAR } },
    ir("Abrir Meus lançamentos", "/empire-play/gestao", { acao: "editar" }),
    ir("Abrir o Catálogo", "/empire-play"),
    ir("Abrir um lançamento", "/empire-play/forum"),
    ir("Abrir os Charts", "/charts"),
    ir("Abrir o Social", "/social"),
    ir("Abrir Premiações", "/", { aba: "premiacoes" }),
    ir("Abrir Meu Império", "/perfil"),
    { rotulo: "Abrir o Beta test", destino: { evento: EVENTO_ABRIR_FOLHA_BETA } },
  ],
  anterior: [null, null, null, null, null, null, null],
};

/** Capturas (public/tutorial/…, geradas por scripts/navegador/tutorial-capturas.mjs), uma por tema. */
const img = (versao: "beta" | "anterior", nome: string) => `/tutorial/${versao}/${nome}.webp`;
export const IMAGENS_TUTORIAL: { beta: string[]; anterior: string[] } = {
  beta: ["inicio", "imperio", "imperio", "artista", "criar", "editar", "catalogo", "lanc-album", "charts", "social", "premiacoes", "imperio", "beta"].map((n) => img("beta", n)),
  anterior: ["org", "perfil", "perfil", "artistas", "gestao", "gestao", "forum"].map((n) => img("anterior", n)),
};
