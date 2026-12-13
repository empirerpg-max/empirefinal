// Editor de lançamento, bloco "Letra e material extra" (Task 19): Letra da música (ED-6, campo `letra` do `PUT /api/editar`),
// Sincronizar letra (ED-7, abre o `SyncStudioModal` de hoje) e Material extra Shop · Info · Visual (ED-9, o
// `ExtraMaterialEditor` de hoje, gravado por `saveExtraMaterial` depois do PUT). O editor de Material extra é o de hoje, dentro de uma folha.
import { useState } from "react";
import { ChevronRight, FileText, Mic2, Sparkles } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { ExtraMaterialEditor } from "@/components/EmpirePlay/ExtraMaterial";
import { podeSincronizar } from "@/lib/lancamento/editorLancamento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { AREA_EDITOR, BOTAO_PRI, Grupo, Secao } from "./PecasEditor";
import type { EditorEstado } from "./useEditorLancamento";

function LinhaBotao({ icone, titulo, apoio, onClick, desabilitada, inv }: { icone: React.ReactNode; titulo: string; apoio: string; onClick?: () => void; desabilitada?: boolean; inv?: string }) {
  // O filete entre as linhas (divide-y do Grupo) cai neste <div>, não no <button>: divisor não é borda de controle.
  return (
    <div className="min-w-0">
    <button type="button" data-inv={inv} disabled={desabilitada} onClick={onClick} className={`flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-2 text-left disabled:opacity-60 ${CLASSE_TOQUE}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-superficie-2">{icone}</span>
      <span className="min-w-0 flex-1">
        <b className="block break-words text-[14.5px] font-bold [overflow-wrap:anywhere]">{titulo}</b>
        <small className="block break-words text-[12px] text-texto-secundario [overflow-wrap:anywhere]">{apoio}</small>
      </span>
      {!desabilitada && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-texto-secundario" />}
    </button>
    </div>
  );
}

export function EditorLetraExtra({ e, aoSincronizar }: { e: EditorEstado; aoSincronizar: () => void }) {
  const [aberta, setAberta] = useState<"letra" | "extra" | null>(null);
  const musica = e.categoria === "musicas";
  if (e.categoria === "videos") return null;
  const audio = e.item.fields?.audioUrl;
  const sincroniza = podeSincronizar(audio, e.letra);
  const jaSincronizada = !!e.item.fields?.letraSincronizada;
  return (
    <Secao titulo={musica ? "Letra e material extra" : "Material extra"}>
      <Grupo>
        {musica && <LinhaBotao inv="ED-6" icone={<FileText aria-hidden="true" className="size-[18px]" />} titulo="Letra" apoio={e.letra.trim() ? "Texto simples" : "Sem letra ainda"} onClick={() => setAberta("letra")} />}
        {musica && (
          <LinhaBotao
            inv="ED-7"
            icone={<Mic2 aria-hidden="true" className="size-[18px]" />}
            titulo={jaSincronizada ? "Editar sincronização (Estúdio)" : "Sincronizar letra (Estúdio)"}
            apoio={sincroniza ? "Funciona mesmo sem tópico publicado" : "Pra sincronizar a letra estilo Spotify, cadastre o áudio e a letra completa primeiro."}
            desabilitada={!sincroniza}
            onClick={aoSincronizar}
          />
        )}
        <LinhaBotao inv="ED-9" icone={<Sparkles aria-hidden="true" className="size-[18px]" />} titulo="Material extra" apoio="Botões do tópico: Shop, Info e Visual" onClick={() => setAberta("extra")} />
      </Grupo>

      <Folha aberto={aberta === "letra"} titulo="Letra da música" aoFechar={() => setAberta(null)} movimento="beta">
        {(fechar) => (
          <div data-folha="letra" className="space-y-3">
            <textarea rows={10} aria-label="Texto da letra" value={e.letra} onChange={(ev) => e.setLetra(ev.target.value)} placeholder="Cole ou digite a letra completa..." className={AREA_EDITOR} />
            <p className="text-[12px] text-texto-secundario">A letra só é gravada ao tocar em “Salvar alterações”.</p>
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>
      <Folha aberto={aberta === "extra"} titulo="Material extra" aoFechar={() => setAberta(null)} movimento="beta" alturaMax="max-h-[92dvh]">
        {(fechar) => (
          <div data-folha="extra" className="space-y-3">
            {e.item.codigoUnico ? (
              <ExtraMaterialEditor value={e.extra} onChange={e.setExtra} folderType={e.categoria === "albuns" ? "materiaisAlbum" : "materiaisMusica"} contexto={e.titulo || e.item.titulo || "edicao"} />
            ) : (
              <p className="text-[13px] italic text-texto-secundario">
                Esse lançamento ainda não tem Código único gerado nos charts — os botões Shop/Info/Visual ficam disponíveis assim que ele aparecer em EDIÇÃO CHARTS.
              </p>
            )}
            <button type="button" onClick={() => fechar()} className={`${BOTAO_PRI} w-full`}>Pronto</button>
          </div>
        )}
      </Folha>
    </Secao>
  );
}
