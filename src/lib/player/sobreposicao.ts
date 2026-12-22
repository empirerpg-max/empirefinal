// Onde o player do Beta fica quando há uma TELA CHEIA aberta por cima do app.
//
// POR QUE EXISTE (relato do dono, 09/12: "cadê o botão de pause dentro da própria página?"):
// o mini player do Beta fica em z-55 e o "Tocando agora" em z-90; as telas cheias do Beta
// (página de lançamento, playlist, vitrine de clipes) são `fixed inset-0` em z-140 com fundo
// OPACO. Ou seja: com uma dessas aberta, o player inteiro — pause incluído — fica coberto, e
// só reaparece quando a pessoa sai da tela. Não era o player sumindo; era a tela por cima.
//
// Subir o z sozinho não resolve: o mini fica `var(--casca-baixo)` acima do fundo porque está
// apoiado na barra de abas, e a tela cheia ESCONDE essa barra — o mini ficaria flutuando no
// meio do nada, 80 px do chão. Então, sobre tela cheia, ele desce pro rodapé.
//
// Os números saem da escala já usada no app: tela cheia 140, editor 150, modais 200, folhas e
// ActionSheet 300. O player sobre tela cheia tem de ficar ACIMA de 140 e ABAIXO de 150, pra
// uma folha ou um ActionSheet continuarem cobrindo ele como hoje.
/** Camada das TELAS CHEIAS do Beta (páginas `fixed inset-0` com fundo opaco). É esta a faixa
 *  que cobre o player, e é por ela que a checagem estática procura telas novas. */
export const Z_TELA_CHEIA = 140;

export const Z_MINI_PADRAO = 55;
export const Z_EXPANDIDO_PADRAO = 90;
/** O vídeo do YouTube fica logo acima do "Tocando agora" (ele aparece num recorte da tela). */
export const Z_VIDEO_PADRAO = 91;

export const Z_MINI_SOBRE_TELA_CHEIA = 145;
export const Z_EXPANDIDO_SOBRE_TELA_CHEIA = 146;
export const Z_VIDEO_SOBRE_TELA_CHEIA = 147;

/** Folga entre o mini e o rodapé quando não há barra de abas pra se apoiar. */
export const FOLGA_RODAPE_PX = 8;

export interface PosicaoMini {
  /** Valor de `bottom` em CSS. */
  bottom: string;
  zIndex: number;
}

/**
 * `bottom` e `z` do mini player.
 * - `barra` (computador): ocupa o rodapé inteiro; tela cheia só muda o z.
 * - celular/tablet: flutuante, apoiado na barra de abas — sobre tela cheia desce pro rodapé.
 */
export function posicaoMiniPlayer(e: {
  barra: boolean;
  sobreAbas: boolean;
  sobreTelaCheia: boolean;
}): PosicaoMini {
  const zIndex = e.sobreTelaCheia ? Z_MINI_SOBRE_TELA_CHEIA : Z_MINI_PADRAO;
  if (e.barra) return { bottom: "0", zIndex };
  // Sem barra de abas embaixo (tela cheia), o apoio é o próprio rodapé seguro do aparelho.
  if (e.sobreTelaCheia) return { bottom: `calc(env(safe-area-inset-bottom, 0px) + ${FOLGA_RODAPE_PX}px)`, zIndex };
  return { bottom: e.sobreAbas ? "calc(var(--casca-baixo) + 6px)" : "var(--casca-baixo)", zIndex };
}

export const zExpandido = (sobreTelaCheia: boolean) =>
  sobreTelaCheia ? Z_EXPANDIDO_SOBRE_TELA_CHEIA : Z_EXPANDIDO_PADRAO;

export const zVideoDoPlayer = (sobreTelaCheia: boolean) =>
  sobreTelaCheia ? Z_VIDEO_SOBRE_TELA_CHEIA : Z_VIDEO_PADRAO;

/** Espaço que a tela cheia precisa deixar embaixo pra não ficar conteúdo sob o mini. */
export const espacoParaMiniPx = (alturaMiniPx: number) => alturaMiniPx + FOLGA_RODAPE_PX * 2;
