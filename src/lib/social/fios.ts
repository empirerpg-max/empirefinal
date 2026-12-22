// Fios de comentários: cada resposta fica dentro do comentário que abriu a conversa (um nível só, como no
// Instagram). Resposta a uma resposta sobe até a raiz. Sem o comentário respondido na lista (apagado, oculto
// ou ainda não liberado), a resposta aparece solta, no lugar dela.
export type ComFio = { id?: string; respA?: string };

export function montarFios<T extends ComFio>(lista: T[]): { c: T; respostas: T[] }[] {
  const porId = new Map<string, T>();
  for (const c of lista) if (c.id) porId.set(c.id, c);
  const raizDe = (c: T): T => {
    let atual = c;
    const vistos = new Set<T>();
    while (atual.respA && porId.has(atual.respA) && !vistos.has(atual)) {
      vistos.add(atual);
      atual = porId.get(atual.respA)!;
    }
    return atual;
  };
  const fios = new Map<T, { c: T; respostas: T[] }>();
  const ordem: { c: T; respostas: T[] }[] = [];
  for (const c of lista) {
    const raiz = raizDe(c);
    if (raiz === c) {
      if (!fios.has(c)) {
        const f = { c, respostas: [] as T[] };
        fios.set(c, f);
        ordem.push(f);
      }
      continue;
    }
    let f = fios.get(raiz);
    if (!f) {
      f = { c: raiz, respostas: [] };
      fios.set(raiz, f);
      ordem.push(f);
    }
    f.respostas.push(c);
  }
  return ordem;
}
