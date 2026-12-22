// Editor de lançamento, bloco "campos" (Task 19): linhas com "Editar" como no protótipo. Título (ED-2), descrição do
// vídeo (ED-4) e foco da música (ED-8) gravam como o `EditModal` (título/descrição no `PUT /api/editar` de "Salvar
// alterações"; foco em `POST /api/musica-foco`). A data de lançamento só aparece (não existe rota para mudá-la hoje).
import { useState } from "react";
import { Folha } from "@/components/Beta/Folha";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { useIsAdmin } from "@/hooks/useJogador";
import { rotuloFoco } from "@/lib/focoMusica";
import { podeTrocarTitulo, textoPrazoTituloEncerrado } from "@/lib/lancamento/prazoTitulo";
import { MusicaVinculada } from "./EditorVideoMidia";
import { AREA_EDITOR, BOTAO_PRI, BOTAO_SEC, CAMPO_EDITOR, Grupo, LinhaCampo, Mensagem } from "./PecasEditor";
import type { EditorEstado } from "./useEditorLancamento";

type Qual = "titulo" | "descricao" | "foco" | null;

export function EditorCampos({ e }: { e: EditorEstado }) {
  const ehAdmin = useIsAdmin();
  const [aberto, setAberto] = useState<Qual>(null);
  const botao = (qual: Exclude<Qual, null>, nome: string) => (
    <button type="button" aria-label={`Editar ${nome}`} onClick={() => setAberto(qual)} className={BOTAO_SEC}>
      <span className="truncate">Editar</span>
    </button>
  );
  const musica = e.categoria === "musicas";
  const temFoco = musica && !!e.item.codigoUnico;
  const focoTravado = !!e.focoAtual && !ehAdmin;
  const data = e.item.dataLancamentoRaw?.trim();
  // Música: título só muda na primeira semana do lançamento (o servidor também barra).
  const tituloTravado = musica && !podeTrocarTitulo(data);
  return (
    <>
      <Grupo>
        <LinhaCampo
          inv="ED-2"
          rotulo="Título"
          valor={
            tituloTravado ? (
              <>
                {e.titulo || "—"}
                <small data-titulo-travado="" className="mt-0.5 block text-[12px] font-normal text-texto-secundario">{textoPrazoTituloEncerrado(data)}</small>
              </>
            ) : (
              e.titulo || "—"
            )
          }
          acao={tituloTravado ? undefined : botao("titulo", "título")}
        />
        {data && <LinhaCampo rotulo="Data de lançamento" valor={data} />}
        {e.categoria === "videos" && <LinhaCampo inv="ED-4" rotulo="Descrição" valor={e.descricao.trim() || "Sem descrição"} acao={botao("descricao", "descrição")} />}
        {e.categoria === "videos" && e.topicId && <MusicaVinculada e={e} />}
        {temFoco && (
          <LinhaCampo
            inv="ED-8"
            rotulo="Foco do lançamento"
            valor={e.carregandoFoco ? "Carregando foco…" : e.focoAtual ? rotuloFoco(e.focoAtual) : "Sem foco definido"}
            acao={e.carregandoFoco ? undefined : botao("foco", "foco do lançamento")}
          />
        )}
      </Grupo>

      <Folha aberto={aberto === "titulo"} titulo="Novo título" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="titulo" className="space-y-3">
            <input type="text" aria-label="Título do lançamento" value={e.titulo} onChange={(ev) => e.setTitulo(ev.target.value)} className={CAMPO_EDITOR} />
            {!e.titulo.trim() && <p role="alert" className="text-[13px] font-bold text-destructive">O título é obrigatório.</p>}
            <button type="button" disabled={!e.titulo.trim()} onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "descricao"} titulo="Nova descrição" aoFechar={() => setAberto(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="descricao" className="space-y-3">
            <textarea rows={4} aria-label="Descrição do lançamento" value={e.descricao} onChange={(ev) => e.setDescricao(ev.target.value)} placeholder="Descrição oficial do vídeo/clipe..." className={AREA_EDITOR} />
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>

      <Folha aberto={aberto === "foco"} titulo="Foco do lançamento" aoFechar={() => setAberto(null)} movimento="beta">
        {() => (
          <div data-folha="foco" className="space-y-3">
            {focoTravado ? (
              <div className="rounded-xl bg-folha-2 px-3 py-2.5">
                <p className="text-[14px] font-bold">{rotuloFoco(e.focoAtual!)}</p>
                <p className="text-[12px] text-texto-secundario">Para alterar, fale com a administração.</p>
              </div>
            ) : (
              <>
                <FocoSelect value={e.focoEscolhido} onChange={e.setFocoEscolhido} obrigatorio={!e.focoAtual} disabled={e.gravandoFoco} className={CAMPO_EDITOR} />
                <button type="button" disabled={e.gravandoFoco || !e.focoEscolhido || e.focoEscolhido === e.focoAtual} onClick={() => void e.gravarFoco()} className={`${BOTAO_PRI} w-full`}>
                  <span className="truncate">{e.gravandoFoco ? "Salvando..." : "Salvar foco"}</span>
                </button>
              </>
            )}
            {e.focoMsg && <Mensagem tipo={e.focoMsg.ok ? "ok" : "erro"}>{e.focoMsg.texto}</Mensagem>}
          </div>
        )}
      </Folha>
    </>
  );
}
