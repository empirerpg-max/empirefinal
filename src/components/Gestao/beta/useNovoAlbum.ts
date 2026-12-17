// Estado da tela "Novo álbum" do Beta (fase 8, entrega 2). As regras de jogo moram em
// `src/lib/gestao/novoAlbum.ts` (testadas contra a tela de hoje); este hook guarda o que a pessoa
// digitou, lê o perfil e as músicas em chart (os mesmos endpoints de `Gestao.tsx` ~linhas 785-835)
// e orquestra o envio (`handleSubmitAlbum`, Gestao.tsx:1339-1533). Publica DIRETO, sem duplo aviso
// — é o que a tela de hoje faz.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { normalizeNome } from "@/lib/api";
import { enviarParaDrive, fatia, type Andamento } from "@/lib/envioComProgresso";
import { ERRO_ENVIO_PADRAO, type Enviador } from "@/lib/gestao/novaMusica";
import {
  ajustarQuantidade,
  aoTrocarTipoAlbum,
  faixaExigeFoco,
  montarPayloadAlbum,
  recalcularOrdemPorDisco,
  validarNovoAlbum,
  type FaixaAlbum,
  type FormularioAlbum,
} from "@/lib/gestao/novoAlbum";
import {
  emptyExtraMaterialEditorValue,
  saveExtraMaterial,
  type ExtraMaterialEditorValue,
} from "@/components/EmpirePlay/ExtraMaterial";
import { salvarFoco } from "@/lib/focoMusica";

/** Gestao.tsx:694 — o álbum começa com 3 faixas. */
export const FAIXAS_INICIAIS = 3;
export const MAX_FAIXAS = 30;

export type MusicaEmChart = { label: string; artist: string; title: string };
export type EnvioAndamento = { rotulo: string; pct: number; gravando: boolean };

export type DependenciasAlbum = {
  enviar: Enviador;
  postar: (url: string, corpo: Record<string, unknown>) => Promise<{ ok: boolean; data: any }>;
  salvarExtras: (codigo: string, extra: ExtraMaterialEditorValue) => Promise<unknown>;
  salvarFoco: (codigo: string, pais: string) => Promise<void>;
};

type CodigoFaixaInedita = { num: number; disco: number; titulo: string; codigoUnico: string };

/**
 * Gestao.tsx:112-132 (`salvarFocosFaixas`): grava o foco de cada faixa enviada, casando com o
 * Código único devolvido pelo backend por disco + número + título. Devolve quantas ficaram sem foco.
 */
export async function gravarFocosFaixas(
  enviadas: { num: number; disco: number; titulo: string; foco: string }[],
  codigos: CodigoFaixaInedita[] | undefined,
  gravar: DependenciasAlbum["salvarFoco"],
): Promise<number> {
  let falhas = 0;
  for (const f of enviadas) {
    const achado = (codigos || []).find((c) => c.num === f.num && (c.disco || 1) === f.disco && c.titulo === f.titulo);
    const ok = achado ? await gravar(achado.codigoUnico, f.foco).then(() => true, () => false) : false;
    if (!ok) falhas++;
  }
  return falhas;
}

/**
 * O envio inteiro do `handleSubmitAlbum` da tela de hoje: capa, encartes e áudios locais sobem
 * (nessa ordem), depois o POST, os botões do tópico e o foco das faixas que saíram como single.
 * Devolve o sucesso (com o aviso de foco, se houver) ou o erro; nunca lança. Se um envio falha,
 * nenhum POST sai e o seguinte não é tentado.
 */
export async function cadastrarAlbum(
  f: FormularioAlbum,
  arquivos: { capa: File | null; encartes: File[]; extra: ExtraMaterialEditorValue },
  jogador: { nome: string; id: string },
  dep: DependenciasAlbum,
  aoAndar?: (e: EnvioAndamento) => void,
): Promise<{ sucesso: string; aviso?: string } | { erro: string }> {
  try {
    const capaLink = f.capaUrl.trim();
    // Gestao.tsx:1385: com link colado, o arquivo da capa nem sobe.
    const subirCapa = !capaLink && arquivos.capa ? arquivos.capa : null;
    const comAudio = f.faixas.filter((x) => x.inedita && x.mediaFile);
    const total = (subirCapa ? 1 : 0) + arquivos.encartes.length + comAudio.length;
    let indice = 0;
    const subir = async (arquivo: File, pasta: string, nome: string, rotulo: string): Promise<string | { erro: string }> => {
      const i = indice++;
      const r = await dep.enviar(arquivo, pasta, nome, (a: Andamento) => aoAndar?.({ rotulo, ...fatia(i, total, a) }));
      return r.url === null ? { erro: r.erro || ERRO_ENVIO_PADRAO } : r.url;
    };

    let capaUrl = capaLink;
    if (subirCapa) {
      const r = await subir(subirCapa, "musica", `CAPA_ALBUM_${f.artista}_${f.titulo}_${Date.now()}.jpg`, "Enviando a capa do álbum");
      if (typeof r !== "string") return r;
      capaUrl = r;
    }
    const encartesUrls: string[] = [];
    for (let i = 0; i < arquivos.encartes.length; i++) {
      const r = await subir(
        arquivos.encartes[i],
        "album",
        `ENCARTE_${i + 1}_${f.artista}_${f.titulo}_${Date.now()}.jpg`,
        `Enviando o encarte ${i + 1} de ${arquivos.encartes.length}`,
      );
      if (typeof r !== "string") return r;
      encartesUrls.push(r);
    }
    const faixasComAudio: FaixaAlbum[] = [];
    for (const faixa of f.faixas) {
      if (faixa.inedita && faixa.mediaFile) {
        const r = await subir(faixa.mediaFile, "musicaAudio", `AUDIO_${f.artista}_${faixa.titulo}_${Date.now()}`, `Enviando o áudio da faixa #${faixa.num}`);
        if (typeof r !== "string") return r;
        faixasComAudio.push({ ...faixa, mediaUrl: r });
      } else {
        faixasComAudio.push(faixa);
      }
    }

    const final: FormularioAlbum = { ...f, capaUrl, encartesUrls, faixas: faixasComAudio };
    // Mesma numeração que o payload manda: é ela que casa o foco com o Código único devolvido.
    const ordenadas = recalcularOrdemPorDisco(aoTrocarTipoAlbum(faixasComAudio, f.tipo));
    const { ok, data } = await dep.postar("/api/gestao/album", montarPayloadAlbum(final, jogador));
    if (!ok || !data?.success) throw new Error(data?.error || "Erro ao registrar álbum.");

    const codigo: string = data.data?.codigoUnico || "";
    const extra = arquivos.extra;
    if (codigo && (extra.shopAtivo || extra.infoAtivo || extra.visualAtivo)) {
      await dep
        .salvarExtras(codigo, {
          ...extra,
          shop: extra.shopAtivo ? extra.shop : [],
          info: extra.infoAtivo ? extra.info : "",
          arte: extra.visualAtivo ? extra.arte : [],
        })
        .catch(() => {});
    }

    // Gestao.tsx:1489-1498: o foco só dá pra gravar agora, com o Código único de cada faixa.
    let aviso: string | undefined;
    const comFoco = ordenadas
      .filter((x) => faixaExigeFoco(x, f.retroativo) && x.foco)
      .map((x) => ({ num: x.num, disco: x.disco || 1, titulo: x.titulo, foco: x.foco || "" }));
    if (comFoco.length > 0) {
      const falhas = await gravarFocosFaixas(comFoco, data.data?.codigosFaixasIneditas, dep.salvarFoco);
      if (falhas > 0) aviso = "Música registrada, mas o foco não foi salvo. Defina na edição.";
    }

    // Gestao.tsx:1500-1516: o backend devolve quantas faixas inéditas não foram gravadas.
    const esperadas = data.data?.faixasIneditasEsperadas ?? 0;
    const gravadas = data.data?.faixasIneditasGravadas ?? 0;
    const faltaram = esperadas - gravadas;
    const avisoFaltaram =
      faltaram > 0
        ? ` ATENÇÃO: ${faltaram} de ${esperadas} faixa(s) inédita(s) não foram gravadas (provável limite da API do Sheets) — confira quais faltaram e tente de novo.`
        : "";
    return {
      sucesso:
        (f.retroativo
          ? "Álbum retroativo publicado! As faixas entraram como pendentes — relance cada uma quando quiser."
          : "Álbum e faixas publicados com sucesso!") + avisoFaltaram,
      aviso,
    };
  } catch (err: any) {
    console.error(err);
    return { erro: err?.message || "Erro inesperado ao publicar álbum." };
  }
}

export type EstadoNovoAlbum = {
  artista: string;
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  carregandoPerfil: boolean;
  titulo: string;
  setTitulo: (v: string) => void;
  tipo: string;
  /** Troca o tipo já aplicando `aoTrocarTipoAlbum` (sair de Deluxe/Edição Especial volta ao disco 1). */
  trocarTipo: (v: string) => void;
  /** Data real de lançamento. Preenchida liga o retroativo; limpar desliga. */
  dataRetroativo: string;
  setDataRetroativo: (v: string) => void;
  retroativo: boolean;
  faixas: FaixaAlbum[];
  quantidade: number;
  setQuantidade: (n: number) => void;
  mudarFaixa: (indice: number, patch: Partial<FaixaAlbum>) => void;
  /** Músicas em chart dos artistas do jogador, para a faixa "Já lançada". */
  catalogo: MusicaEmChart[];
  capa: File | null;
  previaCapa: string | null;
  escolherCapa: (f: File) => void;
  capaLink: string;
  setCapaLink: (v: string) => void;
  encartes: File[];
  setEncartes: (f: File[]) => void;
  extra: ExtraMaterialEditorValue;
  setExtra: (v: ExtraMaterialEditorValue) => void;
  envio: EnvioAndamento | null;
  enviando: boolean;
  erro: string | null;
  sucesso: string | null;
  publicar: () => Promise<void>;
};

const POSTAR_REAL: DependenciasAlbum["postar"] = async (url, corpo) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: res.ok, data: await res.json() };
};

export function useNovoAlbum(artistaInicial?: string, retroativoInicial?: boolean): EstadoNovoAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [nomePerfil, setNomePerfil] = useState("");
  const [titulo, setTitulo] = useState("");
  // Mesmo valor inicial da tela de hoje (Gestao.tsx:692).
  const [tipo, setTipo] = useState("Álbum");
  const [dataRetroativo, setDataRetro] = useState("");
  // Lido só ao montar (vem do ?acao=retroativo): a URL não manda mais na tela depois disso.
  const [retroativo, setRetroativo] = useState(!!retroativoInicial);
  const [faixas, setFaixas] = useState<FaixaAlbum[]>(() => ajustarQuantidade([], FAIXAS_INICIAIS));
  const [musicasEmChart, setMusicasEmChart] = useState<MusicaEmChart[]>([]);
  const [capa, setCapa] = useState<File | null>(null);
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [capaLink, setCapaLink] = useState("");
  const [encartes, setEncartes] = useState<File[]>([]);
  const [extra, setExtra] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [envio, setEnvio] = useState<EnvioAndamento | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const nomeJogador = nomePerfil || user?.name || "Jogador";
  // Trava de envio SÍNCRONA, não estado: `enviando` só vale no próximo render e dois toques no
  // mesmo instante em "Publicar" liam o `false` antigo e mandavam 2 POSTs (mesmo defeito achado
  // na tela de vídeo). O ref muda na hora; `enviando` fica só para o `disabled` e o texto.
  const emCurso = useRef(false);

  const formulario = useCallback(
    (): FormularioAlbum => ({ artista, titulo, tipo, capaUrl: capaLink, encartesUrls: [], retroativo, dataRetroativo, faixas }),
    [artista, titulo, tipo, capaLink, retroativo, dataRetroativo, faixas],
  );

  const trocarTipo = useCallback((novo: string) => {
    setTipo(novo);
    setFaixas((l) => aoTrocarTipoAlbum(l, novo));
  }, []);
  const setDataRetroativo = useCallback((v: string) => {
    setDataRetro(v);
    setRetroativo(!!v);
  }, []);
  const setQuantidade = useCallback((n: number) => {
    const q = Math.min(MAX_FAIXAS, Math.max(1, Math.trunc(n) || 1));
    setFaixas((l) => ajustarQuantidade(l, q));
  }, []);
  const mudarFaixa = useCallback(
    (i: number, patch: Partial<FaixaAlbum>) => setFaixas((l) => l.map((f, idx) => (idx === i ? { ...f, ...patch } : f))),
    [],
  );
  const escolherCapa = useCallback((f: File) => {
    setCapa(f);
    setPreviaCapa(URL.createObjectURL(f));
  }, []);

  const publicar = async () => {
    if (emCurso.current) return;
    setErro(null);
    setSucesso(null);
    const f = formulario();
    const msg = validarNovoAlbum(f);
    if (msg) {
      setErro(msg);
      return;
    }
    emCurso.current = true;
    setEnviando(true);
    try {
      const r = await cadastrarAlbum(
        f,
        { capa, encartes, extra },
        { nome: nomeJogador, id: tgId },
        {
          enviar: (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
          postar: POSTAR_REAL,
          salvarExtras: (codigo, e) => saveExtraMaterial(codigo, "album", { shop: e.shop, info: e.info, arte: e.arte }),
          salvarFoco,
        },
        setEnvio,
      );
      if ("erro" in r) {
        setErro(r.erro);
        return;
      }
      setErro(r.aviso ?? null);
      setSucesso(r.sucesso);
      // Como a tela de hoje (Gestao.tsx:1517-1526): artista, tipo e faixas ficam; o resto zera.
      setTitulo("");
      setCapa(null);
      setCapaLink("");
      setPreviaCapa(null);
      setEncartes([]);
      setExtra(emptyExtraMaterialEditorValue());
      setRetroativo(false);
      setDataRetro("");
    } finally {
      emCurso.current = false;
      setEnviando(false);
      setEnvio(null);
    }
  };

  // Perfil: mesmo endpoint e mesma escolha de artista da tela de hoje (Gestao.tsx:780-798).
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

  // Músicas em chart (aba Pontos): a fonte da busca de faixa "Já lançada" (Gestao.tsx:820-828).
  useEffect(() => {
    let vivo = true;
    fetch("/api/gestao/musicas-em-chart")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (vivo && data?.success && Array.isArray(data.data)) setMusicasEmChart(data.data);
      })
      .catch((err) => console.error("Erro ao carregar músicas em chart:", err));
    return () => {
      vivo = false;
    };
  }, []);

  // Só dos artistas do jogador (Gestao.tsx:550-555).
  const catalogo = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => normalizeNome(a)));
    if (meus.size === 0) return [];
    return musicasEmChart.filter((m) => m.artist && meus.has(normalizeNome(m.artist)));
  }, [musicasEmChart, artistasDoJogador]);

  return {
    artista, setArtista, artistasDoJogador, carregandoPerfil, titulo, setTitulo, tipo, trocarTipo, dataRetroativo,
    setDataRetroativo, retroativo, faixas, quantidade: faixas.length, setQuantidade, mudarFaixa, catalogo, capa,
    previaCapa, escolherCapa, capaLink, setCapaLink, encartes, setEncartes, extra, setExtra, envio, enviando, erro,
    sucesso, publicar,
  };
}
