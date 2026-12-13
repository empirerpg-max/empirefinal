// EXCEÇÃO NOMEADA `tokens-de-cor` (fase 5, Modo claro): o app novo escreve a cor em token
// (`border-linha`) onde a versão anterior escrevia a classe crua do Tailwind (`border-white/10`).
// São 3.991 trocas em 145 arquivos, e o PIXEL é idêntico — provado pelo próprio anterior-igual,
// que depois desta tradução acusa 0 px diferente nas 8 combinações. O que muda é só o NOME da
// classe no HTML.
//
// Sem isto o anterior-igual acusaria diferença de HTML em toda rota, para sempre, e deixaria de
// avisar sobre as mudanças que importam. Então aqui o mesmo mapa é aplicado aos DOIS lados: o
// lado antigo passa a falar em token, o lado novo já fala, e o resto do HTML segue comparado
// byte a byte. Aplicar aos dois lados (e não traduzir o novo de volta para o cru) é a lição da
// `ganchos-r24`: uma base que JÁ tenha os tokens continua batendo.
//
// A fase 6 remove a exceção quando a versão anterior deixar de ser comparada.
import { MAPA, RENOMES } from "../mapa-cores.mjs";

// Variantes do Tailwind (`hover:`, `md:`, `[&>*]:`) vêm antes da classe e ficam como estão.
const CLASSE = /[^\s"'`<>]+/g;

/** Troca classe crua por token no HTML inteiro, em palavra inteira. Devolve o HTML e quantas trocou. */
export function tokenizarCores(html) {
  let n = 0;
  const saida = html.replace(CLASSE, (palavra) => {
    const corte = palavra.lastIndexOf(":");
    const prefixo = palavra.slice(0, corte + 1);
    let nucleo = palavra.slice(corte + 1);
    const bang = nucleo.startsWith("!") ? "!" : "";
    if (bang) nucleo = nucleo.slice(1);
    // Duas passadas, nesta ordem: MAPA (classe crua -> token) e depois RENOMES (token novo da
    // fase 5 -> a classe que ele substituiu). A segunda é muitos-para-um de propósito: o lado
    // antigo e o novo caem no mesmo texto mesmo quando o claro pediu uma cor diferente.
    let novo = Object.hasOwn(MAPA, nucleo) ? MAPA[nucleo] : nucleo;
    if (Object.hasOwn(RENOMES, novo)) novo = RENOMES[novo];
    if (novo === nucleo) return palavra;
    n++;
    return prefixo + bang + novo;
  });
  return { html: saida, n };
}
