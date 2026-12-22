// Estado da tela "Novo álbum" do Beta (fase 8, entrega 3a — modo Registrar). Cresce por tarefa:
// guarda o formulário inteiro e faz o envio (Publicar). As
// regras de jogo moram em `src/lib/gestao/novoAlbum.ts` (testado); este hook só guarda o que a
// pessoa digitou e lê o perfil, como a tela de hoje (`Gestao.tsx`) e as entregas 1 e 2.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { normalizeNome } from "@/lib/api";
import { emptyExtraMaterialEditorValue, saveExtraMaterial, type ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import { salvarFoco } from "@/lib/focoMusica";
import { enviarParaDrive } from "@/lib/envioComProgresso";
import {
  FAIXAS_INICIAL,
  TIPO_INICIAL,
  ajustarQuantidade,
  casarFocosFaixas,
  ehRetroativo,
  faixaExigeFoco,
  mensagemSucesso,
  montarPayload,
  montarResumo,
  recalcularOrdemPorDisco,
  subirArquivosAlbum,
  validarNovoAlbum,
  type FaixaAlbum,
  type FormularioAlbum,
} from "@/lib/gestao/novoAlbum";

/** Música em chart (mesmo formato de `MusicaEmChart` da tela de hoje; `label` é "Artista - Título"). */
export type MusicaChart = { label: string; artist: string; title: string };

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
  /** Muda só os campos dados da faixa `i` (o resto fica como está). */
  mudarFaixa: (i: number, patch: Partial<FaixaAlbum>) => void;
  /** Só as músicas em chart dos artistas do jogador (como `myChartSongs` da tela de hoje). */
  musicasChart: MusicaChart[];
  erroChart: boolean;
  carregandoChart: boolean;
  recarregarChart: () => void;
  /** Nomes do catálogo e do perfil, somados às sugestões do campo de participante. */
  artistasConhecidos: string[];
  capaFile: File | null;
  /** Prévia (object URL) da capa escolhida; `null` sem arquivo. Solta a URL antiga ao trocar/sair. */
  previaCapa: string | null;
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

export function useNovoAlbum(artistaInicial?: string, retroativoInicial = false, ativo = true): EstadoNovoAlbum {
  const { user } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  // `ativo` = este modo é o que está na tela. O outro modo continua MONTADO (é o que preserva o
  // que o jogador já preencheu quando ele troca de modo e volta, exatamente como a tela de hoje
  // faz, onde os dois formulários vivem no mesmo componente), mas um modo que ninguém está vendo
  // não pode gastar leitura da planilha. `jaAtivou` liga as leituras na primeira vez que o modo
  // aparece e NUNCA volta a desligar: voltar para ele não relê nada.
  const [jaAtivou, setJaAtivou] = useState(ativo);
  useEffect(() => {
    if (ativo) setJaAtivou(true);
  }, [ativo]);
  const [artista, setArtista] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<string>(TIPO_INICIAL);
  const [faixas, setFaixas] = useState<FaixaAlbum[]>(() => ajustarQuantidade([], FAIXAS_INICIAL));
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [capaUrl, setCapaUrl] = useState("");
  const [previaCapa, setPreviaCapa] = useState<string | null>(null);
  const [encartes, setEncartes] = useState<File[]>([]);
  const [retroativo, setRetroativo] = useState(retroativoInicial);
  const [dataRetroativa, setDataRetroativa] = useState("");
  const [materialAntigo, setMaterialAntigo] = useState(false);
  const [dataAntiga, setDataAntiga] = useState("");
  const [extra, setExtra] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [envio, setEnvio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const [nomePerfil, setNomePerfil] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<ResumoAlbum | null>(null);
  // Trava síncrona: `enviando` só vale no próximo render, e dois toques seguidos cabem antes dele.
  const travado = useRef(false);

  const [chartTodo, setChartTodo] = useState<MusicaChart[]>([]);
  const [erroChart, setErroChart] = useState(false);
  const [carregandoChart, setCarregandoChart] = useState(true);
  const [tentativaChart, setTentativaChart] = useState(0);
  const [nomesCatalogo, setNomesCatalogo] = useState<string[]>([]);

  // Prévia da capa: deriva do arquivo (como `capaPreview` da tela de hoje), e solta a URL antiga.
  useEffect(() => {
    if (!capaFile) {
      setPreviaCapa(null);
      return;
    }
    const url = URL.createObjectURL(capaFile);
    setPreviaCapa(url);
    return () => URL.revokeObjectURL(url);
  }, [capaFile]);

  const mudarFaixa = (i: number, patch: Partial<FaixaAlbum>) =>
    setFaixas((lista) => lista.map((f, j) => (j === i ? { ...f, ...patch } : f)));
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

  // Mesma ordem do `handleSubmitAlbum` da tela de hoje (Gestao.tsx ~1339).
  const publicar = async () => {
    if (travado.current) return;
    travado.current = true;
    setResumo(null);
    setEnviando(true);
    setErro(null);
    setSucesso(null);
    try {
      const msg = validarNovoAlbum(formulario());
      if (msg) {
        setErro(msg);
        return;
      }
      const arq = await subirArquivosAlbum(
        { capaFile, capaUrl, encartes, faixas, artista, titulo },
        (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
        setEnvio,
      );
      // Envio falhou: NENHUM POST, e a mensagem vai para o `erro` único, junto do botão Publicar.
      if ("erro" in arq) {
        setErro(arq.erro);
        return;
      }
      // Daqui em diante vale o formulário com os links já subidos (capa e áudios das faixas).
      const enviado: FormularioAlbum = { ...formulario(), capaUrl: arq.capaUrl, faixas: arq.faixas };
      const retro = ehRetroativo(enviado);
      const res = await fetch("/api/gestao/album", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          montarPayload(enviado, { playerName: nomePerfil, nomeTelegram: user?.name, jogadorId: tgId }, arq.capaUrl, arq.encartesUrls),
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao registrar álbum.");

      // Material extra: falha aqui NÃO desfaz o álbum (como hoje).
      const codigoUnicoNovo: string = data.data?.codigoUnico || "";
      if (codigoUnicoNovo && (extra.shopAtivo || extra.infoAtivo || extra.visualAtivo)) {
        await saveExtraMaterial(codigoUnicoNovo, "album", {
          shop: extra.shopAtivo ? extra.shop : [],
          info: extra.infoAtivo ? extra.info : "",
          arte: extra.visualAtivo ? extra.arte : [],
        }).catch(() => {});
      }

      // Foco das faixas lançadas como single: só dá pra gravar agora, com o Código único de cada
      // uma. Falha não desfaz o álbum, só avisa.
      const comFoco = recalcularOrdemPorDisco(arq.faixas)
        .filter((f) => faixaExigeFoco(f, retro) && f.foco)
        .map((f) => ({ num: f.num, disco: f.disco || 1, titulo: f.titulo, foco: f.foco || "" }));
      if (comFoco.length > 0) {
        const { casadas, semCodigo } = casarFocosFaixas(comFoco, data.data?.codigosFaixasIneditas);
        let falhas = semCodigo;
        for (const c of casadas) {
          const ok = await salvarFoco(c.codigoUnico, c.foco).then(() => true, () => false);
          if (!ok) falhas++;
        }
        if (falhas > 0) setErro("Música registrada, mas o foco não foi salvo. Defina na edição.");
      }

      setSucesso(mensagemSucesso(retro, data.data?.faixasIneditasEsperadas ?? 0, data.data?.faixasIneditasGravadas ?? 0));
      // Limpeza PARCIAL, igual à de hoje (Gestao.tsx ~1521). NÃO limpa: artista nem a lista de faixas.
      setTitulo("");
      setCapaFile(null);
      setCapaUrl("");
      setEncartes([]);
      setExtra(emptyExtraMaterialEditorValue());
      setRetroativo(false);
      setDataRetroativa("");
      setDataAntiga("");
    } catch (err: any) {
      console.error(err);
      setErro(err?.message || "Erro inesperado ao publicar álbum.");
    } finally {
      setEnviando(false);
      setEnvio(null);
      travado.current = false;
    }
  };

  const recarregarChart = useCallback(() => setTentativaChart((n) => n + 1), []);

  // Músicas em chart: mesma leitura da tela de hoje (~linha 818).
  //
  // DIVERGÊNCIA PROPOSITAL de hoje: lá o `.catch` só faz `console.error` e a busca de faixa
  // existente fica eternamente vazia, sem dizer nada — o jogador conclui que não tem música
  // nenhuma no chart. Aqui a falha vira erro visível com "tentar de novo", que é o que o
  // catálogo das entregas 1 e 2 já faz (e o dono aprovou nelas). É a única diferença de
  // comportamento desta parte; tudo o mais é cópia.
  useEffect(() => {
    if (!jaAtivou) return;
    let vivo = true;
    setCarregandoChart(true);
    fetch("/api/gestao/musicas-em-chart")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!vivo) return;
        if (!data?.success || !Array.isArray(data.data)) throw new Error("resposta inesperada");
        setChartTodo(data.data);
        setErroChart(false);
      })
      .catch((err) => {
        console.error("Erro ao carregar músicas em chart:", err);
        if (vivo) setErroChart(true);
      })
      .finally(() => {
        if (vivo) setCarregandoChart(false);
      });
    return () => {
      vivo = false;
    };
  }, [tentativaChart, jaAtivou]);

  // Catálogo inteiro só para os NOMES de artistas das sugestões de participante (como `knownArtists`
  // da tela de hoje, ~linha 528). Falha aqui é silenciosa: o campo ainda sugere os artistas da planilha.
  useEffect(() => {
    if (!jaAtivou) return;
    let vivo = true;
    fetch("/api/empire-play/musicas")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!vivo) return;
        const lista = Array.isArray(data) ? data : data?.data || [];
        setNomesCatalogo(lista.map((item: any) => item.artist || item.artista).filter(Boolean));
      })
      .catch((err) => console.error("Erro ao carregar catálogo:", err));
    return () => {
      vivo = false;
    };
  }, [jaAtivou]);

  const musicasChart = useMemo(() => {
    const meus = new Set(artistasDoJogador.map((a) => normalizeNome(a)));
    if (meus.size === 0) return [];
    return chartTodo.filter((m) => m.artist && meus.has(normalizeNome(m.artist)));
  }, [chartTodo, artistasDoJogador]);

  const artistasConhecidos = useMemo(
    () => Array.from(new Set([...nomesCatalogo, ...artistasDoJogador])).sort(),
    [nomesCatalogo, artistasDoJogador],
  );

  // Mesma leitura do perfil da tela de hoje e das entregas 1 e 2.
  useEffect(() => {
    if (!jaAtivou) return;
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
  }, [tgId, artistaInicial, jaAtivou]);

  return {
    artista, setArtista, artistasDoJogador, carregandoPerfil, titulo, setTitulo, tipo, setTipo,
    faixas, setFaixas, mudarQuantidade, mudarFaixa, musicasChart, erroChart, carregandoChart, recarregarChart, artistasConhecidos, capaFile, previaCapa, setCapaFile, capaUrl, setCapaUrl, encartes, setEncartes,
    retroativo, setRetroativo, dataRetroativa, setDataRetroativa, materialAntigo, setMaterialAntigo, dataAntiga, setDataAntiga,
    extra, setExtra, envio, enviando, erro, sucesso, resumo, pedirConfirmacao, fecharResumo, publicar,
  };
}
