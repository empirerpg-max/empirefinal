// Editor de lançamento no visual do protótipo (`pages.editar`, fase 2+3 Task 19): camada por cima da tela (voltar fecha só
// ela), capa e mídia, campos, Tracklist, Encarte, Letra · Sincronizar · Material extra e "Salvar alterações". Cada campo ED-*
// chama a mesma rota, com o mesmo corpo, que o `EditModal` de hoje (ver `useEditorLancamento` e `lib/lancamento/editorLancamento`).
// Não escreve na EDIÇÃO CHARTS nem apaga linha: só manda o `PUT /api/editar` e as rotas de gestão de sempre (CLAUDE.md).
import { useMemo, useState } from "react";
import { ChevronLeft, Loader2, Save } from "lucide-react";
import { SyncStudioModal, type SyncStudioTrack } from "@/components/EmpirePlay/SyncStudioModal";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import type { CategoriaEditor, FaixaDoAlbum, ItemParaEditar } from "@/lib/lancamento/editorLancamento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { EditorCampos } from "./EditorCampos";
import { EditorCapaMidia } from "./EditorCapaMidia";
import { EditorEncarte } from "./EditorEncarte";
import { EditorLetraExtra } from "./EditorLetraExtra";
import { EditorTracklist } from "./EditorTracklist";
import { FolhaPublicarFaixa } from "./FolhaPublicarFaixa";
import { BOTAO_PRI, BOTAO_SEC, Mensagem } from "./PecasEditor";
import { FaixaEnvio } from "@/components/Beta/FaixaEnvio";
import { useEditorLancamento } from "./useEditorLancamento";
import { CABECALHO_SEGURO, ESTILO_TELA_FIXA } from "./telaFixa";

/** `aoFechar` roda quando a camada fecha (voltar, seta, Cancelar ou depois de salvar): quem abriu atualiza a lista dele. */
export default function EditorLancamento({ item, categoria, artista, aoFechar }: { item: ItemParaEditar; categoria: CategoriaEditor; artista: string; aoFechar: () => void }) {
  const [sync, setSync] = useState<SyncStudioTrack | null>(null);
  const [publicando, setPublicando] = useState<FaixaDoAlbum | null>(null);
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const e = useEditorLancamento({ item, categoria, artista, aoSalvo: () => fechar() });
  // O Estúdio de hoje não tem entrada no histórico: ganha uma aqui, para o voltar fechar só ele (e não o editor por baixo).
  const { fechar: fecharSync } = useHistoryOverlay(!!sync, () => setSync(null));

  const abrirSyncDaMusica = () =>
    setSync({
      musicaRowIndex: e.item.rowIndex,
      codigoUnico: e.item.codigoUnico,
      titulo: e.item.titulo,
      artista: e.item.artista,
      audioUrl: e.item.fields!.audioUrl,
      letra: e.letra,
      letraSincronizada: e.item.fields?.letraSincronizada || null,
      capaUrl: e.capaPrevia || e.item.capaUrl,
    });
  const abrirSyncDaFaixa = (f: FaixaDoAlbum) =>
    setSync({ musicaRowIndex: f.musicaRowIndex, codigoUnico: f.codigoUnico, titulo: f.titulo, artista: e.item.artista || artista, audioUrl: f.audioUrl, letra: f.letra || "", letraSincronizada: f.letraSincronizada || null });
  const aoSincronizar = (lrc: string) => {
    const linha = sync?.musicaRowIndex;
    fecharSync();
    // Reflete na hora, sem novo GET: na música avulsa e na faixa do álbum.
    e.setItem((p) => (p.rowIndex === linha ? { ...p, fields: { ...p.fields, letraSincronizada: lrc } } : p));
    e.setFaixas((p) => p.map((f) => (f.musicaRowIndex === linha ? { ...f, letraSincronizada: lrc } : f)));
  };
  const album = categoria === "albuns";
  // Identidade estável: a folha de publicar recomeça (tipo, foco) a cada troca do objeto `faixa`.
  const faixaParaPublicar = useMemo(
    () => (publicando ? { musicaRowIndex: publicando.musicaRowIndex, titulo: publicando.titulo, album: e.item.titulo, codigoUnico: publicando.codigoUnico } : null),
    [publicando, e.item.titulo],
  );

  return (
    <section data-tela="editor-lancamento" data-categoria={categoria} aria-label={`Editar ${e.item.titulo}`} className="fixed inset-0 z-[150] flex min-w-0 flex-col bg-background" style={ESTILO_TELA_FIXA}>
      <header className="shrink-0 border-b border-linha bg-background/90 backdrop-blur" style={CABECALHO_SEGURO}>
        <div className="mx-auto flex h-full w-full max-w-[1100px] items-center gap-1 px-1">
          <button type="button" data-inv="ED-1" aria-label="Voltar para lista" onClick={() => fechar()} className={`flex min-h-11 min-w-0 shrink-0 items-center gap-0.5 px-2 text-[15px] font-bold text-destaque ${CLASSE_TOQUE}`}>
            <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0">Voltar</span>
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold">Editar · {e.item.titulo}</h1>
        </div>
      </header>

      <div id="editor-rolagem" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-10">
        <div data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px]">
          <EditorCapaMidia e={e} />
          <EditorCampos e={e} />
          {album && <EditorTracklist e={e} aoPublicar={setPublicando} aoSincronizar={abrirSyncDaFaixa} />}
          {album && <EditorEncarte e={e} />}
          <EditorLetraExtra e={e} aoSincronizar={abrirSyncDaMusica} />

          {e.sucesso && <Mensagem tipo="ok">{e.sucesso}</Mensagem>}
          {e.erro && <Mensagem tipo="erro">{e.erro}</Mensagem>}
          <div data-inv="ED-15" className="mx-4 mt-6 grid gap-2">
            <FaixaEnvio envio={e.envio} />
            <button type="button" disabled={e.salvando} onClick={() => void e.salvar()} className={`${BOTAO_PRI} w-full`}>
              {e.salvando ? <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" /> : <Save aria-hidden="true" className="size-4 shrink-0" />}
              <span className="truncate">{e.salvando ? "Salvando..." : "Salvar alterações"}</span>
            </button>
            <button type="button" onClick={() => fechar()} className={`${BOTAO_SEC} w-full`}>Cancelar</button>
          </div>
        </div>
      </div>

      <FolhaPublicarFaixa
        faixa={faixaParaPublicar}
        artista={artista}
        aoFechar={() => setPublicando(null)}
        aoPublicar={() => e.topicId && e.carregarFaixas(e.topicId)}
      />
      {sync && <SyncStudioModal track={sync} onClose={() => fecharSync()} onSaved={aoSincronizar} />}
    </section>
  );
}
