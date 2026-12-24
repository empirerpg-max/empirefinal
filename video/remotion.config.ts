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

Config.overrideWebpackConfig(enableTailwind);
