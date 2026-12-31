import path from "node:path";
import { Config } from "@remotion/cli/config";
import { enableTailwind } from "@remotion/tailwind-v4";
import { existsSync, readdirSync } from "fs";

// O Chromium já vem instalado na nuvem; usar o de lá evita baixar outro.
// Esta detecção é a mesma do kit editarvideos.
const base = "/opt/pw-browsers";
if (existsSync(base)) {
  const dir = readdirSync(base).find((d) => /^chromium_headless_shell-\d+$/.test(d));
  if (dir) {
    const sub = readdirSync(`${base}/${dir}`).find((d) => d.startsWith("chrome-"));
    const bin = sub && `${base}/${dir}/${sub}/chrome-headless-shell`;
    if (bin && existsSync(bin)) Config.setBrowserExecutable(bin);
  }
}

// O alias `@` do app, para o empacotador do Remotion achar o que os
// componentes de `src/` importam (`@/lib/utils` e companhia). Sem isto, reusar
// a CartaWrapped do app é impossível e a alternativa seria redesenhá-la aqui —
// que é como a identidade do vídeo começaria a divergir da tela.
Config.overrideWebpackConfig((config) => {
  const comTailwind = enableTailwind(config);
  return {
    ...comTailwind,
    resolve: {
      ...comTailwind.resolve,
      alias: {
        ...comTailwind.resolve?.alias,
        "@": path.join(process.cwd(), "..", "src"),
      },
    },
  };
});
