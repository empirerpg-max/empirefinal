// Fase 8, entrega 1: a tela "Nova música" do Beta — destino do item "Nova música" do menu
// Criar da casca (`/empire-play/gestao?tab=musica`).
//
// Por que existe: até 15/12 esse item do Criar caía na Gestão de hoje
// (`components/EmpirePlay/Gestao.tsx`), que no modo CLARO fica ilegível — título branco em
// fundo branco, campo cinza com texto branco dentro. Ver
// `docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md`.
//
// Os mesmos campos, a mesma ordem e as mesmas regras da tela de hoje; o que muda é a roupa.
// As regras de jogo moram em `src/lib/gestao/novaMusica.ts`, testadas e com catraca de
// fidelidade contra a tela de hoje — esta tela não decide nada sozinha.
//
// A tela de hoje NÃO pode ser editada (catraca `original-intocado`): a versão anterior
// continua no ar e continua vendo ela, intacta.
import { Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";

/** As cinco seções do desenho, na ordem da tela de hoje. */
const SECOES = ["O lançamento", "No chart", "Quem participa", "Arquivos", "Extras"] as const;

export function TelaNovaMusica({ artistaInicial }: { artistaInicial?: string }) {
  void artistaInicial; // usado a partir da seção "O lançamento" (Tarefa 4)
  return (
    <div data-tela="nova-musica" className="pb-24">
      <TituloTela>Nova música</TituloTela>
      {SECOES.map((titulo) => (
        <Secao key={titulo} titulo={titulo}>
          <div className="mx-4 min-w-0 rounded-2xl bg-superficie-1 px-4 py-3 text-[13px] text-texto-secundario">
            Em construção.
          </div>
        </Secao>
      ))}
    </div>
  );
}
