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
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Folha } from "@/components/Beta/Folha";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { BOTAO_PRI, BOTAO_SEC, AREA_EDITOR, CAMPO_EDITOR, Grupo, LinhaCampo, Secao } from "@/components/Lancamento/beta/PecasEditor";
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { AlertTriangle, CheckCircle2, ImageIcon, Link2, Plus, Repeat2, Sparkles, Trash2, type LucideIcon } from "lucide-react";
import { ArtistaParticipanteInput } from "@/components/EmpirePlay/ArtistaParticipanteInput";
import { ExtraMaterialEditor } from "@/components/EmpirePlay/ExtraMaterial";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { LoadErrorState } from "@/components/LoadErrorState";
import { rotuloFoco } from "@/lib/focoMusica";
import { OPCOES_CHART, TIPOS_MUSICA, TIPOS_SINGLE, exigeFoco } from "@/lib/gestao/novaMusica";
import { MAX_PARTICIPANTES, useNovaMusica } from "./useNovaMusica";

type Qual = "artista" | "single" | "musica" | "data" | "foco" | "referencia" | null;

/** Ícone de cada opção de chart, os mesmos da tela de hoje. */
const ICONES_CHART: Record<string, LucideIcon> = { a: Sparkles, b: Repeat2, c: Link2 };

const PERGUNTA_REFERENCIA: Record<string, string> = {
  [OPCOES_CHART[1].value]: "Qual música você quer substituir?",
  [OPCOES_CHART[2].value]: "A qual música lançada os comentários devem valer?",
};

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

/**
 * Um campo de participante. `ArtistaParticipanteInput` (da tela de hoje, importado sem
 * alteração) não aceita `aria-label`; o nome acessível entra direto no <input> dele.
 */
function CampoParticipante({ numero, valor, extras, aoMudar }: { numero: number; valor: string; extras: string[]; aoMudar: (v: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  const nome = `Artista participante #${numero}`;
  useEffect(() => {
    raiz.current?.querySelector("input")?.setAttribute("aria-label", nome);
  });
  return (
    <div ref={raiz} className="min-w-0 flex-1">
      <ArtistaParticipanteInput value={valor} onChange={aoMudar} placeholder={nome} extras={extras} className={CAMPO_EDITOR} />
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
  const [busca, setBusca] = useState("");
  const pergunta = PERGUNTA_REFERENCIA[e.opcaoChart] ?? "";
  const q = busca.trim().toLowerCase();
  const achadas = e.catalogo
    .filter((s) => !q || s.title?.toLowerCase().includes(q) || s.artist?.toLowerCase().includes(q))
    .slice(0, 20);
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

      <Secao titulo="No chart">
        <div className="mx-4 min-w-0 space-y-3">
          <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Objetivo no Chart</span>
          <div className="grid min-w-0 grid-cols-1 gap-2">
            {OPCOES_CHART.map((op) => {
              const Icone = ICONES_CHART[op.key];
              const ativo = e.opcaoChart === op.value;
              return (
                <button
                  key={op.key}
                  type="button"
                  data-cartao-chart={op.key}
                  aria-pressed={ativo}
                  onClick={() => e.setOpcaoChart(op.value)}
                  className={`flex min-w-0 flex-col gap-2 rounded-2xl px-4 py-3 text-left ${ativo ? "bg-destaque text-background" : "bg-superficie-1 text-foreground"}`}
                >
                  <Icone className="size-5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words text-[12px] font-black uppercase tracking-wide">{op.title}</span>
                  <span className={`min-w-0 break-words text-[11.5px] leading-relaxed ${ativo ? "" : "text-texto-secundario"}`}>{op.desc}</span>
                </button>
              );
            })}
          </div>

          {e.duplicata && (
            // Âmbar como na tela de hoje: um aviso tem de PARECER um aviso. Só o fundo, a borda
            // e o ícone usam âmbar; o texto fica em `text-foreground`, que passa AA nos dois
            // temas (os tons de texto âmbar da tela de hoje foram escolhidos só para o escuro).
            <div role="status" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha-ambar-500-30 bg-fundo-ambar-500-10 px-4 py-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-ambar-400" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="break-words text-[12.5px] leading-relaxed text-foreground">
                  Encontramos uma música parecida no seu catálogo:{" "}
                  <span className="font-black">{e.duplicata.artist} - {e.duplicata.title}</span>
                  . Tem certeza que esse é um lançamento <span className="font-black">novo</span>? Se não for, use
                  "Substituir Existente" pra não duplicar a música no chart.
                </p>
                {/* Sem `truncate` de propósito: a frase INTEIRA é a ação ("é pra substituir
                    essa música"); cortada em "substituir ess..." o botão deixa de dizer o que
                    faz. É um bloco de largura inteira, não uma pílula numa fileira, então pode
                    crescer em altura. */}
                <button
                  type="button"
                  onClick={() => {
                    e.setOpcaoChart(OPCOES_CHART[1].value);
                    e.setReferencia(e.duplicata);
                  }}
                  className={`${BOTAO_SEC} h-auto max-w-full whitespace-normal py-2 text-left`}
                >
                  <Repeat2 className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">Na verdade, é pra substituir essa música</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3">
          <Grupo>
            {exigeFoco(e.opcaoChart) ? (
              <LinhaCampo
                rotulo="Foco do lançamento"
                valor={e.foco ? rotuloFoco(e.foco) : "escolher"}
                acao={botao("foco", "foco do lançamento")}
              />
            ) : (
              <LinhaCampo
                rotulo={PERGUNTA_REFERENCIA[e.opcaoChart]}
                valor={e.referencia ? `${e.referencia.artist} - ${e.referencia.title}` : "escolher"}
                acao={
                  <button
                    type="button"
                    aria-label={e.referencia ? "Trocar música" : "Escolher música"}
                    onClick={() => setAberto("referencia")}
                    className={BOTAO_SEC}
                  >
                    <span className="min-w-0 truncate">{e.referencia ? "Trocar" : "Escolher"}</span>
                  </button>
                }
              />
            )}
          </Grupo>
        </div>
      </Secao>

      <Secao titulo="Quem participa">
        <div className="mx-4 min-w-0 space-y-3">
          <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
            Participantes (Feat / Artistas 2 a 6)
          </span>
          {e.participantes.map((p, i) => (
            <div key={i} className="flex min-w-0 items-center gap-2">
              <CampoParticipante numero={i + 2} valor={p} extras={e.artistasConhecidos} aoMudar={(v) => e.trocarParticipante(i, v)} />
              {e.participantes.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remover artista participante #${i + 2}`}
                  onClick={() => e.tirarParticipante(i)}
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                >
                  <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {e.participantes.length < MAX_PARTICIPANTES && (
            <button type="button" onClick={e.adicionarParticipante} className={`${BOTAO_SEC} max-w-full`}>
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">Adicionar participante</span>
            </button>
          )}
        </div>
      </Secao>

      <Secao titulo="Arquivos">
        <div className="mx-4 min-w-0 space-y-4">
          <div className="min-w-0 space-y-2">
            {/* A tela de hoje rotula este bloco ("Capa do Lançamento"); sem o rótulo, a
                miniatura e o botão ficam soltos e nada diz de que imagem se trata. */}
            <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Capa do lançamento
            </span>
            <div className="flex min-w-0 items-center gap-3">
              {e.previaCapa ? (
                <img src={e.previaCapa} alt="Capa escolhida" className="size-16 shrink-0 rounded-xl border border-linha object-cover" />
              ) : (
                <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-linha bg-superficie-1 text-texto-secundario">
                  <ImageIcon className="size-6 shrink-0" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <input
                  id="nova-musica-capa"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    if (f) e.porCapa(f);
                    // Zera para a pessoa poder escolher O MESMO arquivo de novo depois de trocar.
                    ev.target.value = "";
                  }}
                />
                <label htmlFor="nova-musica-capa" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                  <span className="min-w-0 truncate">Selecionar a capa</span>
                </label>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="nova-musica-link" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Áudio: link do YouTube ou Drive (opcional)
            </label>
            <input
              id="nova-musica-link"
              type="text"
              value={e.linkMedia}
              onChange={(ev) => e.setLinkMedia(ev.target.value)}
              placeholder="Cole o Link (YouTube, Google Drive, MP3 URL) ou selecione abaixo"
              className={CAMPO_EDITOR}
            />
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                id="nova-musica-audio"
                type="file"
                accept="audio/*,video/*"
                className="sr-only"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) e.porMedia(f);
                  ev.target.value = "";
                }}
              />
              <label htmlFor="nova-musica-audio" className={`${BOTAO_SEC} max-w-full cursor-pointer`}>
                <span className="min-w-0 truncate">Selecionar o arquivo de áudio</span>
              </label>
            </div>
            {e.media && (
              <div className="flex min-w-0 items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] text-texto-secundario">Selecionado: {e.media.name}</p>
                <button
                  type="button"
                  aria-label="Tirar o arquivo de áudio"
                  onClick={() => e.porMedia(null)}
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 text-texto-perigo"
                >
                  <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <FaixaEnvio envio={e.envio} />

          {e.erroEnvio && (
            <div role="alert" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-perigo" aria-hidden="true" />
              <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.erroEnvio}</p>
            </div>
          )}
        </div>
      </Secao>

      <Secao titulo="Extras">
        <div className="mx-4 min-w-0 space-y-4">
          <div className="min-w-0 space-y-2">
            <label htmlFor="nova-musica-letra" className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Letra da música (opcional)
            </label>
            <textarea
              id="nova-musica-letra"
              rows={4}
              value={e.letra}
              onChange={(ev) => e.setLetra(ev.target.value)}
              placeholder="Cole aqui a letra completa da música..."
              className={AREA_EDITOR}
            />
          </div>
          <div className="min-w-0 space-y-2">
            <span className="block text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
              Botões do tópico (opcional)
            </span>
            <ExtraMaterialEditor
              value={e.extra}
              onChange={e.setExtra}
              folderType="materiaisMusica"
              contexto={`${e.artista} ${e.titulo}`.trim()}
            />
          </div>
        </div>
      </Secao>

      <div className="mx-4 mt-6 min-w-0 space-y-3">
        {e.erro && (
          <div role="alert" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-texto-perigo" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.erro}</p>
          </div>
        )}
        {e.sucesso && (
          <div role="status" className="flex min-w-0 items-start gap-3 rounded-2xl border border-linha bg-superficie-1 px-4 py-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-destaque" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-foreground">{e.sucesso}</p>
          </div>
        )}
        <button type="button" disabled={e.enviando} onClick={e.pedirConfirmacao} className={`${BOTAO_PRI} w-full min-w-0 disabled:opacity-60`}>
          <span className="min-w-0 truncate">{e.enviando ? "Publicando…" : "Publicar"}</span>
        </button>
      </div>

      <Folha aberto={e.resumo !== null} titulo="Confirmar publicação" aoFechar={e.fecharResumo} movimento="beta">
        {(fechar) => (
          <div data-folha="confirmar" className="space-y-4">
            <dl className="space-y-3">
              {(e.resumo ?? []).map((l) => (
                <div key={l.label} className="min-w-0">
                  <dt className="text-[12px] text-texto-secundario">{l.label}</dt>
                  <dd className="break-words text-[14px] font-bold text-foreground">{l.valor}</dd>
                </div>
              ))}
            </dl>
            <div className="flex min-w-0 flex-col gap-2">
              <button type="button" disabled={e.enviando} onClick={() => void e.publicar()} className={`${BOTAO_PRI} w-full min-w-0`}>
                <span className="min-w-0 truncate">Publicar agora</span>
              </button>
              <button type="button" onClick={() => fechar()} className={`${BOTAO_SEC} w-full min-w-0`}>
                <span className="min-w-0 truncate">Voltar e revisar</span>
              </button>
            </div>
          </div>
        )}
      </Folha>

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

      <Folha aberto={aberto === "foco"} titulo="Foco do lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="foco" className="space-y-3">
            <FocoSelect
              value={e.foco}
              onChange={e.setFoco}
              obrigatorio
              className={CAMPO_EDITOR}
            />
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full min-w-0`}>
              <span className="min-w-0 truncate">Pronto</span>
            </button>
          </div>
        )}
      </Folha>

      <Folha
        aberto={aberto === "referencia" && pergunta !== ""}
        titulo={pergunta || "Música de referência"}
        aoFechar={() => { setAberto(null); setBusca(""); }}
        movimento="beta"
      >
        {(fechar) => (
          <div data-folha="referencia" className="space-y-3">
            <input
              type="text"
              aria-label="Buscar música"
              value={busca}
              onChange={(ev) => setBusca(ev.target.value)}
              placeholder="Busque pelo título ou artista..."
              className={CAMPO_EDITOR}
            />
            {e.erroCatalogo ? (
              <LoadErrorState compacto onRetry={e.recarregarCatalogo} />
            ) : e.carregandoCatalogo ? (
              <p className="px-1 text-[13px] text-texto-secundario">Carregando…</p>
            ) : achadas.length === 0 ? (
              <p className="px-1 text-[13px] italic text-texto-secundario">Nenhuma música encontrada.</p>
            ) : (
              <div className="space-y-2">
                {achadas.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-musica={s.id}
                    onClick={() => { e.setReferencia(s); setBusca(""); fechar(); }}
                    className="flex min-h-11 w-full min-w-0 items-center rounded-xl bg-folha-2 px-4 text-left text-[14px] text-foreground"
                  >
                    <span className="min-w-0 truncate"><b>{s.artist}</b> - {s.title}</span>
                  </button>
                ))}
              </div>
            )}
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
