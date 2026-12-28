// O tempo do filme de boas-vindas, em segundos. Tudo cai no compasso da trilha.
export const FPS = 30;
const COMPASSO_A = 240 / 112;
const COMPASSO_B = 240 / 130;
/** Oito compassos no escuro, depois a agulha já tocou. */
export const LADO_A = 8 * COMPASSO_A;
export const FIM_A = LADO_A + 27 * COMPASSO_A;
export const VIRA = FIM_A + 5;
export const LADO_B = VIRA + 4;
export const FIM_B = LADO_B + 40 * COMPASSO_B;
/** A parede entra oito batidas antes do fim do Lado B. */
export const PAREDE = FIM_B - 2 * COMPASSO_B;
/** Quadros da parede até ela começar a se enrolar (VIRA, em parede.py). */
export const VIRA_DISCO = Math.round(8 * (COMPASSO_B / 4) * FPS);
/** Quanto dura o disco girando, depois da parede. */
export const DISCO = 465;
/**
 * A abertura entra por dentro do sono: a Fama do disco está na mesma pose e no
 * mesmo tamanho da que acorda. Dos saltos com nome fica só o primeiro (o filme já
 * mostrou o ano); a emenda cai no meio do borrão da câmera, seis segundos adiante,
 * que são três compassos inteiros.
 */
export const AB_ENTRA = 1.5;
export const AB_CORTA = 178 / 30;
export const AB_VOLTA = 358 / 30;
export const AB_FIM = 28;
export const ABERTURA = Math.round(FIM_B * FPS) + DISCO;
/** Quando a câmera cai no primeiro clipe: a pancada em que a música volta, a 120. */
export const VOLTA = ABERTURA / FPS + 4 - AB_ENTRA;
export const TOTAL = ABERTURA + Math.round((AB_CORTA - AB_ENTRA + AB_FIM - AB_VOLTA) * FPS);
export const BATIDA_A = COMPASSO_A / 4;
export const BATIDA_B = COMPASSO_B / 4;
export const q = (segundos: number) => Math.round(segundos * FPS);

/** O mesmo caminho do disco que está em scripts/filme/parede.py (disco_em). */
const suave = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (6 * t - 15) + 10); };
export const mergulho = (quadrosDoFinal: number) => suave((quadrosDoFinal - 330) / 84);
export const discoEm = (f: number) => { const m = mergulho(f); return { x: 600 + 360 * m, y: 540, raio: 470 * (1 + 7.5 * m ** 2.2) }; };

export const FALAS: { de: number; ate: number; linhas: string[] }[] = [
  { de: 1, ate: 6.6, linhas: ["2008. Orkut."] },
  { de: 7, ate: 11.6, linhas: ["iCharts."] },
  { de: 12, ate: 16.6, linhas: ["Music Wars."] },
  { de: 17, ate: 21.6, linhas: ["Rise."] },
  { de: 22.5, ate: 31, linhas: ["Hoje, somos", "todos Empire."] },
];
