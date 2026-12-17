// Estado da tela "Novo álbum" do Beta (fase 8, entrega 3a — modo Registrar). Cresce por tarefa:
// hoje guarda o formulário inteiro e a seção "O álbum"; o envio (POST) chega na Tarefa 9. As
// regras de jogo moram em `src/lib/gestao/novoAlbum.ts` (testado); este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`) e as entregas 1 e 2.
import { useEffect, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { emptyExtraMaterialEditorValue, type ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import {
  FAIXAS_INICIAL,
  TIPO_INICIAL,
  ajustarQuantidade,
  montarResumo,
  validarNovoAlbum,
  type FaixaAlbum,
  type FormularioAlbum,
} from "@/lib/gestao/novoAlbum";

export type ResumoAlbum = { itens: { label: string; valor: string }[]; aviso?: string };

export type EstadoNovoAlbum = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  carregandoPerfil: boolean;
  titulo: string;
  setTitulo: (v: string) => void;
  tipo: string;
  setTipo: (v: string) => void;
  /** Lista de faixas; a quantidade muda por `mudarQuantidade` (preserva o que já foi preenchido). */
  faixas: FaixaAlbum[];
  setFaixas: (v: FaixaAlbum[]) => void;
  mudarQuantidade: (n: number) => void;
  capaFile: File | null;
  setCapaFile: (f: File | null) => void;
  capaUrl: string;
  setCapaUrl: (v: string) => void;
  encartes: File[];
  setEncartes: (f: File[]) => void;
  retroativo: boolean;
  setRetroativo: (v: boolean) => void;
  dataRetroativa: string;
  setDataRetroativa: (v: string) => void;
  materialAntigo: boolean;
  setMaterialAntigo: (v: boolean) => void;
  dataAntiga: string;
  setDataAntiga: (v: string) => void;
  extra: ExtraMaterialEditorValue;
  setExtra: (v: ExtraMaterialEditorValue) => void;
  /** Andamento do envio; `null` quando não há envio em curso. */
  envio: { rotulo: string; pct: number; gravando: boolean } | null;
  enviando: boolean;
  /** UM estado de erro só (validação, envio ou POST), desenhado junto do botão Publicar. */
  erro: string | null;
  sucesso: string | null;
  /** Linhas e aviso da folha de confirmação; `null` com a folha fechada. */
  resumo: ResumoAlbum | null;
  pedirConfirmacao: () => void;
  fecharResumo: () => void;
  publicar: () => Promise<void>;
};

export function useNovoAlbum(artistaInicial?: string, retroativoInicial = false): EstadoNovoAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<string>(TIPO_INICIAL);
  const [faixas, setFaixas] = useState<FaixaAlbum[]>(() => ajustarQuantidade([], FAIXAS_INICIAL));
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [capaUrl, setCapaUrl] = useState("");
  const [encartes, setEncartes] = useState<File[]>([]);
  const [retroativo, setRetroativo] = useState(retroativoInicial);
  const [dataRetroativa, setDataRetroativa] = useState("");
  const [materialAntigo, setMaterialAntigo] = useState(false);
  const [dataAntiga, setDataAntiga] = useState("");
  const [extra, setExtra] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [envio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const [enviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<ResumoAlbum | null>(null);
  // Trava síncrona contra toque duplo (usada de verdade na Tarefa 9).
  const travado = useRef(false);

  const mudarQuantidade = (n: number) => setFaixas((lista) => ajustarQuantidade(lista, n));

  const formulario = (): FormularioAlbum => ({
    artista, titulo, tipo, faixas, capaFile, capaUrl, encartes, retroativo, dataRetroativa, materialAntigo, dataAntiga, extra,
  });
  const pedirConfirmacao = () => {
    setErro(null);
    setSucesso(null);
    const f = formulario();
    const msg = validarNovoAlbum(f);
    if (msg) {
      setErro(msg);
      return;
    }
    setResumo(montarResumo(f));
  };
  const fecharResumo = () => setResumo(null);

  // TODO (Tarefa 9): envio de verdade — trava contra toque duplo (`travado`), `subirArquivosAlbum`,
  // POST em /api/gestao/album, material extra, focos das faixas, aviso de faixa não gravada
  // (`mensagemSucesso`) e a limpeza parcial. Hoje só fecha a folha: nada é enviado.
  const publicar = async () => {
    if (travado.current) return;
    setResumo(null);
  };

  // Mesma leitura do perfil da tela de hoje e das entregas 1 e 2.
  useEffect(() => {
    let vivo = true;
    if (!tgId) {
      setCarregandoPerfil(false);
      return;
    }
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!vivo || !data?.success || !data.data) return;
        const associados: string[] = Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : [];
        setArtistasDoJogador(associados);
        // O artista vindo da URL (`artistaInicial`) vale mais que o do perfil.
        if (!artistaInicial) setArtista(data.data.artistName || associados[0] || "");
      })
      .catch((err) => console.error("Erro ao carregar perfil:", err))
      .finally(() => {
        if (vivo) setCarregandoPerfil(false);
      });
    return () => {
      vivo = false;
    };
  }, [tgId, artistaInicial]);

  return {
    artista, setArtista, artistasDoJogador, carregandoPerfil, titulo, setTitulo, tipo, setTipo,
    faixas, setFaixas, mudarQuantidade, capaFile, setCapaFile, capaUrl, setCapaUrl, encartes, setEncartes,
    retroativo, setRetroativo, dataRetroativa, setDataRetroativa, materialAntigo, setMaterialAntigo, dataAntiga, setDataAntiga,
    extra, setExtra, envio, enviando, erro, sucesso, resumo, pedirConfirmacao, fecharResumo, publicar,
    // `setErro`/`setSucesso` ainda sem uso fora do hook até a Tarefa 9.
  };
}
