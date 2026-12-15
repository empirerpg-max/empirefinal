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
import { useState, type ReactNode } from "react";
import { Folha } from "@/components/Beta/Folha";
import { BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { TIPOS_MUSICA, TIPOS_SINGLE } from "@/lib/gestao/novaMusica";
import { useNovaMusica } from "./useNovaMusica";

/** Seções que ainda não têm campo (tarefas 5 a 9 do plano). */
const SECOES_PENDENTES = ["No chart", "Quem participa", "Arquivos", "Extras"] as const;

type Qual = "artista" | "single" | "musica" | "data" | null;

/** Lista de opções numa folha: uma escolha fecha e grava. */
function ListaOpcoes({ opcoes, atual, aoEscolher }: { opcoes: string[]; atual: string; aoEscolher: (v: string) => void }) {
  return (
    <div className="space-y-2">
      {opcoes.map((o) => (
        <button
          key={o}
          type="button"
          data-opcao={o}
          aria-pressed={o === atual}
          onClick={() => aoEscolher(o)}
          className={`flex min-h-11 w-full min-w-0 items-center rounded-xl px-4 text-left text-[14px] font-bold ${o === atual ? "bg-destaque text-background" : "bg-folha-2 text-foreground"}`}
        >
          <span className="min-w-0 truncate">{o}</span>
        </button>
      ))}
    </div>
  );
}

export function TelaNovaMusica({ artistaInicial }: { artistaInicial?: string }) {
  const e = useNovaMusica(artistaInicial);
  const [aberto, setAberto] = useState<Qual>(null);
  const botao = (qual: Exclude<Qual, null>, nome: string): ReactNode => (
    <button type="button" aria-label={`Editar ${nome}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="min-w-0 truncate">Editar</span>
    </button>
  );
  const semVinculo = !e.carregandoPerfil && e.artistasDoJogador.length === 0;

  return (
    <div data-tela="nova-musica" className="pb-24">
      <TituloTela>Nova música</TituloTela>

      <Secao titulo="O lançamento">
        <Grupo>
          {semVinculo ? (
            <div className="min-w-0 px-4 py-2">
              <label htmlFor="nova-musica-artista" className="block text-[12px] text-texto-secundario">Artista responsável</label>
              <input
                id="nova-musica-artista"
                type="text"
                aria-label="Artista responsável"
                value={e.artista}
                onChange={(ev) => e.setArtista(ev.target.value)}
                placeholder="Ex: Taylor Swift"
                className={`${CAMPO_EDITOR} mt-1`}
              />
            </div>
          ) : (
            <LinhaCampo
              rotulo="Artista responsável"
              valor={e.carregandoPerfil ? "Carregando…" : e.artista || "—"}
              acao={e.carregandoPerfil ? undefined : botao("artista", "artista responsável")}
            />
          )}
          <LinhaCampo rotulo="Tipo de single" valor={e.tipoSingle} acao={botao("single", "tipo de single")} />
          <LinhaCampo rotulo="Tipo de música" valor={e.tipoMusica} acao={botao("musica", "tipo de música")} />
          <LinhaCampo
            rotulo="Data real de lançamento"
            valor={e.dataAntiga ? e.dataAntiga.split("-").reverse().join("/") : "definir"}
            acao={botao("data", "data real de lançamento")}
          />
        </Grupo>

        <div className="mx-4 mt-3 min-w-0 space-y-2">
          <label htmlFor="nova-musica-titulo" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Título da música</label>
          <input
            id="nova-musica-titulo"
            type="text"
            aria-label="Título da música"
            value={e.titulo}
            onChange={(ev) => e.setTitulo(ev.target.value)}
            placeholder="Ex: Anti-Hero"
            className={CAMPO_EDITOR}
          />
          <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
            Só o nome da música — o artista já vem do campo acima e é adicionado automaticamente.
            <br />
            <span className="font-bold text-destaque">Certo:</span> "Anti-Hero"
            <span> → vira "Taylor Swift - Anti-Hero"</span>
            <br />
            <span className="font-bold text-destructive">Errado:</span> "Taylor Swift - Anti-Hero"
            <span> → duplica o nome do artista</span>
          </p>
        </div>
      </Secao>

      {SECOES_PENDENTES.map((titulo) => (
        <Secao key={titulo} titulo={titulo}>
          <div className="mx-4 min-w-0 rounded-2xl bg-superficie-1 px-4 py-3 text-[13px] text-texto-secundario">
            Em construção.
          </div>
        </Secao>
      ))}

      <Folha aberto={aberto === "artista"} titulo="Artista responsável" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="artista">
            <ListaOpcoes opcoes={e.artistasDoJogador} atual={e.artista} aoEscolher={(v) => { e.setArtista(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "single"} titulo="Tipo de single" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="single">
            <ListaOpcoes opcoes={TIPOS_SINGLE} atual={e.tipoSingle} aoEscolher={(v) => { e.setTipoSingle(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "musica"} titulo="Tipo de música" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="musica">
            <ListaOpcoes opcoes={TIPOS_MUSICA} atual={e.tipoMusica} aoEscolher={(v) => { e.setTipoMusica(v); fechar(); }} />
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "data"} titulo="Data real de lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="data" className="space-y-3">
            <input
              type="date"
              aria-label="Data real de lançamento"
              value={e.dataAntiga}
              onChange={(ev) => e.setDataAntiga(ev.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={CAMPO_EDITOR}
            />
            <p className="break-words text-[11px] leading-relaxed text-texto-secundario">
              A música entra nos charts já na semana correspondente a essa data (em vez de estrear na semana 1).
            </p>
            <div className="flex min-w-0 gap-2">
              {e.dataAntiga && (
                <button type="button" onClick={() => e.setDataAntiga("")} className={BOTAO_SEC}>
                  <span className="min-w-0 truncate">Limpar</span>
                </button>
              )}
              <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} min-w-0 flex-1`}>
                <span className="min-w-0 truncate">Pronto</span>
              </button>
            </div>
          </div>
        )}
      </Folha>
    </div>
  );
}
