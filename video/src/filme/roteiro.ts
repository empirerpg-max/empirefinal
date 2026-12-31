// O tempo do filme de boas-vindas, em segundos. Tudo cai no compasso da trilha.
export const FPS = 30;
/** O escuro do começo anda a 112; cada passagem do mashup tem o seu andamento. */
const PROLOGO = 60 / 112;
const passagens = (l: { alvo: number; compassos: number }[]) => l.reduce((t, p) => t + (p.compassos * 240) / p.alvo, 0);
export const PASSA_A = [{ alvo: 116, compassos: 24 }, { alvo: 134, compassos: 32 }];
export const PASSA_B = [{ alvo: 86, compassos: 8 }, { alvo: 108, compassos: 24 }, { alvo: 125, compassos: 32 }, { alvo: 137, compassos: 32 }];
/** Oito compassos no escuro, depois a agulha já tocou. */
export const LADO_A = 32 * PROLOGO;
export const FIM_A = LADO_A + passagens(PASSA_A);
/** O Lado A apaga e o disco já vira. */
export const VIRA = FIM_A;
export const LADO_B = VIRA + 4;
export const FIM_B = LADO_B + passagens(PASSA_B);
const BATIDA_FIM = 60 / PASSA_B[3]!.alvo;
/** A parede entra oito batidas antes do fim do Lado B. */
export const PAREDE = FIM_B - 8 * BATIDA_FIM;
/** Quadros da parede até ela começar a se enrolar (VIRA, em parede.py). */
export const VIRA_DISCO = Math.round(8 * BATIDA_FIM * FPS);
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
export const BATIDA_P = PROLOGO;
export const BATIDA_A = 60 / PASSA_A[0]!.alvo;
export const BATIDA_B = 60 / PASSA_B[0]!.alvo;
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
