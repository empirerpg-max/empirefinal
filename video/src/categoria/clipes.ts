// O ÚNICO arquivo que se mexe para pôr um clipe na premiação.
//
// 1. CLIPES: uma linha por clipe. `id` é o do link no Drive (o mesmo da coluna
//    de link do catálogo) e `titulo` é o do catálogo. `de` é o segundo em que o
//    trecho começa; sem ele, o corte escolhe a parte mais forte da música.
//    `album` só quando o clipe também representa o álbum.
// 2. bun scripts/cortar-clipes.ts
//
// Música usa o clipe com o título dela; álbum, o clipe marcado com ele; artista,
// os clipes de ARTISTAS, um diferente a cada categoria em que aparece.
import { PODIOS } from "./podios-apurados";

export interface Clipe {
  titulo: string;
  id: string;
  /** Segundo do clipe em que o trecho começa. */
  de?: number;
  album?: string;
  /** Letra gravada na imagem: quanto da altura, de baixo para cima, sai fora. */
  legenda?: number;
  /** Borda preta fina que só some em parte do trecho: quantos pontos de cada lado saem. */
  lados?: number;
  /** Segundo do TRECHO que vira a foto da caixinha. Sem ele, o 4º. */
  foto?: number;
  /** Segundo do TRECHO em que o artista aparece: o encerramento começa dali. */
  aparece?: number;
  /** Sem arquivo de clipe: `id` é o da música, e estas fotos dividem o tempo. */
  fotos?: Array<{ id: string; corte: string }>;
  /** Clipe escuro demais para telão: quanto clarear os meios-tons (1 é como veio). */
  clarear?: number;
  /** Do segundo `aos` do trecho em diante, a imagem vem do segundo `de` do clipe; a música não muda. */
  planos?: Array<{ aos: number; de: number }>;
}

export const CLIPES: Record<string, Clipe> = {
  // Músicas
  "angela-hot-girls-can-cry": { titulo: "Angela - Hot Girls Can Cry", id: "1trp3RXPH2Qd9UlQlI4X-MnPn5gkY4s7V", de: 100 },
  "eva-hot-lens-70mm": { titulo: "EVA - Hot Lens 70mm", id: "1SyXoi2goLx2rmATq3BpcvX_V0BatIjTf", de: 101 },
  "paul-carter-lions-den": { titulo: "Paul Carter - Lion's Den", id: "1wRHHQiDfd751cdpTdEjNnplQ7UFnELPm", de: 20, album: "Paul Carter - Judas's Last Words (7th Anniversary Edition)" },
  "raven-relic": { titulo: "Raven - RELIC", id: "1ptPFDaWJJuJyBcX9GXAxTEW5R8I3eaMB", de: 85, album: "Raven - Losing is the new Winning!" },
  "ted-prize-of-the-year": { titulo: "TED - Prize of the Year", id: "1mStsoMnxdX720UU_rP3XrHmvGm8tz0-w", de: 82, aparece: 13.2 },
  "rose-thompson-marilyn-monroe": { titulo: "Rose Thompson - Marilyn Monroe", id: "1ZN26GYKAkoVNzEpBMy9BmNbjftYNVwnF" },
  "rayna-paul-carter-kids-are-alright": { titulo: "Rayna & Paul Carter - Kids Are Alright", id: "1WNVZX1842_AEeOSatgpZDqXa-wry49tH" },
  "raven-the-fame": { titulo: "Raven - THE FAME (with Paul Carter)", id: "1ZNfCd0t_Fu7zjgslSRUu9GX32F4Rqa_I" },
  "angela-jukebox-lover": { titulo: "Angela - Jukebox Lover", id: "1WcBmLnKANJeKfkJzfD_N-26c3Mca_xVL" },
  "skorpion-tal-do-skorpion": { titulo: "Skorpion - TAL DO SKORPION", id: "1AMBgHdyIw1f7ueaV1PZLucJXUPCt1gUk" },
  "dagny-slut": { titulo: "Dagny - SLUT!", id: "1RZNFcXTzVZFHMpGluDiIllyuESMGYel-" },
  "dagny-karma": { titulo: "Dagny - KARMA", id: "1QPubqGJEXPCIKWaFHwoyGF4fSm3uGsSH", foto: 10 },
  "matthew-phantom": { titulo: "Matthew - Phantom", id: "1XP3g16cTsXxTShMWieqahN_CkwWFDHbX" },
  "annibal-paris-bad-friend": { titulo: "Anníbal Páris - Bad Friend (Official Music Video)", id: "1--_uq_7TJc3h51gnvMqNn64-gv92rG9g" },
  "ted-bremm-only-option": { titulo: "TED x BREMM - ONLY OPTION", id: "1seeeesLKAkXqz9N4O3mZdQ0jjpVAKJIR" },
  "samantha-cooper-cursed-blessed": { titulo: "Samantha Cooper - CURSED BLESSED", id: "1XAKpDanA9fkWh2Odms5q-651QWb2eaDo" },
  "skorpion-rio": { titulo: "Skorpion, Solar & Destiny - RIO", id: "1cjIJXkKe_pCeLclOr24FzXAxJMWVIPGH", de: 17.9 },
  // Estreias
  "rose-thompson-boulangerie": { titulo: "Rose Thompson - Boulangerie (Official Music Video)", id: "1unv1-VuAg1cc4H2gMiZdgrk0t_As5N1f", de: 130 },
  "brida-al-la-al-larme": { titulo: "Brida - Al-la-al-larme", id: "1ntJU9X3sPRrdSETpc1VXm8saQ0oZfI9w", de: 162.2 },
  "eduarda-papper-theatrical": { titulo: "Eduarda Papper - Theatrical", id: "11C5vXnfegVUKH2g4djTYm9hncZi2vhRj", de: 162.41 },
  "angela-man-i-need": { titulo: "Angela - Man I Need", id: "1bAHagxizlZfnMKpYMWvD3a7PVLByCiMC", de: 113.03 },
  "rayna-dancing-with-a-stranger": { titulo: "Rayna - Dancing with a Stranger", id: "11O515UUCGtfdEf0OY_KZhKO4NxhTfaTS", de: 116.56, legenda: 0.17 },
  // O clipe só existe no YouTube: aqui, a música do catálogo sobre as fotos oficiais.
  "amanda-brokne-core": { titulo: "Amanda Brokne - Core", id: "15QG5J_hJudBQd_UifZGM1nbL5xS0qb3K", de: 107.16, fotos: [
    { id: "11ESrF4mPd_xh2IQ-Gx0kWBDdkMTOvOoa", corte: "1440:810:0:330" },
    { id: "1inQHcg2FoH-7z_XJQdxUVQoG5U2-KB8o", corte: "1152:648:62:20" },
  ] },
  // Lado A e Lado B
  "sa5m-wisdom-tooth": { titulo: "SA5M - WISDOM TOOTH", id: "17Jjw1EQS0NcGMdCojQWSmcXPVV2IqbBh", de: 142 },
  "hyun-backstreetboy": { titulo: "Hyun - BackstreetBoy", id: "1Gjo9Ba2kyjl3fnQDtQbSN4rTC_405W_M", de: 59 },
  "alexxa-hills-dance-till-you-die": { titulo: "Alexxa Hills - Dance Till You Die", id: "1xXLyDHqKHI-FQ5R9rxnrzV3QBso7edSZ", de: 75 },
  // Sem clipe no catálogo: a música certa sobre a capa e a foto do cadastro, sem os logos.
  "cowboy-fresh-y-ahora-ves": { titulo: "COWBOY FRESH - Y Ahora Ves", id: "1nUdQm8c1wet1Nis6uR9lYjTG_VvYI7yM", de: 24, fotos: [
    { id: "1d_xPA0_7REFv5Yh7K1xcAJOSifuqS5I8", corte: "1024:576:0:155" },
    { id: "1Fsx8misRPxa7A1UUr3-zM6Gmldn6Vq8u", corte: "512:288:0:10" },
  ] },
  "alexxa-hills-love-castlevania": { titulo: "Alexxa Hills - love castlevania", id: "1HD-M3rVKTjLuNSJoFh6SlBog0gNaGxlk", de: 155, album: "Alexxa Hills - villain (deluxe edition)" },
  "raven-more-than-the-heart-could-bear": { titulo: "Raven - More than the heart could bear", id: "1qEImvBw07ZopS7rln_fqr38aTgQZNZSh", de: 92.55, album: "Raven - The Mirage Lodge" },
  "marco-housewarm": { titulo: "Marco - Housewarm", id: "1ScueaGL8uo9QlxKE0BLubbJYcFLOSgwI", de: 57.9 },
  "ted-nostalgic-traveller": { titulo: "TED - nostalgic traveller", id: "1uo_TGDWWtX6ni_-ir2dv-W8d4D9m1xbE", de: 165 },
  "samantha-cooper-fucked-up": { titulo: "Samantha Cooper - FUCKED UP", id: "1f2TMlCLQeGm2E5riirfrAEOLbyWg-kQr", de: 137.5 },
  "rayna-who-would-i-be-without-you": { titulo: "Rayna - Who Would I Be Without You", id: "1cWZxICEyG5n0hYYBdmKXnP7lp6L--iEj", de: 52.39 },
  "kyeh-loreena-garoto-do-carnaval": { titulo: "KYEH X LOREENA - Garoto Do Carnaval", id: "1xiAR1Rz286XROa7mCxGKVZWrAeVfBK-P", de: 168.13 },
  // O clipe do catálogo dá 404 no Drive: o áudio do single sobre a capa.
  "max-gorghan-fuori-rotta": { titulo: "Max Gorghan - Fuori Rotta", id: "1oM2kzh3Qs2Sshk4-_s9mG3UroF0FegWJ", de: 60, fotos: [
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "1122:631:0:60" },
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "700:394:210:250" },
  ] },
  // Álbuns
  "ted-clown-rodeo": { titulo: "TED - Clown Rodeo", id: "1N9ZgQ8oUCnae-PPGEwNmANfJsobCMcXx", de: 50, album: "TED - Solivagant: The Next Route" },
  "eva-adrenaline-rush": { titulo: "EVA - Adrenaline Rush", id: "1KZSsgLKfc9uinVu7dcdnIMpwJoD1iprD", album: "EVA - HollyWouldn't", foto: 1 },
  "rayna-boys": { titulo: "Rayna - Boys (Starring Raven)", id: "17o58uME7FG0cjM8ow47BpFkCFfveAyQS", de: 164, foto: 1.8, album: "Rayna - Lasso" },
  "marco-haunting": { titulo: "Marco - Haunting", id: "1pOOa9f1o_S8w4L1zBJejj5Ys3Oo5dgHE", album: "Marco - NeuroDance", foto: 8 },
  "angela-turn-it-louder": { titulo: "Angela - Turn It Louder", id: "1Y7zo76wbZkY9xIOyEtzGNEIcVGsPG2G5", album: "Angela - ANGELA", foto: 3 },
  "max-gorghan-follia": { titulo: "Max Gorghan - Follia [Short Film]", id: "1hGOIvbqiRtnS5PySj_-TUURchoFUEOMZ", album: "Max Gorghan - FOLLIA", legenda: 0.27 },
  "emma-abaddon": { titulo: "Emma - ABADDON", id: "1uRcVKMk6Y7fIvguvK4bJFCfOES0D8VXe", album: "Emma - SANTISSIMA", legenda: 0.2, foto: 6 },
  // Artistas
  "ted-capital": { titulo: "TED - CAPITAL", id: "1q-xqcaJ1HajPN1YVbCGHMzmcWpyxAVG0" },
  "ted-simulacra": { titulo: "TED - SIMULACRA", id: "1iZo0WYWdDg-hnEG2dK8neG8dloxSXZM4" },
  "ted-the-protagonist": { titulo: "TED - The Protagonist", id: "1B6ehg0hYtODM7TbMoeXL1tWerwwJ7k8z", album: "TED - Solivagant: The Next Route" },
  "paul-carter-end-of-an-era": { titulo: "Paul Carter - end of an era. (Official Music Video)", id: "1ZXcD3R_SEh2ofCn6P0ZLs0GABqA2SAbl", album: "Paul Carter - end of an era." },
  "paul-carter-directors-cut": { titulo: "Paul Carter - director's cut (Official Video)", id: "1AyjuMxzSs44mksoIW95cTwFukPw_WFrv" },
  "raven-lucky-strike": { titulo: "Raven - Lucky Strike", id: "1PYxfakvw1SlSJlmB7ctiu0c7T_pecq54" },
  "raven-black-canary": { titulo: "Raven - black canary", id: "1JN9PIP0ePNSbxWL0dl4LjggNCSmAUZQe", de: 190 },
  "marco-home": { titulo: "Marco - Home", id: "1aM9vKK-9MyNwVKYW_-JRpZqSnnY0VteJ" },
  "eva-breaking-frame": { titulo: "EVA - Breaking Frame", id: "182cWeYPJeNHlERoa_1zAu_VrAWZVE9lX" },
  "rayna-girls-night-out": { titulo: "Rayna - Girls Night Out", id: "1SDxXte22H7MS19Nkx01bAXH9ukmJu3Jj", de: 76, legenda: 0.21, foto: 12 },
  "rayna-until-dawn": { titulo: "Rayna - Until Dawn", id: "1SrtMoxiTfNjYSVqVSfuVCPPIIrXQUnM2", de: 64.03, legenda: 0.21, foto: 5, album: "Rayna - Lasso" },
  "rose-thompson-showstopper": { titulo: "Rose Thompson - Showstopper", id: "18b3hSJgsThkkIZnDriQ5PYwvG6_DTQKV" },
  "alexxa-hills-villain": { titulo: "Alexxa Hills - villain", id: "1BCDyP9An_lKUg-QzEIbNqhZ2tjo0LSeW", foto: 6.5 },
  "alexxa-hills-deal-with-it": { titulo: "Alexxa Hills - deal with it", id: "1TrcLGfoV_m8fZ8sw_s3CXjZJxUKCTgXY" },
  "sa5m-capitalism": { titulo: "SA5M - Capitalism", id: "1MEncq7lukde6dzTTpARvgtSJiAysHtmn", aparece: 5.9 },
  "sa5m-bimbofication": { titulo: "SA5M - Bimbofication", id: "1NKwyg0wpuCxhxPsP2i-2GpK2ac5vwvzk" },
  "loreena-el-nino": { titulo: "Loreena - El Niño", id: "1OWlhyJrACATEjEHdumh2-g5EZNSgDhHh", foto: 5, album: "Loreena - LoReina" },
  "kyeh-obsessor": { titulo: "KYEH - Obsessor", id: "1p8D5NiJUzDLHhjsmIOmm1GPGfyMB-6qC" },
  "kyeh-kdla": { titulo: "KYEH - KDLA", id: "1PeDysNTOCo__1nPngIBfYLrNLI8cYnS_" },
  // Extras (26/12)
  "cowboy-fresh-el-baile-de-los-muertos": { titulo: "Cowboy Fresh - El Baile De Los Muertos", id: "1gbkZ9PiZoQ9TMDTYUywGZkPJACM4Z2KN", de: 214, foto: 19 },
  "brida-bastarda": { titulo: "Brida - Bastarda", id: "18z54e_uLMadlbTZ4dzRqW60rnLPU3Au7", de: 117, legenda: 0.17 },
  "hayley-wonderwall-beautiful-distortion": { titulo: "Hayley Wonderwall - Beautiful Distortion", id: "1dZnN5303WofRfQP8bz_RbNP-oGTiSaFb", de: 38, foto: 1 },
  "amanda-brokne-lighthouse": { titulo: "Amanda Brokne - Lighthouse", id: "10Nal-EuzZTwEQA0hrxFWvZHzFVholh6f", de: 82, foto: 1 },
  "eva-destiny-plastic-western": { titulo: "EVA & Destiny - Plastic Western", id: "1fdarSGVLYcvQbYTRe5b94lkMPIHA9CUG", de: 143 },
  "angela-stamp-on-it": { titulo: "Angela - Stamp On It (feat. Anne Gray)", id: "1ENNEoYv_pX5hoWqBredKAMLxWvevHBEW", de: 109, foto: 6.3 },
  "alexxa-hills-baddest-of-them-all": { titulo: "Alexxa Hills - baddest of them all", id: "1LBZl0GXgY7YIAjk6skEusuUEDqwl5dFR", de: 126.5, foto: 6.5 },
  "ted-oliver": { titulo: "TED - oliver", id: "18oEqvhnFRYT-QBzVMUdIAu_hE6BPMieY", de: 200, album: "TED - end of route", foto: 11 },
  "samantha-cooper-its-over": { titulo: "Samantha Cooper - IT’S OVER (Official Music Video)", id: "1j813Q4cB8Anph1JRUOF5YxME363vgTEr", de: 150, album: "Samantha Cooper - WELL, IT’S OVER", foto: 2 },
  "matthew-dungeon": { titulo: "Matthew - DUNGEON (feat. Raven)", id: "1WywEEntc2uaxWDOIhfcW1RpwaRMWr0gn", de: 90.6 },
};

/**
 * Outro pedaço de um clipe que já está em CLIPES, só para uma categoria. As de
 * Spotify, YouTube e Digital Sales, e as de estreia, têm quase o mesmo pódio: com
 * o mesmo trecho, a plateia veria a mesma cena várias vezes (pedido do dono, 24/12).
 */
export const TRECHOS: Record<string, { clipe: string; categoria: string; de: number; foto?: number; lados?: number; fotos?: Clipe["fotos"] }> = {
  "eva-hot-lens-70mm-b": { clipe: "eva-hot-lens-70mm", categoria: "Vídeo Mais Visto do YouTube", de: 49.37 },
  "rose-thompson-marilyn-monroe-b": { clipe: "rose-thompson-marilyn-monroe", categoria: "Vídeo Mais Visto do YouTube", de: 66.6 },
  "ted-the-protagonist-b": { clipe: "ted-the-protagonist", categoria: "No Repeat do Lado B", de: 63.7 },
  "ted-prize-of-the-year-b": { clipe: "ted-prize-of-the-year", categoria: "Vídeo Mais Visto do YouTube", de: 192.33 },
  "rayna-paul-carter-kids-are-alright-b": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Vídeo Mais Visto do YouTube", de: 120.77 },
  "eva-hot-lens-70mm-c": { clipe: "eva-hot-lens-70mm", categoria: "Música Mais Vendida em Digital Sales", de: 177.93 },
  "rose-thompson-marilyn-monroe-c": { clipe: "rose-thompson-marilyn-monroe", categoria: "Música Mais Vendida em Digital Sales", de: 117.2 },
  "ted-prize-of-the-year-c": { clipe: "ted-prize-of-the-year", categoria: "Música Mais Vendida em Digital Sales", de: 118 },
  "rayna-paul-carter-kids-are-alright-c": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Música Mais Vendida em Digital Sales", de: 257.93 },
  "annibal-paris-bad-friend-c": { clipe: "annibal-paris-bad-friend", categoria: "Música Mais Vendida em Digital Sales", de: 133 },
  "max-gorghan-follia-b": { clipe: "max-gorghan-follia", categoria: "Rainha do Billboard 200", de: 266, foto: 2 },
  "eva-hot-lens-70mm-d": { clipe: "eva-hot-lens-70mm", categoria: "Melhor Estreia no Spotify", de: 84.97 },
  "eva-hot-lens-70mm-e": { clipe: "eva-hot-lens-70mm", categoria: "Melhor Estreia no YouTube", de: 209.67 },
  "eva-hot-lens-70mm-f": { clipe: "eva-hot-lens-70mm", categoria: "Melhor Estreia em Streaming", de: 34.43 },
  "rose-thompson-marilyn-monroe-d": { clipe: "rose-thompson-marilyn-monroe", categoria: "Melhor Estreia no Spotify", de: 82.92 },
  "rose-thompson-marilyn-monroe-e": { clipe: "rose-thompson-marilyn-monroe", categoria: "Melhor Estreia no YouTube", de: 128.72 },
  "rose-thompson-marilyn-monroe-f": { clipe: "rose-thompson-marilyn-monroe", categoria: "Melhor Estreia em Streaming", de: 34.32 },
  "ted-prize-of-the-year-d": { clipe: "ted-prize-of-the-year", categoria: "Melhor Estreia no Spotify", de: 205.13 },
  "ted-prize-of-the-year-e": { clipe: "ted-prize-of-the-year", categoria: "Melhor Estreia no YouTube", de: 144.27 },
  "ted-prize-of-the-year-f": { clipe: "ted-prize-of-the-year", categoria: "Melhor Estreia em Streaming", de: 66 },
  "rayna-paul-carter-kids-are-alright-d": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Melhor Estreia no Spotify", de: 78.2 },
  "rayna-paul-carter-kids-are-alright-e": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Melhor Estreia no YouTube", de: 92.4 },
  "rayna-paul-carter-kids-are-alright-f": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Melhor Estreia em Streaming", de: 241.1 },
  "rose-thompson-boulangerie-e": { clipe: "rose-thompson-boulangerie", categoria: "Melhor Estreia no YouTube", de: 186 },
  "rose-thompson-boulangerie-f": { clipe: "rose-thompson-boulangerie", categoria: "Melhor Estreia em Streaming", de: 204 },
  // Lado A e Lado B: nenhum trecho aparece em duas das doze.
  "ted-prize-of-the-year-g": { clipe: "ted-prize-of-the-year", categoria: "Parou Tudo do Lado A", de: 27 },
  "ted-prize-of-the-year-h": { clipe: "ted-prize-of-the-year", categoria: "Chiclete do Lado A", de: 163 },
  "eva-hot-lens-70mm-g": { clipe: "eva-hot-lens-70mm", categoria: "Hino do Lado A", de: 21.7 },
  "eva-hot-lens-70mm-h": { clipe: "eva-hot-lens-70mm", categoria: "Parou Tudo do Lado A", de: 133.47 },
  "eva-hot-lens-70mm-i": { clipe: "eva-hot-lens-70mm", categoria: "Chiclete do Lado A", de: 46.07 },
  "rose-thompson-marilyn-monroe-g": { clipe: "rose-thompson-marilyn-monroe", categoria: "Parou Tudo do Lado A", de: 6.32 },
  "rose-thompson-marilyn-monroe-h": { clipe: "rose-thompson-marilyn-monroe", categoria: "Chiclete do Lado A", de: 19.84 },
  "rayna-paul-carter-kids-are-alright-g": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Parou Tudo do Lado A", de: 28.23 },
  "rayna-paul-carter-kids-are-alright-h": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Chiclete do Lado A", de: 217.43 },
  "raven-the-fame-b": { clipe: "raven-the-fame", categoria: "Crush do Lado A", de: 39 },
  "marco-home-b": { clipe: "marco-home", categoria: "Hino do Lado B", de: 31.93 },
  "marco-home-c": { clipe: "marco-home", categoria: "Parou Tudo do Lado B", de: 57.8 },
  "marco-home-d": { clipe: "marco-home", categoria: "Crush do Lado B", de: 128.4 },
  "alexxa-hills-villain-b": { clipe: "alexxa-hills-villain", categoria: "Icon do Lado B", de: 65 },
  "alexxa-hills-deal-with-it-b": { clipe: "alexxa-hills-deal-with-it", categoria: "Parou Tudo do Lado B", de: 183.5 },
  "alexxa-hills-deal-with-it-c": { clipe: "alexxa-hills-deal-with-it", categoria: "Crush do Lado B", de: 196.6 },
  "annibal-paris-bad-friend-d": { clipe: "annibal-paris-bad-friend", categoria: "Parou Tudo do Lado B", de: 45 },
  "annibal-paris-bad-friend-e": { clipe: "annibal-paris-bad-friend", categoria: "Chiclete do Lado B", de: 100 },
  "samantha-cooper-cursed-blessed-b": { clipe: "samantha-cooper-cursed-blessed", categoria: "Chiclete do Lado B", de: 23 },
  "sa5m-wisdom-tooth-b": { clipe: "sa5m-wisdom-tooth", categoria: "Chiclete do Lado B", de: 44 },
  "eduarda-papper-theatrical-b": { clipe: "eduarda-papper-theatrical", categoria: "Chiclete do Lado B", de: 136.8 },
  "dagny-slut-b": { clipe: "dagny-slut", categoria: "Crush do Lado B", de: 85 },
  "raven-relic-b": { clipe: "raven-relic", categoria: "No Repeat do Lado B", de: 55 },
  "cowboy-fresh-y-ahora-ves-b": { clipe: "cowboy-fresh-y-ahora-ves", categoria: "Parou Tudo do Lado B", de: 119.5, fotos: [
    { id: "1d_xPA0_7REFv5Yh7K1xcAJOSifuqS5I8", corte: "800:450:180:240" },
    { id: "1Fsx8misRPxa7A1UUr3-zM6Gmldn6Vq8u", corte: "512:288:0:200" },
  ] },
  // Os Estouros e a Melhor Semana: dentro do lado também não repetem cena.
  "eva-hot-lens-70mm-j": { clipe: "eva-hot-lens-70mm", categoria: "Estouro no Spotify do Lado A", de: 34.43 },
  "eva-hot-lens-70mm-k": { clipe: "eva-hot-lens-70mm", categoria: "Estouro no Apple Music do Lado A", de: 209.67 },
  "eva-hot-lens-70mm-l": { clipe: "eva-hot-lens-70mm", categoria: "Estouro no YouTube do Lado A", de: 84.97 },
  "eva-hot-lens-70mm-m": { clipe: "eva-hot-lens-70mm", categoria: "Estouro Geral do Lado A", de: 177.93 },
  "eva-hot-lens-70mm-n": { clipe: "eva-hot-lens-70mm", categoria: "Melhor Semana do Lado A", de: 101 },
  "eva-hot-lens-70mm-o": { clipe: "eva-hot-lens-70mm", categoria: "Melhor Semana do Ano", de: 133.47 },
  "rose-thompson-marilyn-monroe-i": { clipe: "rose-thompson-marilyn-monroe", categoria: "Estouro no Spotify do Lado A", de: 128.72 },
  "rose-thompson-marilyn-monroe-j": { clipe: "rose-thompson-marilyn-monroe", categoria: "Estouro no YouTube do Lado A", de: 34.32 },
  "rose-thompson-marilyn-monroe-k": { clipe: "rose-thompson-marilyn-monroe", categoria: "Estouro Geral do Lado A", de: 82.92 },
  "rose-thompson-marilyn-monroe-l": { clipe: "rose-thompson-marilyn-monroe", categoria: "Melhor Semana do Lado A", de: 117.2 },
  "rose-thompson-marilyn-monroe-m": { clipe: "rose-thompson-marilyn-monroe", categoria: "Melhor Semana do Ano", de: 19.84 },
  "ted-prize-of-the-year-i": { clipe: "ted-prize-of-the-year", categoria: "Estouro no Spotify do Lado A", de: 66 },
  "ted-prize-of-the-year-j": { clipe: "ted-prize-of-the-year", categoria: "Estouro no Apple Music do Lado A", de: 118 },
  "ted-prize-of-the-year-k": { clipe: "ted-prize-of-the-year", categoria: "Estouro no YouTube do Lado A", de: 205.13 },
  "ted-prize-of-the-year-l": { clipe: "ted-prize-of-the-year", categoria: "Estouro Geral do Lado A", de: 144.27 },
  "ted-prize-of-the-year-m": { clipe: "ted-prize-of-the-year", categoria: "Melhor Semana do Lado A", de: 192.33 },
  "ted-prize-of-the-year-n": { clipe: "ted-prize-of-the-year", categoria: "Melhor Semana do Ano", de: 163 },
  "rayna-paul-carter-kids-are-alright-i": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Estouro no Spotify do Lado A", de: 92.4 },
  "rayna-paul-carter-kids-are-alright-j": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Estouro no Apple Music do Lado A", de: 120.77 },
  "rayna-paul-carter-kids-are-alright-k": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Estouro no YouTube do Lado A", de: 241.1 },
  "rayna-paul-carter-kids-are-alright-l": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Estouro Geral do Lado A", de: 78.2 },
  "rayna-paul-carter-kids-are-alright-m": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Melhor Semana do Lado A", de: 257.93 },
  "ted-bremm-only-option-b": { clipe: "ted-bremm-only-option", categoria: "Melhor Semana do Lado A", de: 150 },
  "matthew-phantom-b": { clipe: "matthew-phantom", categoria: "Estouro no Spotify do Lado A", de: 95 },
  "matthew-phantom-c": { clipe: "matthew-phantom", categoria: "Estouro no Apple Music do Lado A", de: 147 },
  "matthew-phantom-d": { clipe: "matthew-phantom", categoria: "Estouro Geral do Lado A", de: 165 },
  "kyeh-loreena-garoto-do-carnaval-b": { clipe: "kyeh-loreena-garoto-do-carnaval", categoria: "Estouro no YouTube do Lado A", de: 73.66 },
  "rose-thompson-boulangerie-g": { clipe: "rose-thompson-boulangerie", categoria: "Estouro no Spotify do Lado B", de: 120 },
  "rose-thompson-boulangerie-h": { clipe: "rose-thompson-boulangerie", categoria: "Estouro no YouTube do Lado B", de: 205 },
  "rose-thompson-boulangerie-i": { clipe: "rose-thompson-boulangerie", categoria: "Estouro Geral do Lado B", de: 85 },
  "annibal-paris-bad-friend-f": { clipe: "annibal-paris-bad-friend", categoria: "Estouro no Spotify do Lado B", de: 65 },
  "annibal-paris-bad-friend-g": { clipe: "annibal-paris-bad-friend", categoria: "Estouro no YouTube do Lado B", de: 170 },
  "annibal-paris-bad-friend-h": { clipe: "annibal-paris-bad-friend", categoria: "Estouro Geral do Lado B", de: 135 },
  "annibal-paris-bad-friend-i": { clipe: "annibal-paris-bad-friend", categoria: "Melhor Semana do Lado B", de: 26 },
  "sa5m-wisdom-tooth-c": { clipe: "sa5m-wisdom-tooth", categoria: "Estouro no Spotify do Lado B", de: 120 },
  "sa5m-wisdom-tooth-d": { clipe: "sa5m-wisdom-tooth", categoria: "Estouro no YouTube do Lado B", de: 99 },
  "sa5m-wisdom-tooth-e": { clipe: "sa5m-wisdom-tooth", categoria: "Estouro Geral do Lado B", de: 168 },
  "sa5m-wisdom-tooth-f": { clipe: "sa5m-wisdom-tooth", categoria: "Melhor Semana do Lado B", de: 155 },
  "samantha-cooper-cursed-blessed-c": { clipe: "samantha-cooper-cursed-blessed", categoria: "Estouro no Spotify do Lado B", de: 121 },
  "samantha-cooper-cursed-blessed-d": { clipe: "samantha-cooper-cursed-blessed", categoria: "Estouro no YouTube do Lado B", de: 52 },
  "brida-al-la-al-larme-b": { clipe: "brida-al-la-al-larme", categoria: "Estouro no Apple Music do Lado B", de: 85 },
  "brida-al-la-al-larme-c": { clipe: "brida-al-la-al-larme", categoria: "Estouro Geral do Lado B", de: 117 },
  "brida-al-la-al-larme-d": { clipe: "brida-al-la-al-larme", categoria: "Melhor Semana do Lado B", de: 62 },
  "brida-al-la-al-larme-e": { clipe: "brida-al-la-al-larme", categoria: "Melhor Semana do Ano", de: 88 },
  "eduarda-papper-theatrical-c": { clipe: "eduarda-papper-theatrical", categoria: "Estouro no Apple Music do Lado B", de: 206.71 },
  "eduarda-papper-theatrical-d": { clipe: "eduarda-papper-theatrical", categoria: "Melhor Semana do Lado B", de: 228.36 },
  "eduarda-papper-theatrical-e": { clipe: "eduarda-papper-theatrical", categoria: "Melhor Semana do Ano", de: 136.8 },
  "angela-man-i-need-b": { clipe: "angela-man-i-need", categoria: "Estouro no Apple Music do Lado B", de: 100 },
  "rayna-dancing-with-a-stranger-b": { clipe: "rayna-dancing-with-a-stranger", categoria: "Estouro no Apple Music do Lado B", de: 140.24 },
  "alexxa-hills-deal-with-it-d": { clipe: "alexxa-hills-deal-with-it", categoria: "Melhor Semana do Lado B", de: 104 },
  "max-gorghan-fuori-rotta-b": { clipe: "max-gorghan-fuori-rotta", categoria: "Estouro no YouTube do Lado B", de: 132, fotos: [
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "1122:631:0:705" },
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "1122:631:0:60" },
  ] },
  "max-gorghan-fuori-rotta-c": { clipe: "max-gorghan-fuori-rotta", categoria: "Estouro Geral do Lado B", de: 108, fotos: [
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "700:394:210:250" },
    { id: "1MVt8JTP7EdAGte3z2X9SvM89_S9L43dX", corte: "1122:631:0:705" },
  ] },
  "amanda-brokne-core-b": { clipe: "amanda-brokne-core", categoria: "Estouro no Apple Music do Lado B", de: 60, fotos: [
    { id: "1inQHcg2FoH-7z_XJQdxUVQoG5U2-KB8o", corte: "1152:648:62:20" },
    { id: "11ESrF4mPd_xh2IQ-Gx0kWBDdkMTOvOoa", corte: "1440:810:0:330" },
  ] },
  // Extras (26/12): os que já tinham aparecido entram por outro pedaço.
  "hyun-backstreetboy-b": { clipe: "hyun-backstreetboy", categoria: "Artista Revelação", de: 72, foto: 1 },
  "ted-bremm-only-option-c": { clipe: "ted-bremm-only-option", categoria: "Parceria do Ano", de: 100 },
  "rayna-paul-carter-kids-are-alright-n": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Parceria do Ano", de: 154 },
  "skorpion-rio-b": { clipe: "skorpion-rio", categoria: "Parceria do Ano", de: 95, foto: 1, lados: 28 },
  "rayna-boys-b": { clipe: "rayna-boys", categoria: "Maior Salto", de: 100, foto: 6 },
  "ted-the-protagonist-c": { clipe: "ted-the-protagonist", categoria: "Maior Salto", de: 88, foto: 1.5 },
  "rayna-paul-carter-kids-are-alright-o": { clipe: "rayna-paul-carter-kids-are-alright", categoria: "Maior Salto", de: 190, foto: 7 },
  "sa5m-bimbofication-b": { clipe: "sa5m-bimbofication", categoria: "Maior Salto", de: 96 },
  "max-gorghan-follia-c": { clipe: "max-gorghan-follia", categoria: "Melhor Semana de um Álbum", de: 186 },
  // Anúncio de quem se apresenta: categoria "Performance" corta com a folga dos 12 s dele.
  "max-gorghan-follia-palco": { clipe: "max-gorghan-follia", categoria: "Performance", de: 266, foto: 5 },
  "emma-abaddon-b": { clipe: "emma-abaddon", categoria: "Melhor Semana de um Álbum", de: 118, foto: 1 },
  "raven-relic-c": { clipe: "raven-relic", categoria: "Melhor Semana de um Álbum", de: 118, foto: 1 },
  // Os Cinco nº 1 (28/12)
  "eduarda-papper-theatrical-f": { clipe: "eduarda-papper-theatrical", categoria: "Os Cinco nº 1", de: 43.93, foto: 8.3 },
  "hayley-wonderwall-beautiful-distortion-b": { clipe: "hayley-wonderwall-beautiful-distortion", categoria: "Os Cinco nº 1", de: 95.2, foto: 3.2 },
  "alexxa-hills-deal-with-it-e": { clipe: "alexxa-hills-deal-with-it", categoria: "Os Cinco nº 1", de: 4.53, foto: 0.8 },
  "rayna-boys-c": { clipe: "rayna-boys", categoria: "Os Cinco nº 1", de: 21, foto: 5 },
};

/**
 * O clipe do anúncio de quem se apresenta (lista do dono, 29/12). Fica fora de
 * CLIPES para nenhuma categoria pronta trocar de clipe por causa dele. O segundo
 * `de` foi escolhido para o artista estar de frente quando o vidro limpa (2,3 s);
 * `planos` segura o rosto dele com o nome na tela e quando a caixa cresce (9,6 s).
 */
export const PALCO: Record<string, Clipe> = {
  "palco-hayley-wonderwall": { titulo: "Hayley Wonderwall - Beautiful Distortion l The Tonight Show Starring Jimmy Fallon", id: "1V2-O2QyUy5QDDfLlMQYymnx9KXwaRsp3", de: 143.5, foto: 7 },
  "palco-rayna": { titulo: "Rayna - I Am Hollywood (Official Music Video) [Radio Edit]", id: "1MXNYXRHYFiIcVHNV85przu-sEPxCQ1Ld", de: 20, foto: 3 },
  "palco-marco": { titulo: "Marco - Arthur Morgan", id: "1srZ2NYNuVwmmo1mfVYEjVrRwG8TmtSfr", de: 120.6, foto: 5.8, planos: [
    { aos: 2, de: 209.45 }, { aos: 4.2, de: 134.94 }, { aos: 5.25, de: 125.85 }, { aos: 6.4, de: 202.02 }, { aos: 7.62, de: 128.22 }, { aos: 10.1, de: 205.9 },
  ] },
  "palco-loreena": { titulo: "Loreena - Alerta Rojo", id: "1fL_7A17QdAsNwXux5qqgpjICKG9pSDVb", de: 19, foto: 3, planos: [{ aos: 8.7, de: 35.05 }] },
  "palco-cowboy-fresh": { titulo: "Cowboy Fresh - El Club De Los Corazones Rotos (Official Music Vídeo)", id: "1Q-tRdfQwfVrWnAC20DqNiIIrNFyFhzl_", de: 54.5, foto: 4, planos: [{ aos: 9.4, de: 176.9 }] },
  "palco-kyeh": { titulo: "Kyeh - CLOSE", id: "1NA_TxZAKicbjwByGtkfBegBU62zrb7Aw", de: 40, foto: 3 },
  // A performance dele é de "Bad Friend": o anúncio toca outra.
  "palco-annibal-paris": { titulo: "Anníbal Páris - L'au-delà", id: "1hPVP46ZJfTjiZQsfIMAB6B3Hkwx7GRSz", de: 36.6, foto: 4.8, clarear: 1.6, planos: [{ aos: 9, de: 133.2 }] },
  "palco-clara-kant": { titulo: "Clara Kant - thorns", id: "1z6TXObqLR9Ul8P0fA8NI1Fo0Ir5834QE", de: 201, foto: 5, planos: [{ aos: 9.3, de: 222 }] },
  "palco-sa5m": { titulo: "SA5M - WISDOM TOOTH", id: "17Jjw1EQS0NcGMdCojQWSmcXPVV2IqbBh", de: 5, foto: 6 },
  "palco-samantha-cooper": { titulo: "Samantha Cooper - CURSED BLESSED", id: "1XAKpDanA9fkWh2Odms5q-651QWb2eaDo", de: 179, foto: 4.5, planos: [{ aos: 7.4, de: 58.8 }] },
  "palco-eduarda-papper": { titulo: "Eduarda Papper - Theatrical", id: "11C5vXnfegVUKH2g4djTYm9hncZi2vhRj", de: 41, foto: 3.6, planos: [
    { aos: 1.93, de: 18.7 }, { aos: 2.84, de: 30.6 }, { aos: 4.5, de: 45.5 }, { aos: 6.88, de: 57.9 }, { aos: 8.85, de: 25.63 }, { aos: 10.43, de: 53.2 },
  ] },
};

/** O pedaço do clipe que toca nesta categoria. */
export const trechoDe = (categoria: string, clipe: string): string =>
  Object.keys(TRECHOS).find((n) => TRECHOS[n]!.clipe === clipe && TRECHOS[n]!.categoria === categoria) ?? clipe;

/** Em que ordem os clipes de cada artista entram, categoria a categoria. */
export const ARTISTAS: Record<string, string[]> = {
  TED: ["ted-capital", "ted-simulacra", "ted-the-protagonist", "ted-prize-of-the-year"],
  "Paul Carter": ["paul-carter-end-of-an-era", "paul-carter-directors-cut", "paul-carter-lions-den"],
  // Sem "THE FAME": nele o Paul Carter aparece mais que ela, e aqui o prêmio é dela.
  Raven: ["raven-lucky-strike", "raven-relic", "raven-black-canary", "raven-relic"],
  Marco: ["marco-home", "marco-haunting"],
  Angela: ["angela-jukebox-lover", "angela-hot-girls-can-cry", "angela-turn-it-louder"],
  EVA: ["eva-breaking-frame", "eva-hot-lens-70mm", "eva-adrenaline-rush"],
  Rayna: ["rayna-girls-night-out", "rayna-boys", "rayna-until-dawn"],
  "Rose Thompson": ["rose-thompson-showstopper", "rose-thompson-marilyn-monroe"],
  Dagny: ["dagny-karma"],
  "Alexxa Hills": ["alexxa-hills-villain", "alexxa-hills-deal-with-it"],
  SA5M: ["sa5m-capitalism", "sa5m-bimbofication"],
  Kyeh: ["kyeh-obsessor", "kyeh-kdla"],
  "Max Gorghan": ["max-gorghan-follia"],
  Loreena: ["loreena-el-nino"],
  "Cowboy Fresh": ["cowboy-fresh-el-baile-de-los-muertos"],
  Hyun: ["hyun-backstreetboy"],
  Brida: ["brida-bastarda"],
  "Hayley Wonderwall": ["hayley-wonderwall-beautiful-distortion"],
  "Amanda Brokne": ["amanda-brokne-lighthouse"],
};

/** Escolhido à mão: álbum que contou na categoria, ou clipe que ainda não apareceu naquele lado do ano. */
const NA_CATEGORIA: Record<string, Record<string, string>> = {
  "Rainha do Billboard 200": { Rayna: "rayna-until-dawn", Marco: "marco-haunting", "Paul Carter": "paul-carter-lions-den" },
  "Icon do Lado A": { Angela: "angela-turn-it-louder" },
  "Icon do Lado B": { "Alexxa Hills": "alexxa-hills-villain", Marco: "marco-housewarm", TED: "ted-nostalgic-traveller", "Samantha Cooper": "samantha-cooper-fucked-up", Rayna: "rayna-who-would-i-be-without-you" },
  "No Repeat do Lado B": { "TED - Solivagant: The Next Route": "ted-the-protagonist" },
};

/** O nome da obra sem participação, versão nem caixa: só para achar o clipe. */
export const chave = (t: string) => t.toLowerCase().replace(/\s*[([].*$/, "").replace(/\s+(feat\.|ft\.).*$/, "").trim();

/** O clipe de um colocado, ou nada: aí a peça usa a carta do artista. */
export function clipeDe(categoria: string, rotulo: string): string | undefined {
  const nomes = Object.keys(CLIPES);
  const marcado = NA_CATEGORIA[categoria]?.[rotulo];
  if (marcado) return marcado;
  if (/Álbum|No Repeat/.test(categoria) && rotulo.includes(" - ")) return nomes.find((n) => CLIPES[n]!.album === rotulo);
  if (rotulo.includes(" - ")) return nomes.find((n) => chave(CLIPES[n]!.titulo) === chave(rotulo));
  const lista = ARTISTAS[rotulo];
  const vez = PODIOS.filter((c) => c.recortes[0]?.itens.some((i) => i.rotulo === rotulo)).findIndex((c) => c.categoria === categoria);
  return lista?.[Math.max(0, vez) % lista.length];
}

/** Quanto o trecho dura: quem abre alguma categoria em 1º precisa dos 30 s. */
export function duraDoClipe(nome: string): number {
  if (PALCO[nome] || TRECHOS[nome]?.categoria === "Performance") return 12;
  const lidera = PODIOS.some((c) =>
    c.recortes.some((r) => {
      // Dos lados do ano e das extras só o Geral vira vídeo.
      if ((c.categoria.includes(" do Lado ") || PODIOS.indexOf(c) >= 49) && r.recorte !== "Geral") return false;
      const clipe = r.itens[0] && clipeDe(c.categoria, r.itens[0].rotulo);
      return clipe && trechoDe(c.categoria, clipe) === nome;
    }),
  );
  return lidera ? 30 : 10;
}
