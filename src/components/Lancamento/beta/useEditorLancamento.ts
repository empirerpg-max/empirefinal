// Estado e ações do editor de lançamento no visual novo (Task 19). Cada ação chama a MESMA rota, com o MESMO corpo, que a
// ação equivalente do `EditModal` de hoje (os corpos vêm de `src/lib/lancamento/editorLancamento.ts`, testado). Nada daqui
// escolhe coluna da planilha: quem escreve é o backend (EDIÇÃO CHARTS só A:Q, nunca apaga linha).
import { useCallback, useEffect, useRef, useState } from "react";
import { useImageCrop } from "@/hooks/use-image-crop";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { emptyExtraMaterialEditorValue, fetchExtraMaterial, saveExtraMaterial, type ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import { lerFoco, salvarFoco } from "@/lib/focoMusica";
import {
  audioParaGravar,
  corpoAdicionarFaixa,
  corpoFaixaLetra,
  corpoReordenar,
  corpoSalvarEdicao,
  definirPosicao,
  encarteDoCampo,
  erroNovaFaixa,
  moverFaixa,
  nomeAudioFaixaNova,
  nomeImagemEncarte,
  type CategoriaEditor,
  type FaixaDoAlbum,
  type ItemParaEditar,
  type NovaFaixa,
} from "@/lib/lancamento/editorLancamento";
import { authHeaders } from "@/lib/api";
import { conferirArquivoVideo } from "@/lib/formatoVideo";
import { corpoTrocarVideo, listaDeMusicas } from "@/lib/lancamento/editorVideo";
import { descartarVideoEnviado, uploadVideoDireto } from "@/lib/uploadVideoDireto";
import { arquivoParaBase64, enviarAudio, enviarImagemEncarte } from "@/lib/lancamento/uploadsEditor";
import { fatia, lerCorpo, postarComProgresso, type Andamento } from "@/lib/envioComProgresso";

export type FaixaSemAlbum = { label: string; artist?: string; title: string };

const lerJson = async (res: Response) => res.json().catch(() => null);

export function useEditorLancamento({ item: inicial, categoria, artista, aoSalvo }: { item: ItemParaEditar; categoria: CategoriaEditor; artista: string; aoSalvo: () => void }) {
  // O item muda de letra sincronizada quando o Estúdio grava: guardamos uma cópia local.
  const [item, setItem] = useState<ItemParaEditar>(inicial);
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [descricao, setDescricao] = useState(inicial.descricao || "");
  const [letra, setLetra] = useState(inicial.fields?.letra || "");
  const [extra, setExtra] = useState<ExtraMaterialEditorValue>(emptyExtraMaterialEditorValue());
  const [capaArquivo, setCapaArquivo] = useState<File | null>(null);
  const [capaPrevia, setCapaPrevia] = useState<string | null>(inicial.capaUrl || null);
  const [audioArquivo, setAudioArquivo] = useState<File | null>(null);
  const [audioLink, setAudioLink] = useState(inicial.fields?.audioUrl || "");
  const [videoArquivo, setVideoArquivo] = useState<File | null>(null);
  const [videoLink, setVideoLink] = useState(inicial.fields?.videoUrl || "");
  const [videoMusicas, setVideoMusicas] = useState<string[]>(() => listaDeMusicas(inicial.fields?.musicasVinculadas));
  const [erroVideo, setErroVideo] = useState<string | null>(null);
  const [encarte, setEncarte] = useState<string[]>(() => encarteDoCampo(inicial.fields?.encarte));
  const [encarteNovos, setEncarteNovos] = useState<File[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const { cropModal: recorteDoVideo, cropImage: recortarVideo } = useImageCrop({ targetW: 1280, targetH: 720, shape: "square", title: "Editar thumb do vídeo" });
  // O recorte (use-image-crop / ImageCropModal, não editados) não tem entrada de histórico: embrulhado aqui por fora.
  // Voltar fecha só o recorte e resolve o recortarVideo pendente como cancelamento (o mesmo onCancel do botão Cancelar).
  useHistoryOverlay(recorteDoVideo !== null, () => { (recorteDoVideo?.props as { onCancel?: () => void } | null)?.onCancel?.(); });

  const [faixas, setFaixas] = useState<FaixaDoAlbum[]>([]);
  const [carregandoFaixas, setCarregandoFaixas] = useState(false);
  const [gravandoOrdem, setGravandoOrdem] = useState(false);
  const [erroOrdem, setErroOrdem] = useState<string | null>(null);
  const [semAlbum, setSemAlbum] = useState<FaixaSemAlbum[]>([]);
  const [enviandoAudioFaixa, setEnviandoAudioFaixa] = useState(false);
  // Envio de arquivo em andamento, com a porcentagem REAL (ver src/lib/lancamento/envioComProgresso.ts).
  // `null` = nada subindo. `gravando` = saiu tudo daqui e o servidor ainda está gravando no Drive.
  const [envio, setEnvio] = useState<{ rotulo: string; pct: number; gravando: boolean } | null>(null);
  const andar = (rotulo: string) => (a: Andamento) => vivo.current && setEnvio({ rotulo, ...a });

  const [focoAtual, setFocoAtual] = useState<string | null>(null);
  const [carregandoFoco, setCarregandoFoco] = useState(false);
  const [focoEscolhido, setFocoEscolhido] = useState("");
  const [gravandoFoco, setGravandoFoco] = useState(false);
  const [focoMsg, setFocoMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  const vivo = useRef(true);
  useEffect(() => () => void (vivo.current = false), []);
  const topicId = item.fields?.topicId || "";

  const carregarFaixas = useCallback((id: string) => {
    setCarregandoFaixas(true);
    fetch(`/api/gestao/album-faixas?topicId=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo.current && d?.success && d.data) setFaixas(d.data.faixas || []); })
      .catch(() => {})
      .finally(() => { if (vivo.current) setCarregandoFaixas(false); });
  }, []);

  // Ao abrir: faixas do álbum, "faixas publicadas sem álbum", foco da música e material extra (as mesmas leituras do EditModal).
  useEffect(() => {
    if (categoria === "albuns") {
      if (inicial.fields?.topicId) carregarFaixas(inicial.fields.topicId);
      fetch(`/api/gestao/faixas-sem-album?artista=${encodeURIComponent(artista)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (vivo.current && d?.success && Array.isArray(d.data)) setSemAlbum(d.data); })
        .catch(() => {});
    }
    if (categoria === "musicas" && inicial.codigoUnico) {
      const codigo = inicial.codigoUnico;
      setCarregandoFoco(true);
      lerFoco(codigo)
        .then((r) => { if (vivo.current) { setFocoAtual(r.foco?.pais ?? null); setFocoEscolhido(r.foco?.pais ?? ""); } })
        .catch(() => { if (vivo.current) setFocoMsg({ ok: false, texto: "Não foi possível carregar o foco atual." }); })
        .finally(() => { if (vivo.current) setCarregandoFoco(false); });
    }
    if (inicial.codigoUnico && categoria !== "videos") {
      fetchExtraMaterial(inicial.codigoUnico, categoria === "albuns" ? "album" : "musica").then((d) => {
        if (vivo.current) setExtra({ shopAtivo: d.shop.length > 0, shop: d.shop, infoAtivo: !!d.info.trim(), info: d.info, visualAtivo: d.arte.length > 0, arte: d.arte });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- capa / thumb (vídeo passa pelo recorte 16:9 como hoje)
  async function escolherCapa(arquivo: File) {
    const final = categoria === "videos" ? await recortarVideo(arquivo) : arquivo;
    if (final) { setCapaArquivo(final); setCapaPrevia(URL.createObjectURL(final)); }
  }

  // ---- arquivo e música do clipe (só vídeo)
  async function escolherVideo(arquivo: File) {
    const recusa = await conferirArquivoVideo(arquivo);
    if (!vivo.current) return;
    setErroVideo(recusa);
    setVideoArquivo(recusa ? null : arquivo);
  }
  /** Sobe o arquivo novo (se houver) e grava o que mudou. Devolve o aviso do servidor, se veio um. */
  async function trocarVideo(): Promise<string> {
    let link = videoLink;
    let enviado: string | null = null;
    if (videoArquivo) {
      const andarVideo = andar("Enviando o vídeo");
      andarVideo({ pct: 0, gravando: false });
      enviado = link = await uploadVideoDireto(videoArquivo, `VIDEO_${artista}_${titulo.trim()}_${Date.now()}`, (pct) => andarVideo({ pct, gravando: false }));
      setEnvio(null);
    }
    const corpo = corpoTrocarVideo(item, link, videoMusicas);
    if (!corpo) return "";
    let json: { success?: boolean; error?: string; warning?: string } | null;
    try {
      const res = await fetch("/api/editar/video", { method: "PUT", headers: { ...authHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      json = await lerJson(res);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Não foi possível trocar o vídeo.");
    } catch (e) {
      // O servidor só descarta arquivo que não está em uso: se a troca chegou a gravar, o vídeo novo fica.
      if (enviado) await descartarVideoEnviado(enviado);
      throw e;
    }
    // Já gravado: se algo falhar daqui em diante, salvar de novo não reenvia o vídeo.
    setItem((p) => ({ ...p, fields: { ...p.fields, videoUrl: corpo.videoUrl ?? p.fields?.videoUrl ?? "", musicasVinculadas: videoMusicas.join("; ") } }));
    setVideoArquivo(null);
    setVideoLink(link);
    return json.warning ?? "";
  }

  // ---- tracklist
  async function gravarOrdem(novas: FaixaDoAlbum[]) {
    setGravandoOrdem(true);
    try {
      const res = await fetch("/api/gestao/album-faixas/reordenar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpoReordenar(topicId, novas)) });
      const json = await lerJson(res);
      if (!res.ok || json?.success !== true) throw new Error(json?.error || "Não foi possível salvar a nova ordem das faixas.");
      setErroOrdem(null);
    } catch (e) {
      setErroOrdem(e instanceof Error && e.message ? e.message : "Não foi possível salvar a nova ordem das faixas.");
      if (topicId) carregarFaixas(topicId); // a tela volta a mostrar o que vale no servidor
    } finally {
      setGravandoOrdem(false);
    }
  }
  async function mover(idx: number, direcao: -1 | 1) {
    const novas = moverFaixa(faixas, idx, direcao);
    if (!novas) return;
    setFaixas(novas);
    await gravarOrdem(novas);
  }
  async function irParaPosicao(idx: number, digitado: string) {
    const novas = definirPosicao(faixas, idx, digitado);
    if (!novas) return;
    setFaixas(novas);
    await gravarOrdem(novas);
  }
  async function salvarLetraDaFaixa(faixa: FaixaDoAlbum, texto: string): Promise<boolean> {
    try {
      const res = await fetch("/api/gestao/faixa-letra", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpoFaixaLetra(faixa.musicaRowIndex, texto)) });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Erro ao salvar letra.");
      setFaixas((prev) => prev.map((f) => (f.musicaRowIndex === faixa.musicaRowIndex ? { ...f, letra: texto } : f)));
      return true;
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : "Erro ao salvar letra da faixa.");
      return false;
    }
  }
  /** "＋ Adicionar faixa": envia o áudio (se for arquivo) e chama `/api/gestao/album/substituir`. `true` = deu certo. */
  async function adicionarFaixa(nova: NovaFaixa, audio: File | null): Promise<boolean> {
    if (!topicId) return false;
    const invalido = erroNovaFaixa(nova, !!audio);
    if (invalido) { setErro(invalido); return false; }
    setSalvando(true);
    setErro(null);
    try {
      let mediaUrl = nova.mediaUrl.trim();
      if (nova.inedita && audio) {
        setEnviandoAudioFaixa(true);
        mediaUrl = await enviarAudio(audio, nomeAudioFaixaNova(artista, nova.titulo, Date.now()), andar("Enviando o áudio da faixa"));
        setEnviandoAudioFaixa(false);
        setEnvio(null);
      }
      const res = await fetch("/api/gestao/album/substituir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpoAdicionarFaixa(topicId, faixas.length + 1, nova, mediaUrl, artista)) });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Erro ao adicionar faixa.");
      // A faixa escolhida não bateu com nenhuma linha em "Musicas" nem pôde ser criada: não finge sucesso.
      if (json.data?.faixasFalhas?.length > 0) throw new Error(json.data.mensagem || "Não foi possível vincular a faixa selecionada.");
      setSucesso(json.data?.mensagem || "Faixa adicionada com sucesso!");
      carregarFaixas(topicId);
      setTimeout(() => vivo.current && setSucesso(null), json.data?.faixasCriadas?.length > 0 ? 6000 : 2000);
      return true;
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : "Erro ao adicionar faixa.");
      return false;
    } finally {
      setSalvando(false);
      setEnviandoAudioFaixa(false);
      setEnvio(null);
    }
  }

  // ---- foco (música com Código único)
  async function gravarFoco() {
    const codigo = item.codigoUnico;
    if (!codigo || !focoEscolhido) return;
    setGravandoFoco(true);
    setFocoMsg(null);
    try {
      await salvarFoco(codigo, focoEscolhido);
      setFocoAtual(focoEscolhido);
      setFocoMsg({ ok: true, texto: "Foco salvo." });
    } catch (e) {
      setFocoMsg({ ok: false, texto: e instanceof Error && e.message ? e.message : "Não foi possível salvar o foco." });
    } finally {
      setGravandoFoco(false);
    }
  }

  // ---- Salvar alterações: PUT /api/editar, depois o material extra (como o EditModal)
  async function salvar() {
    if (!titulo.trim()) { setErro("O título é obrigatório."); return; }
    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      let capaBase64: string | undefined;
      let capaMimeType: string | undefined;
      if (capaArquivo) { capaBase64 = await arquivoParaBase64(capaArquivo); capaMimeType = capaArquivo.type; }
      const audioEnviado = categoria === "musicas" && audioArquivo ? await enviarAudio(audioArquivo, titulo.trim(), andar("Enviando o áudio")) : null;
      const audioUrl = audioParaGravar(categoria, audioEnviado, audioLink, item.fields?.audioUrl);
      let encarteFinal: string[] | undefined;
      if (categoria === "albuns") {
        // Uma barra só para o lote: cada imagem ocupa a sua fatia, e a barra nunca anda para trás.
        // Em fila (não em paralelo), senão as fatias se atropelariam e o número deixaria de ser real.
        const novas: string[] = [];
        for (const [i, f] of encarteNovos.entries()) {
          novas.push(await enviarImagemEncarte(f, nomeImagemEncarte(i, artista, titulo, Date.now()), (a) => andar(`Enviando o encarte (${i + 1} de ${encarteNovos.length})`)(fatia(i, encarteNovos.length, a))));
        }
        encarteFinal = [...encarte, ...novas];
      }
      const avisoVideo = categoria === "videos" ? await trocarVideo() : "";
      // A capa nova viaja dentro deste PUT, em Base64: quando há uma, o corpo é quase só ela, então
      // a porcentagem daqui é a da capa subindo. Sem capa nova o corpo é pequeno e nada é mostrado.
      const r = await postarComProgresso(
        "/api/editar",
        JSON.stringify(corpoSalvarEdicao({ categoria, item, titulo, descricao, artista, letra, audioUrl, encarte: encarteFinal, capaBase64, capaMimeType })),
        { metodo: "PUT", cabecalhos: { "Content-Type": "application/json" }, aoAndar: capaBase64 ? andar("Enviando a capa") : undefined },
      );
      const json = lerCorpo(r.texto);
      if (r.status < 200 || r.status >= 300 || !json?.success) throw new Error(json?.error || "Erro ao salvar edições.");
      let aviso: string | null = avisoVideo ? ` Atenção: ${avisoVideo}` : null;
      if (item.codigoUnico && categoria !== "videos") {
        const gravou = await saveExtraMaterial(item.codigoUnico, categoria === "albuns" ? "album" : "musica", {
          shop: extra.shopAtivo ? extra.shop : [],
          info: extra.infoAtivo ? extra.info : "",
          arte: extra.visualAtivo ? extra.arte : [],
        }).catch(() => false);
        if (!gravou) aviso = " Atenção: o material extra (Shop, Info, Visual) não foi gravado.";
      }
      setSucesso(`Lançamento atualizado com sucesso!${aviso ?? ""}`);
      setEncarteNovos([]);
      setTimeout(() => vivo.current && aoSalvo(), aviso ? 3500 : 1200);
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : "Erro durante o salvamento.");
    } finally {
      setSalvando(false);
      setEnvio(null);
    }
  }

  return {
    categoria, artista, item, setItem, topicId,
    titulo, setTitulo, descricao, setDescricao, letra, setLetra, extra, setExtra,
    capaArquivo, capaPrevia, escolherCapa, recorteDoVideo,
    audioArquivo, setAudioArquivo, audioLink, setAudioLink,
    videoArquivo, escolherVideo, videoLink, setVideoLink, videoMusicas, setVideoMusicas, erroVideo,
    encarte, setEncarte, encarteNovos, setEncarteNovos,
    salvando, sucesso, erro, setErro, salvar, envio,
    faixas, setFaixas, carregandoFaixas, gravandoOrdem, erroOrdem, semAlbum, enviandoAudioFaixa, carregarFaixas,
    mover, irParaPosicao, salvarLetraDaFaixa, adicionarFaixa,
    focoAtual, carregandoFoco, focoEscolhido, setFocoEscolhido, gravandoFoco, focoMsg, gravarFoco,
  };
}

export type EditorEstado = ReturnType<typeof useEditorLancamento>;
