// "Espera, mas não pra sempre."
//
// POR QUE EXISTE (dono, 09/12 19:31: "continua sem audiooooo. e quando carregou, demorou"): a página do tópico do
// Fórum ficou presa esperando uma leitura da planilha que servia só pra ENFEITE (decidir se dava pra marcar a lista
// de comentários como completa). A música em si — título, capa, áudio, letra — já estava toda no D1, pronta. Uma
// espera sem prazo transformou um detalhe opcional em pane da tela inteira.
//
// A regra que nasceu daí: no caminho de um pedido, tudo que NÃO é o conteúdo essencial espera com prazo e tem uma
// resposta padrão (sempre a conservadora) pra quando o prazo vence. O trabalho que ficou pendurado é abandonado —
// o Worker descarta a promessa quando a resposta sai.
export async function comPrazo<T>(promessa: Promise<T>, ms: number, padrao: T): Promise<T> {
  let marcador: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promessa.catch(() => padrao),
      new Promise<T>((ok) => {
        marcador = setTimeout(() => ok(padrao), ms);
      }),
    ]);
  } finally {
    if (marcador) clearTimeout(marcador);
  }
}
