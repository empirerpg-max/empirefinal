// Esqueleto de TELA do Beta (fase D, Task 12): o que aparece enquanto o pedaço
// (`lazy`) da tela ainda está chegando.
//
// Por que existe: todas essas telas tinham `<Suspense fallback={<main className="min-h-[50vh]" />}>`
// — uma caixa VAZIA. Com o servidor lento (ou a rede ruim), o resultado medido era
// miolo branco por ~1 s: aos 700 ms o `<main>` não tinha nem esqueleto nem texto
// (`scripts/navegador/percepcao-d.mjs`). Esqueleto no lugar da caixa vazia é o que a
// Task 12 pede, e o roteiro reprova quem voltar a ficar branco.
//
// Precisa ser EAGER (nada de `lazy` aqui dentro, nenhum import de peça do Catálogo):
// é justamente o que desenha antes de o pedaço da tela existir. Por isso é só `div`
// com tokens de cor — nada de ícone de biblioteca, nada de hook.
//
// Movimento: `animate-pulse` do Tailwind, igual aos esqueletos que já existem
// (`EsqueletoLinhas`/`EsqueletoGrade` em Catalogo/beta/pecas.tsx). "Reduzir
// movimento" é respeitado pelo próprio Tailwind (`motion-reduce:animate-none`).
export function EsqueletoTela({
  forma = "lista",
  abas = true,
  n = 6,
  raiz = "main",
}: {
  /** `lista`: linhas (Fórum, Biblioteca, Meus lançamentos). `grade`: pôsteres/capas (Início do Catálogo, gênero). */
  forma?: "lista" | "grade";
  /** Fileira de abas/filtros no topo (quase toda tela do Beta tem uma). */
  abas?: boolean;
  /** Quantos itens. */
  n?: number;
  /** `div` para o esqueleto que fica DENTRO de uma tela que já tem `<main>` (Suspense de segundo nível: `<main>` dentro de `<main>` é HTML inválido). */
  raiz?: "main" | "div";
}) {
  const bloco = "animate-pulse motion-reduce:animate-none bg-superficie-1";
  const Raiz = raiz;
  return (
    <Raiz aria-hidden="true" data-estado="carregando" className="min-h-[50vh] pt-4">
      {abas ? (
        <div className="mb-4 flex gap-2 px-4">
          {[64, 88, 72, 96].map((w, i) => (
            <div key={i} className={`h-9 shrink-0 rounded-full ${bloco}`} style={{ width: w }} />
          ))}
        </div>
      ) : null}
      {forma === "grade" ? (
        <div className="mx-4 grid grid-cols-2 gap-4">
          {Array.from({ length: n }, (_, i) => (
            <div key={i} className={`aspect-square rounded-[18px] ${bloco}`} />
          ))}
        </div>
      ) : (
        <div className="mx-4 space-y-2">
          {Array.from({ length: n }, (_, i) => (
            <div key={i} className={`h-16 rounded-2xl ${bloco}`} />
          ))}
        </div>
      )}
    </Raiz>
  );
}
