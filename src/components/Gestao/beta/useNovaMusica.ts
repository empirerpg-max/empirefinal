// Estado da tela "Nova música" do Beta (fase 8). Cresce por seção: o lançamento, o chart, quem participa e os extras.
// As regras de jogo moram em `src/lib/gestao/novaMusica.ts`; este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`, ~linha 785).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { emptyExtraMaterialEditorValue, saveExtraMaterial, type ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import { salvarFoco } from "@/lib/focoMusica";
import {
  OPCOES_CHART,
  exigeFoco,
  montarPayload,
  montarResumo,
  validarNovaMusica,
  type FormularioMusica,
  TIPOS_MUSICA,
  TIPOS_SINGLE,
  acharDuplicata,
  stripArtistPrefix,
  subirArquivos,
  type ExistingTrack,
} from "@/lib/gestao/novaMusica";
import { enviarParaDrive } from "@/lib/envioComProgresso";

export type EstadoNovaMusica = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  titulo: string;
  setTitulo: (v: string) => void;
  tipoSingle: string;
  setTipoSingle: (v: string) => void;
  tipoMusica: string;
  setTipoMusica: (v: string) => void;
  dataAntiga: string;
  setDataAntiga: (v: string) => void;
  carregandoPerfil: boolean;
  opcaoChart: string;
  setOpcaoChart: (v: string) => void;
  foco: string;
  setFoco: (v: string) => void;
  referencia: ExistingTrack | null;
  setReferencia: (v: ExistingTrack | null) => void;
  /** Catálogo já filtrado pelos artistas do jogador. */
  catalogo: ExistingTrack[];
  /** A leitura do catálogo falhou: a tela diz isso, nunca "nenhuma música". */
  erroCatalogo: boolean;
  carregandoCatalogo: boolean;
  recarregarCatalogo: () => void;
  duplicata: ExistingTrack | null;
  /** Artistas 2 a 6 (feat): começa com 1 campo vazio e vai até 5. */
  participantes: string[];
  trocarParticipante: (i: number, v: string) => void;
  adicionarParticipante: () => void;
  tirarParticipante: (i: number) => void;
  letra: string;
  setLetra: (v: string) => void;
  /** Shop / Info / Visual ("botões do tópico"), opcional. */
  extra: ExtraMaterialEditorValue;
  setExtra: (v: ExtraMaterialEditorValue) => void;
  /** Sugestões do campo de participante: artistas do catálogo + do perfil, em ordem. */
  artistasConhecidos: string[];
  capa: File | null;
  previaCapa: string | null;
  porCapa: (f: File) => void;
  media: File | null;
  porMedia: (f: File | null) => void;
  /** Link colado (YouTube, Drive, MP3); o arquivo de áudio novo vale mais que ele. */
  linkMedia: string;
  setLinkMedia: (v: string) => void;
  /** Andamento do envio; `null` quando não há envio em curso. */
  envio: { rotulo: string; pct: number; gravando: boolean } | null;
  /**
   * Sobe capa e áudio. Devolve a MENSAGEM quando falha: quem chama a mostra onde a pessoa
   * está olhando. O erro de envio NÃO tem estado próprio — vive no `erro` único, junto do
   * botão Publicar, como na tela de hoje (um bloco só para todo erro de publicação).
   */
  enviarArquivos: () => Promise<{ capaUrl: string; mediaUrl: string } | { erro: string }>;
  nomeJogador: string;
  jogadorId: string;
  enviando: boolean;
  erro: string | null;
  sucesso: string | null;
  /** Linhas do duplo aviso; `null` com o aviso fechado. */
  resumo: { label: string; valor: string }[] | null;
  pedirConfirmacao: () => void;
  fecharResumo: () => void;
  publicar: () => Promise<void>;
};

/** Máximo de participantes, o mesmo da tela de hoje. */
export const MAX_PARTICIPANTES = 5;

export function useNovaMusica(artistaInicial?: string): EstadoNovaMusica {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [titulo, setTitulo] = useState("");
  const [tipoSingle, setTipoSingle] = useState(TIPOS_SINGLE[0]);
  const [tipoMusica, setTipoMusica] = useState(TIPOS_MUSICA[0]);
  const [dataAntiga, setDataAntiga] = useState("");
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [opcaoChart, setOpcaoChart] = useState(OPCOES_CHART[0].value);
  const [foco, setFoco] = useState("");
  const [referencia, setReferencia] = useState<ExistingTrack | null>(null);
  const [catalogoTodo, setCatalogoTodo] = useState<ExistingTrack[]>([]);
  const [erroCatalogo, setErroCatalogo] = useState(false);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const [participantes, setParticipantes] = useState<string[]>([""]);
  const [letra, setLetra] = useState("");
  const [extra, setExtra] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [capa, setCapa] = useState<File | null>(null);
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [linkMedia, setLinkMedia] = useState("");
  const [envio, setEnvio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const [nomePerfil, setNomePerfil] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ label: string; valor: string }[] | null>(null);
  const nomeJogador = nomePerfil || user?.name || "Jogador";
  // Trava de envio SÍNCRONA: `enviando` (estado) só vale no próximo render, e dois toques no mesmo instante em "Publicar agora"
  // liam o `false` antigo e mandavam 2 POSTs. O ref muda na hora (mesma trava de `useNovoVideo`).
  const emCurso = useRef(false);
  const jogadorId = tgId;
  const porCapa = useCallback((f: File) => {
    setCapa(f);
    setPreviaCapa(URL.createObjectURL(f));
  }, []);
  const porMedia = useCallback((f: File | null) => setMedia(f), []);
  const trocarParticipante = useCallback((i: number, v: string) => {
    setParticipantes((lista) => lista.map((p, idx) => (idx === i ? v : p)));
  }, []);
  const adicionarParticipante = useCallback(() => {
    setParticipantes((lista) => (lista.length < MAX_PARTICIPANTES ? [...lista, ""] : lista));
  }, []);
  const tirarParticipante = useCallback((i: number) => {
    setParticipantes((lista) => lista.filter((_, idx) => idx !== i));
  }, []);
  const enviarArquivos = useCallback(async () => {
    const r = await subirArquivos(
      { capa, media, linkMedia, artista, nomeMusica: stripArtistPrefix(titulo, artista), referencia },
      (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
      setEnvio,
    );
    setEnvio(null);
    return r;
  }, [capa, media, linkMedia, artista, titulo, referencia]);
  const formulario = (capaUrl: string, mediaUrl: string): FormularioMusica => ({
    artista, titulo, tipoSingle, tipoMusica, opcaoChart, foco, referencia, participantes, letra, dataAntiga, capaUrl, mediaUrl,
  });
  const pedirConfirmacao = () => {
    setErro(null);
    setSucesso(null);
    const f = formulario("", "");
    const msg = validarNovaMusica(f);
    if (msg) {
      setErro(msg);
      return;
    }
    setResumo(montarResumo(f));
  };
  const fecharResumo = () => setResumo(null);
  // Mesma ordem do `publicarMusica` da tela de hoje (Gestao.tsx ~1064).
  const publicar = async () => {
    if (emCurso.current) return;
    emCurso.current = true;
    setResumo(null);
    setEnviando(true);
    setErro(null);
    setSucesso(null);
    try {
      const arq = await enviarArquivos();
      // Nenhum POST quando o envio falha — e a mensagem vai para `erro`, que a tela desenha
      // junto do botão Publicar. Deixá-la só em `erroEnvio` a escondia lá na seção "Arquivos",
      // acima da seção "Extras" inteira: quem confirmou na folha via a folha fechar e o botão
      // voltar ao normal sem explicação nenhuma à vista (achado da revisão final, 16/12).
      if ("erro" in arq) {
        setErro(arq.erro);
        return;
      }
      const res = await fetch("/api/gestao/musica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          montarPayload(formulario(arq.capaUrl, arq.mediaUrl), { nome: nomeJogador, id: jogadorId }),
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErro(data.error || "Erro ao registrar música.");
        return;
      }
      const codigo: string = data.data?.codigoUnico || "";
      if (codigo && (extra.shopAtivo || extra.infoAtivo || extra.visualAtivo)) {
        await saveExtraMaterial(codigo, "musica", {
          shop: extra.shopAtivo ? extra.shop : [],
          info: extra.infoAtivo ? extra.info : "",
          arte: extra.visualAtivo ? extra.arte : [],
        }).catch(() => {});
      }
      let aviso: string | null = null;
      if (exigeFoco(opcaoChart) && foco) {
        const ok = codigo ? await salvarFoco(codigo, foco).then(() => true, () => false) : false;
        if (!ok) aviso = "Música registrada, mas o foco não foi salvo. Defina na edição.";
      }
      setErro(aviso);
      setSucesso("Lançamento de Música publicado com sucesso!");
      setTitulo("");
      setCapa(null);
      setPreviaCapa(null);
      setMedia(null);
      setLinkMedia("");
      setParticipantes([""]);
      setReferencia(null);
      setOpcaoChart(OPCOES_CHART[0].value);
      setFoco("");
      setExtra(emptyExtraMaterialEditorValue());
      setDataAntiga("");
    } catch (err: any) {
      console.error(err);
      setErro(err?.message || "Erro inesperado ao publicar música.");
    } finally {
      emCurso.current = false;
      setEnviando(false);
      setEnvio(null);
    }
  };
  const recarregarCatalogo = useCallback(() => setTentativa((n) => n + 1), []);

  // Catálogo inteiro (mesma leitura e mesmo mapeamento da tela de hoje, ~linha 802).
  useEffect(() => {
    let vivo = true;
    setCarregandoCatalogo(true);
    fetch("/api/empire-play/musicas")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        const lista = Array.isArray(data) ? data : data?.data || [];
        setCatalogoTodo(
          lista.map((item: any, idx: number) => ({
            id: item.id || `m_${idx}`,
            title: item.title || item.titulo,
            artist: item.artist || item.artista,
            capaUrl: item.coverUrl || item.capa_da_musica || "",
            audioUrl: item.audioUrl || item.id_do_arquivo || "",
          })),
        );
        setErroCatalogo(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar catálogo:", err);
        if (vivo) setErroCatalogo(true);
      })
      .finally(() => {
        if (vivo) setCarregandoCatalogo(false);
      });
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  // Só as músicas dos artistas do jogador (como `myCatalogSongs` da tela de hoje).
  const catalogo = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return catalogoTodo.filter((s) => s.artist && meus.has(s.artist.toLowerCase()));
  }, [catalogoTodo, artistasDoJogador]);

  // Como `knownArtists` da tela de hoje (~linha 528): catálogo INTEIRO + artistas do perfil.
  const artistasConhecidos = useMemo(() => {
    const nomes = new Set<string>();
    catalogoTodo.forEach((s) => {
      if (s.artist) nomes.add(s.artist);
    });
    artistasDoJogador.forEach((a) => nomes.add(a));
    return Array.from(nomes).sort();
  }, [catalogoTodo, artistasDoJogador]);

  const duplicata = useMemo(
    () => acharDuplicata(opcaoChart, stripArtistPrefix(titulo, artista), artista, catalogo),
    [opcaoChart, titulo, artista, catalogo],
  );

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
        if (data.data.playerName) setNomePerfil(String(data.data.playerName));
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
    artista, setArtista, artistasDoJogador, titulo, setTitulo, tipoSingle, setTipoSingle,
    tipoMusica, setTipoMusica, dataAntiga, setDataAntiga, carregandoPerfil,
    opcaoChart, setOpcaoChart, foco, setFoco, referencia, setReferencia, catalogo, erroCatalogo,
    carregandoCatalogo, recarregarCatalogo, duplicata, participantes, trocarParticipante,
    adicionarParticipante, tirarParticipante, letra, setLetra, extra, setExtra, artistasConhecidos,
    capa, previaCapa, porCapa, media, porMedia, linkMedia, setLinkMedia, envio, enviarArquivos,
    nomeJogador, jogadorId, enviando, erro, sucesso, resumo, pedirConfirmacao, fecharResumo, publicar,
  };
}
