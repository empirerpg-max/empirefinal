// Ordem das seções do Início › Para você (U8). Quatro delas continuam
// ligáveis e ordenáveis pelo homeFlags (Empire Admin):
//   billboard → global100, topPlataformas → topPlataformas,
//   meusArtistas → social (a chave de hoje desenha "Últimas publicações"),
//   acervoRecente → imprensa.
// Com o `order` padrão as quatro ficam nas vagas de U8. Uma ordem salva
// diferente é lida como a troca de lugares em relação ao `order` padrão, e a
// mesma troca vale entre as 4 vagas de U8 (ex.: `order` invertido → as 4
// vagas invertidas, Da Imprensa na primeira).
import { DEFAULT_HOME_CONFIG, type HomeConfig } from "@/lib/homeFlags";

export type SecaoParaVoce =
  | "banners"
  | "aoVivo"
  | "cronometro"
  | "praFazer"
  | "meusArtistas"
  | "lancamentos"
  | "global100"
  | "topPlataformas"
  | "eventos"
  | "ticker"
  | "social"
  | "imprensa";

type ChaveFlag = keyof HomeConfig["sections"];

const SECAO_DA_CHAVE: Record<ChaveFlag, SecaoParaVoce> = {
  billboard: "global100",
  topPlataformas: "topPlataformas",
  meusArtistas: "social",
  acervoRecente: "imprensa",
};

const VAGA = "vaga" as const;
// U8, com as 4 seções do homeFlags marcadas como vagas.
const U8: (SecaoParaVoce | typeof VAGA)[] = [
  "banners", "aoVivo", "cronometro", "praFazer", "meusArtistas", "lancamentos",
  VAGA, VAGA, "eventos", "ticker", VAGA, VAGA,
];
// Chave que ocupa cada vaga com o `order` padrão.
const VAGAS_PADRAO: ChaveFlag[] = ["billboard", "topPlataformas", "meusArtistas", "acervoRecente"];
const ORDEM_PADRAO = DEFAULT_HOME_CONFIG.order as ChaveFlag[];

const ehChave = (k: string): k is ChaveFlag => k in SECAO_DA_CHAVE;

export function ordemParaVoce(c: HomeConfig): SecaoParaVoce[] {
  // `order` salvo: só chaves conhecidas, sem repetir; as que faltarem entram no fim, na ordem padrão.
  const salvo = [...new Set(c.order.filter(ehChave))];
  const order = [...salvo, ...ORDEM_PADRAO.filter((k) => !salvo.includes(k))];
  // A posição i do `order` salvo leva a chave que estava na posição i do padrão;
  // a vaga dessa chave em U8 recebe a chave salva.
  const naVaga = VAGAS_PADRAO.map((k) => order[ORDEM_PADRAO.indexOf(k)]);
  let v = 0;
  const out: SecaoParaVoce[] = [];
  for (const s of U8) {
    if (s !== VAGA) {
      out.push(s);
      continue;
    }
    const chave = naVaga[v++];
    if (c.sections[chave]?.enabled !== false) out.push(SECAO_DA_CHAVE[chave]);
  }
  return out;
}
