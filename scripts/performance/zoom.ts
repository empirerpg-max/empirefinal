// A rampa de zoom que as duas pecas usam.
//
// Vivia dentro de annibal/telao.ts, onde nao e assunto do telao, e a outra
// peca nao tinha como usa-la sem copiar. Copia foi o que ja custou caro aqui:
// um rename deixou o CLI de uma peca quebrado enquanto a outra seguia verde.

/** Quanto a imagem cresce no pico da rampa. 6% disfarca o reuso sem deformar. */
export const ZOOM_MAX = 1.06;

/**
 * De quanto para quanto, pelo indice do corte: o sentido alterna, senao todo
 * corte abre do mesmo jeito e a peca inteira pulsa igual.
 */
export function zoomDe(k: number, max = ZOOM_MAX): [number, number] {
  return k % 2 === 0 ? [1, max] : [max, 1];
}

/**
 * O filtro que anima o enquadramento ao longo de um corte de `dur` segundos.
 *
 * Tem de ser um `scale` com eval=frame, nao um `crop` com a rampa em w/h:
 * `crop` avalia w e h UMA VEZ, na configuracao do filtro — so x e y sao por
 * quadro. A primeira versao escrevia a rampa em w/h e entregava um recorte
 * FIXO de 6% nos cortes pares e nenhum nos impares, o que nao e zoom, e um
 * salto de enquadramento entre cortes. Contar os quadros de saida nao via a
 * diferenca; so `ffmpeg -v verbose`, que imprime o tamanho de cada filtro.
 * Aqui a imagem cresce por quadro e o crop central devolve o quadro cheio.
 */
export function rampaZoom(dur: number, k = 0, max = ZOOM_MAX): string {
  const [de, para] = zoomDe(k, max);
  const z = `(${de.toFixed(3)}+(${para.toFixed(3)}-${de.toFixed(3)})*min(t/${dur.toFixed(3)}\\,1))`;
  return (
    `scale=w='ceil(1920*${z}/2)*2':h=-2:eval=frame:in_range=tv:out_range=tv,` +
    `crop=1920:1080:(iw-1920)/2:(ih-1080)/2,setsar=1`
  );
}
