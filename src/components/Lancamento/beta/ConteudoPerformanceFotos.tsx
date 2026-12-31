// O texto de um lançamento "Performance em fotos", no corpo do tópico: parágrafos de verdade,
// ajustados à esquerda (pedido do dono: "a linha tem parágrafo, é ajustada à esquerda").
//
// O texto vem da coluna Descrição ("Music Videos"!I) e tem pelo menos 5 parágrafos — a trava está
// em src/lib/lancamento/performanceFotos.ts, conferida na tela e no servidor.

export function ConteudoPerformanceFotos({ texto }: { texto: string }) {
  const paragrafos = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (paragrafos.length === 0) return null;

  return (
    <section data-peca="texto-performance" className="mt-4 rounded-2xl bg-superficie-1 px-4 py-3.5">
      <div className="space-y-3">
        {paragrafos.map((p, i) => (
          <p key={i} className="text-left text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere]">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
