// Estado da tela "Substituir nos Charts" do Beta (fase 8, entrega 2). As regras de jogo moram em
// `src/lib/gestao/novoAlbum.ts`; este hook guarda o que a pessoa digitou, lê o perfil, os álbuns
// já lançados e as músicas em chart (os mesmos endpoints de `Gestao.tsx` ~linhas 780-835) e
// orquestra o envio (`handleSubstituirAlbum`, Gestao.tsx:1537-1675). Substitui DIRETO, sem duplo aviso.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { normalizeNome } from "@/lib/api";
import { enviarParaDrive, fatia, type Andamento } from "@/lib/envioComProgresso";
import { ERRO_ENVIO_PADRAO } from "@/lib/gestao/novaMusica";
import {
  ajustarQuantidade,
  aoTrocarAlbum,
  numeroNovaFaixa,
  faixaExigeFoco,
  montarPayloadSubstituir,
  validarSubstituir,
  type FaixaAlbum,
  type FormularioSubstituir,
} from "@/lib/gestao/novoAlbum";
import { salvarFoco } from "@/lib/focoMusica";
import { MAX_FAIXAS, gravarFocosFaixas, type DependenciasAlbum, type EnvioAndamento, type MusicaEmChart } from "./useNovoAlbum";

/** Um item de `/api/gestao/meus-albuns` (Gestao.tsx:77-84, `MeuAlbum`). */
export type AlbumLancado = { topicId: string; label: string; artist: string; title: string; capaUrl: string; encarte?: string[]; /** Faixas na tracklist do álbum (Albuns!M); `null`/ausente = o backend não sabe. */ faixas?: number | null };

export type DependenciasSubstituir = Pick<DependenciasAlbum, "enviar" | "postar" | "salvarFoco">;

/**
 * O envio inteiro do `handleSubstituirAlbum` da tela de hoje: nova capa, encartes novos e áudios
 * locais sobem (nessa ordem), depois o POST e o foco das faixas novas que saíram como single.
 * `f.novosEncartesUrls` chega com o que SOBROU do encarte atual; os uploads vêm depois dele.
 * Devolve o sucesso (com o aviso de foco, se houver) ou o erro; nunca lança. Se um envio falha,
 * nenhum POST sai e o seguinte não é tentado.
 */
export async function cadastrarSubstituicao(
  f: FormularioSubstituir,
  arquivos: { capa: File | null; encartes: File[] },
  jogador: { nome: string; id: string },
  dep: DependenciasSubstituir,
  aoAndar?: (e: EnvioAndamento) => void,
  /** Faixas que o álbum já tem (null = não se sabe): só muda o NOME da faixa nas frases, nunca o `num` do POST. */
  jaTem: number | null = null,
): Promise<{ sucesso: string; aviso?: string } | { erro: string }> {
  try {
    const album = f.album;
    if (!album) return { erro: "Selecione qual álbum você quer substituir." };
    const capaLink = f.novaCapaUrl.trim();
    // Gestao.tsx:1569: com link colado, o arquivo da capa nem sobe.
    const subirCapa = !capaLink && arquivos.capa ? arquivos.capa : null;
    const comAudio = f.faixas.filter((x) => x.inedita && x.mediaFile);
    const total = (subirCapa ? 1 : 0) + arquivos.encartes.length + comAudio.length;
    let indice = 0;
    const subir = async (arquivo: File, pasta: string, nome: string, rotulo: string): Promise<string | { erro: string }> => {
      const i = indice++;
      const r = await dep.enviar(arquivo, pasta, nome, (a: Andamento) => aoAndar?.({ rotulo, ...fatia(i, total, a) }));
      return r.url === null ? { erro: r.erro || ERRO_ENVIO_PADRAO } : r.url;
    };

    let novaCapaUrl = capaLink;
    if (subirCapa) {
      const r = await subir(subirCapa, "musica", `CAPA_ALBUM_${album.artist}_${album.title}_${Date.now()}.jpg`, "Enviando a nova capa");
      if (typeof r !== "string") return r;
      novaCapaUrl = r;
    }
    const novosEncartesUrls = [...f.novosEncartesUrls];
    for (let i = 0; i < arquivos.encartes.length; i++) {
      const r = await subir(
        arquivos.encartes[i],
        "album",
        `ENCARTE_${i + 1}_${album.artist}_${album.title}_${Date.now()}.jpg`,
        `Enviando o encarte ${i + 1} de ${arquivos.encartes.length}`,
      );
      if (typeof r !== "string") return r;
      novosEncartesUrls.push(r);
    }
    const faixasComAudio: FaixaAlbum[] = [];
    for (const faixa of f.faixas) {
      if (faixa.inedita && faixa.mediaFile) {
        const r = await subir(faixa.mediaFile, "musicaAudio", `AUDIO_${album.artist}_${faixa.titulo}_${Date.now()}`, `Enviando o áudio da nova faixa #${numeroNovaFaixa(faixa.num, jaTem)}`);
        if (typeof r !== "string") return r;
        faixasComAudio.push({ ...faixa, mediaUrl: r });
      } else {
        faixasComAudio.push(faixa);
      }
    }

    const { ok, data } = await dep.postar(
      "/api/gestao/album/substituir",
      montarPayloadSubstituir({ ...f, novaCapaUrl, novosEncartesUrls, faixas: faixasComAudio }, jogador),
    );
    if (!ok || !data?.success) throw new Error(data?.error || "Erro ao substituir álbum.");

    // Gestao.tsx:1645-1656: a substituição não manda disco; o backend grava sempre no disco 1.
    let aviso: string | undefined;
    const comFoco = faixasComAudio
      .filter((x) => faixaExigeFoco(x) && x.foco)
      .map((x) => ({ num: x.num, disco: 1, titulo: x.titulo, foco: x.foco || "" }));
    if (comFoco.length > 0) {
      const falhas = await gravarFocosFaixas(comFoco, data.data?.codigosFaixasIneditas, dep.salvarFoco);
      if (falhas > 0) aviso = "Música registrada, mas o foco não foi salvo. Defina na edição.";
    }
    return { sucesso: "Álbum atualizado com sucesso!", aviso };
  } catch (err: any) {
    console.error(err);
    return { erro: err?.message || "Erro inesperado ao substituir álbum." };
  }
}

export type EstadoSubstituirAlbum = {
  carregandoAlbuns: boolean;
  /** A leitura do perfil ou dos álbuns falhou: "não deu para carregar", nunca "você não tem álbum". */
  erroLeitura: boolean;
  recarregar: () => void;
  consulta: string;
  setConsulta: (v: string) => void;
  /** Álbuns do jogador que casam com a busca (no máximo 20). */
  achados: AlbumLancado[];
  album: AlbumLancado | null;
  /** Escolhe (ou, com `null`, solta) o álbum: mantém as faixas novas e recarrega/zera o encarte atual. */
  escolherAlbum: (a: AlbumLancado | null) => void;
  /** Encarte do álbum escolhido; o que sobrar aqui é o que vai no POST. */
  encarteAtual: string[];
  /** Quantas faixas o álbum escolhido já tem; `null` = não se sabe (não chegou, ou a leitura falhou). */
  faixasDoAlbum: number | null;
  tirarDoEncarte: (indice: number) => void;
  faixas: FaixaAlbum[];
  quantidade: number;
  setQuantidade: (n: number) => void;
  mudarFaixa: (indice: number, patch: Partial<FaixaAlbum>) => void;
  catalogo: MusicaEmChart[];
  capa: File | null;
  previaCapa: string | null;
  escolherCapa: (f: File) => void;
  capaLink: string;
  setCapaLink: (v: string) => void;
  encartes: File[];
  setEncartes: (f: File[]) => void;
  envio: EnvioAndamento | null;
  enviando: boolean;
  erro: string | null;
  sucesso: string | null;
  publicar: () => Promise<void>;
};

const POSTAR_REAL: DependenciasSubstituir["postar"] = async (url, corpo) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: res.ok, data: await res.json() };
};

export function useSubstituirAlbum(): EstadoSubstituirAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [nomePerfil, setNomePerfil] = useState("");
  const [albuns, setAlbuns] = useState<AlbumLancado[]>([]);
  const [carregandoAlbuns, setCarregandoAlbuns] = useState(true);
  const [erroAlbuns, setErroAlbuns] = useState(false);
  const [erroPerfil, setErroPerfil] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [consulta, setConsulta] = useState("");
  const [album, setAlbum] = useState<AlbumLancado | null>(null);
  const [encarteAtual, setEncarteAtual] = useState<string[]>([]);
  // Contagem lida sob demanda (só quando `meus-albuns` não trouxe): { topicId, n }. Falha = fica sem.
  const [contagemLida, setContagemLida] = useState<{ topicId: string; n: number } | null>(null);
  // Gestao.tsx:728: nenhuma faixa nova até a pessoa pedir.
  const [faixas, setFaixas] = useState<FaixaAlbum[]>([]);
  const [musicasEmChart, setMusicasEmChart] = useState<MusicaEmChart[]>([]);
  const [capa, setCapa] = useState<File | null>(null);
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [capaLink, setCapaLink] = useState("");
  const [encartes, setEncartes] = useState<File[]>([]);
  const [envio, setEnvio] = useState<EnvioAndamento | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const nomeJogador = nomePerfil || user?.name || "Jogador";
  // Trava de envio SÍNCRONA, não estado: `enviando` só vale no próximo render e dois toques no
  // mesmo instante mandavam 2 POSTs (mesmo defeito das telas de vídeo, música e álbum).
  const emCurso = useRef(false);

  const formulario = useCallback(
    (): FormularioSubstituir => ({
      album: album ? { topicId: album.topicId, artist: album.artist, title: album.title } : null,
      novaCapaUrl: capaLink,
      novosEncartesUrls: encarteAtual,
      faixas,
    }),
    [album, capaLink, encarteAtual, faixas],
  );

  const escolherAlbum = useCallback(
    (a: AlbumLancado | null) => {
      const novo = aoTrocarAlbum(formulario(), a ? { topicId: a.topicId, artist: a.artist, title: a.title } : null);
      setAlbum(a);
      setFaixas(novo.faixas);
      setConsulta("");
      // Gestao.tsx:3143-3147 e 3172-3175: o encarte atual é do álbum escolhido.
      setEncarteAtual(a?.encarte || []);
    },
    [formulario],
  );
  const tirarDoEncarte = useCallback((i: number) => setEncarteAtual((l) => l.filter((_, idx) => idx !== i)), []);
  const setQuantidade = useCallback((n: number) => {
    const q = Math.min(MAX_FAIXAS, Math.max(0, Math.trunc(n) || 0));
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
    const msg = validarSubstituir(f, faixasDoAlbum);
    if (msg) {
      setErro(msg);
      return;
    }
    emCurso.current = true;
    setEnviando(true);
    try {
      const r = await cadastrarSubstituicao(
        f,
        { capa, encartes },
        { nome: nomeJogador, id: tgId },
        {
          enviar: (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
          postar: POSTAR_REAL,
          salvarFoco,
        },
        setEnvio,
        faixasDoAlbum,
      );
      if ("erro" in r) {
        setErro(r.erro);
        return;
      }
      setErro(r.aviso ?? null);
      setSucesso(r.sucesso);
      // Gestao.tsx:1658-1666: ao contrário do Novo álbum, aqui tudo zera, as faixas também.
      setAlbum(null);
      setConsulta("");
      setFaixas([]);
      setCapa(null);
      setCapaLink("");
      setPreviaCapa(null);
      setEncartes([]);
      setEncarteAtual([]);
    } finally {
      emCurso.current = false;
      setEnviando(false);
      setEnvio(null);
    }
  };

  useEffect(() => {
    let vivo = true;
    if (!tgId) return;
    setErroPerfil(false);
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !data.data) throw new Error("perfil sem dados");
        setArtistasDoJogador(Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : []);
        if (data.data.playerName) setNomePerfil(String(data.data.playerName));
      })
      .catch((err) => {
        console.error("Erro ao carregar perfil:", err);
        if (vivo) setErroPerfil(true);
      });
    return () => {
      vivo = false;
    };
  }, [tgId, tentativa]);

  // Álbuns já lançados (Gestao.tsx:831-842): a fonte da busca de "qual álbum substituir".
  useEffect(() => {
    let vivo = true;
    setCarregandoAlbuns(true);
    setErroAlbuns(false);
    fetch("/api/gestao/meus-albuns")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !Array.isArray(data.data)) throw new Error("álbuns sem dados");
        setAlbuns(data.data);
      })
      .catch((err) => {
        console.error("Erro ao carregar álbuns:", err);
        if (vivo) setErroAlbuns(true);
      })
      .finally(() => {
        if (vivo) setCarregandoAlbuns(false);
      });
    return () => {
      vivo = false;
    };
  }, [tentativa]);
  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);

  // Álbum sem tracklist em Albuns!M: a contagem vem de `/api/gestao/album-faixas`, só dele e só
  // quando é escolhido. Se a leitura falhar a tela segue sem número (rótulo de hoje, sem a linha):
  // falha de leitura nunca impede a pessoa de substituir no álbum.
  const topicoSemContagem = album && typeof album.faixas !== "number" ? album.topicId : null;
  useEffect(() => {
    if (!topicoSemContagem) return;
    let vivo = true;
    fetch(`/api/gestao/album-faixas?topicId=${encodeURIComponent(topicoSemContagem)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (vivo && data?.success && Array.isArray(data.data?.faixas)) setContagemLida({ topicId: topicoSemContagem, n: data.data.faixas.length });
      })
      .catch((err) => console.error("Erro ao contar as faixas do álbum:", err));
    return () => {
      vivo = false;
    };
  }, [topicoSemContagem]);
  const faixasDoAlbum = !album
    ? null
    : typeof album.faixas === "number"
      ? album.faixas
      : contagemLida && contagemLida.topicId === album.topicId
        ? contagemLida.n
        : null;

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

  // Só dos artistas do jogador (Gestao.tsx:559-563 e 550-555).
  const meusAlbuns = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => a.toLowerCase()));
    if (meus.size === 0) return [];
    return albuns.filter((a) => a.artist && meus.has(a.artist.toLowerCase()));
  }, [albuns, artistasDoJogador]);
  const achados = useMemo(() => {
    const q = consulta.trim().toLowerCase();
    return q ? meusAlbuns.filter((a) => a.label.toLowerCase().includes(q)).slice(0, 20) : [];
  }, [meusAlbuns, consulta]);
  const catalogo = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => normalizeNome(a)));
    if (meus.size === 0) return [];
    return musicasEmChart.filter((m) => m.artist && meus.has(normalizeNome(m.artist)));
  }, [musicasEmChart, artistasDoJogador]);

  return {
    carregandoAlbuns, erroLeitura: erroAlbuns || erroPerfil, recarregar, consulta, setConsulta, achados, album, escolherAlbum, encarteAtual, faixasDoAlbum, tirarDoEncarte, faixas,
    quantidade: faixas.length, setQuantidade, mudarFaixa, catalogo, capa, previaCapa, escolherCapa, capaLink,
    setCapaLink, encartes, setEncartes, envio, enviando, erro, sucesso, publicar,
  };
}
