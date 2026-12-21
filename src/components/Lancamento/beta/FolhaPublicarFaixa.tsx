// Folha "Publicar faixa" de Meus lançamentos (Task 18): publica o tópico de uma faixa de álbum pendente. Mesma rota e
// mesmas regras do `EditModal` (`POST /api/gestao/faixa/publicar`; foco do lançamento quando sai como single).
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Rocket } from "lucide-react";
import { toast } from "sonner";
import { Folha } from "@/components/Beta/Folha";
import { GlassSlideToConfirm } from "@/components/liquid-glass";
import { FocoSelect } from "@/components/EmpirePlay/FocoSelect";
import { lerFoco, rotuloFoco, salvarFoco } from "@/lib/focoMusica";
import {
  TIPOS_SINGLE_PUBLICAR,
  TIPO_SINGLE_PADRAO,
  corpoPublicar,
  erroAoPublicar,
  exigeFoco,
  type FaixaPendente,
} from "@/lib/lancamento/meusLancamentos";

const CAMPO = "min-h-11 w-full min-w-0 rounded-xl bg-superficie-1 px-3 text-[14px] text-foreground outline-none focus:ring-2 focus:ring-destaque/60";

export function FolhaPublicarFaixa({ faixa, artista, aoFechar, aoPublicar }: { faixa: FaixaPendente | null; artista: string; aoFechar: () => void; aoPublicar?: () => void }) {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<string>(TIPO_SINGLE_PADRAO);
  const [foco, setFoco] = useState("");
  const [travado, setTravado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Cada faixa recomeça: tipo padrão, sem foco escolhido, e o foco já travado (se houver) vem do servidor.
  useEffect(() => {
    setTipo(TIPO_SINGLE_PADRAO); // como no EditModal: sair como single (LEAD SINGLE) é o caso comum de publicar uma pendente
    setFoco("");
    setTravado(null);
    setErro(null);
    setEnviando(false);
    if (!faixa?.codigoUnico) return;
    let vivo = true;
    lerFoco(faixa.codigoUnico).then(
      (r) => vivo && r.foco && setTravado(r.foco.pais),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [faixa]);

  // Devolve se publicou: o "deslize para publicar" fica pendente até a promessa e volta ao início quando dá erro.
  async function publicar(fechar: () => void): Promise<boolean> {
    if (!faixa || enviando) return false;
    const invalido = erroAoPublicar(tipo, foco, travado);
    if (invalido) {
      setErro(invalido);
      return false;
    }
    setEnviando(true);
    setErro(null);
    try {
      const res = await fetch("/api/gestao/faixa/publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpoPublicar(faixa, artista, tipo)),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Erro ao publicar faixa.");
      let aviso: string | null = null;
      // O foco só dá para gravar agora, com o Código único devolvido pela publicação. Falhou: a faixa já foi publicada.
      if (exigeFoco(tipo, travado)) {
        const codigo: string = json.data?.codigoUnico || "";
        const jaTem = codigo ? await lerFoco(codigo).then((r) => r.foco !== null, () => false) : false;
        if (!jaTem) {
          const ok = codigo ? await salvarFoco(codigo, foco).then(() => true, () => false) : false;
          if (!ok) aviso = "Música registrada, mas o foco não foi salvo. Defina na edição.";
        }
      }
      toast(aviso ?? "Faixa publicada com sucesso!");
      void qc.invalidateQueries({ queryKey: ["meus-lancamentos"] });
      aoPublicar?.(); // o editor recarrega a tracklist (a faixa deixa de ser pendente)
      fechar();
      return true;
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : "Erro ao publicar faixa.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Folha aberto={!!faixa} titulo="Publicar faixa" aoFechar={aoFechar} movimento="beta">
      {(fechar) => (
        <div data-folha="publicar-faixa" className="space-y-3">
          <p className="break-words text-[13px] text-texto-secundario [overflow-wrap:anywhere]">
            <b className="text-foreground">{faixa?.titulo ?? ""}</b>{faixa?.album ? ` · ${faixa.album}` : ""}. Depois de publicada ela recebe comentários no Fórum.
          </p>
          <label className="block space-y-1">
            <span className="text-[12px] font-bold text-texto-secundario">Tipo do lançamento</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} disabled={enviando} className={CAMPO}>
              {TIPOS_SINGLE_PUBLICAR.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {tipo !== "TRACKLIST ALBUM" &&
            (travado ? (
              <p className="break-words text-[13px]">
                <span className="text-texto-secundario">Foco: </span>
                <b>{rotuloFoco(travado)}</b> <span className="text-texto-secundario">(já definido)</span>
              </p>
            ) : (
              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-texto-secundario">Foco do lançamento (obrigatório)</span>
                <FocoSelect value={foco} onChange={setFoco} obrigatorio semAjuda disabled={enviando} className={CAMPO} />
              </label>
            ))}
          {erro && (
            <p role="alert" className="break-words rounded-xl bg-destructive/10 px-3 py-2 text-[13px] font-bold text-destructive [overflow-wrap:anywhere]">
              {erro}
            </p>
          )}
          {/* Leito do app por baixo do vidro: o kit pinta o trilho com `dark:` do Tailwind, que este app não
              liga (aqui o claro é `.tema-claro`), e sem isto o controle sumia na folha — 1,13:1 no claro,
              quando borda/ícone precisam de 3:1. O destaque também é o que diz que esta é a ação principal. */}
          <div className="rounded-full bg-destaque/20 ring-1 ring-destaque/50">
          <GlassSlideToConfirm
            size="lg"
            shimmer={false}
            hint={false}
            className="w-full min-w-0"
            fillClassName="bg-destaque text-background"
            icon={<Rocket aria-hidden="true" className="size-5" />}
            pendingLabel="Publicando"
            successLabel="Publicada"
            errorLabel="Não deu. Deslize de novo."
            disabled={enviando}
            onConfirm={async () => {
              if (!(await publicar(fechar))) throw new Error("não publicou");
            }}
          >
            Deslize para publicar
          </GlassSlideToConfirm>
          </div>
        </div>
      )}
    </Folha>
  );
}
