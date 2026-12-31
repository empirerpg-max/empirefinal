// Estado da tela "Lançar faixa de álbum" do Beta (fase 8, entrega 4a): o artista, as faixas
// pendentes dele, a faixa escolhida e o que se preenche para lançá-la. As regras de jogo moram em `src/lib/gestao/faixaAlbum.ts`.
import { useEffect, useRef, useState } from "react";
import { useTelegramUser } from "@/lib/telegram";
import { lerFoco, salvarFoco } from "@/lib/focoMusica";
import { driveImg } from "@/lib/api";
import { emptyExtraMaterialEditorValue, fetchExtraMaterial, saveExtraMaterial, type ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import { enviarParaDrive } from "@/lib/envioComProgresso";
import type { EnvioEmAndamento } from "@/components/Beta/FaixaEnvio";
import { MAX_PARTICIPANTES, exigeFoco, filtrarFaixas, mensagemPosPublicacao, montarPayload, montarResumo, subirArquivosFaixa, validarFaixaAlbum, valoresDaFaixa, type FaixaPendente, type FormularioFaixa } from "@/lib/gestao/faixaAlbum";

export type EstadoFaixaAlbum = {
  artista: string;
  /** Trocar de artista derruba a faixa escolhida: ela é do artista anterior. */
  setArtista: (v: string) => void;
  artistasDoJogador: string[];
  busca: string;
  setBusca: (v: string) => void;
  /** Faixas de álbum ainda sem tópico do artista escolhido, de todos os álbuns, já filtradas pela busca. */
  faixas: FaixaPendente[];
  /** O artista não tem faixa pendente nenhuma (não é a busca que escondeu nem leitura que falhou). */
  semPendentes: boolean;
  carregandoFaixas: boolean;
  /** A leitura do perfil (sem artista) ou a da lista falhou. */
  erroFaixas: boolean;
  recarregarFaixas: () => void;
  faixa: FaixaPendente | null;
  /** Escolher uma faixa preenche os campos abaixo com o que ela já tem. */
  escolherFaixa: (f: FaixaPendente | null) => void;
  tipoSingle: string;
  setTipoSingle: (v: string) => void;
  tipoMusica: string;
  setTipoMusica: (v: string) => void;
  foco: string;
  setFoco: (v: string) => void;
  /** País já salvo na faixa escolhida: só a administração altera. `null` se não há. */
  focoTravado: string | null;
  participantes: string[];
  trocarParticipante: (i: number, v: string) => void;
  adicionarParticipante: () => void;
  tirarParticipante: (i: number) => void;
  /** Arquivo de capa NOVO; a capa que a faixa já tem não é arquivo e não é reenviada. */
  capa: File | null;
  escolherCapa: (f: File | null) => void;
  /** A capa escolhida ou, sem ela, a que a faixa já tem. */
  previaCapa: string | null;
  audio: File | null;
  escolherAudio: (f: File | null) => void;
  linkAudio: string;
  setLinkAudio: (v: string) => void;
  letra: string;
  setLetra: (v: string) => void;
  /** Botões do tópico (Shop/Info/Visual); quem grava é o "publicar", depois do POST. */
  extra: ExtraMaterialEditorValue;
  setExtra: (v: ExtraMaterialEditorValue) => void;
  /** Os botões já salvos da faixa ainda não chegaram: não há o que editar. */
  carregandoExtra: boolean;
  /** O que está preenchido, do jeito que o envio, a validação e o POST leem. */
  formulario: FormularioFaixa;
  /** Andamento do envio; `null` quando não há envio em curso. */
  envio: EnvioEmAndamento | null;
  /** Sobe os arquivos escolhidos (quem chama é o "publicar"). */
  enviarArquivos: () => ReturnType<typeof subirArquivosFaixa>;
  /** Valida e abre a confirmação com o resumo; sem passar, o motivo vai para `erro`. */
  pedirConfirmacao: () => void;
  fecharResumo: () => void;
  /** Linhas da folha de confirmação; `null` com ela fechada. */
  resumo: { label: string; valor: string }[] | null;
  publicar: () => Promise<void>;
  /** Publicação em curso: nada se edita e nenhuma outra faixa se escolhe. */
  enviando: boolean;
  /** Validação, falha ao publicar, ou o aviso do que não foi junto depois de publicar. */
  erro: string | null;
  sucesso: string | null;
};

export function useFaixaAlbum(artistaInicial?: string): EstadoFaixaAlbum {
  const { user, ready } = useTelegramUser();
  const tgId = user?.id ? String(user.id) : "";
  const [artista, setArtistaLido] = useState(artistaInicial ?? "");
  const [artistasDoJogador, setArtistasDoJogador] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [faixa, setFaixa] = useState<FaixaPendente | null>(null);
  const [tipoSingle, setTipoSingle] = useState("");
  const [tipoMusica, setTipoMusica] = useState("");
  const [participantes, setParticipantes] = useState<string[]>([]);
  const [foco, setFoco] = useState("");
  // O foco salvo lido guarda de QUAL faixa é: resposta atrasada da anterior não trava a de agora.
  const [focoLido, setFocoLido] = useState<{ faixa: FaixaPendente; pais: string } | null>(null);
  const [capaEscolhida, setCapaEscolhida] = useState<{ arquivo: File; url: string } | null>(null);
  const [audio, setAudio] = useState<File | null>(null);
  const [linkAudio, setLinkAudio] = useState("");
  const [letra, setLetra] = useState("");
  // O material é de UMA visita à faixa: o envio de imagem do editor pode terminar depois de a pessoa
  // ter saído dela, e não pode escrever na de agora. `valor` nulo: os botões salvos ainda não chegaram.
  const [material, setMaterial] = useState<{ visita: object; valor: ExtraMaterialEditorValue | null } | null>(null);
  const [envio, setEnvio] = useState<EnvioEmAndamento | null>(null);
  const [resumo, setResumo] = useState<{ label: string; valor: string }[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  // Trava síncrona: `enviando` só vale no próximo render, e dois toques seguidos cabem antes dele.
  const travado = useRef(false);
  const escolherCapa = (f: File | null) => setCapaEscolhida(f ? { arquivo: f, url: URL.createObjectURL(f) } : null);
  // A URL da prévia segura o arquivo na memória até ser revogada: vale só enquanto é a da vez.
  useEffect(() => {
    const url = capaEscolhida?.url;
    if (url) return () => URL.revokeObjectURL(url);
  }, [capaEscolhida]);

  const escolherFaixa = (f: FaixaPendente | null) => {
    // Recado é do que se estava fazendo antes: não segue para a próxima escolha.
    setErro(null);
    setSucesso(null);
    setFaixa(f);
    // Arquivo escolhido é da faixa em que foi escolhido: nunca passa para outra.
    escolherCapa(null);
    setAudio(null);
    setLinkAudio(f?.audioUrl ?? "");
    setMaterial(f ? { visita: {}, valor: f.codigoUnico ? null : emptyExtraMaterialEditorValue() } : null);
    if (!f) return;
    // A letra vai sempre no POST: sem preencher aqui, publicar apagaria a que a faixa já tem.
    setLetra(f.letra || "");
    const v = valoresDaFaixa(f);
    setTipoSingle(v.tipoSingle);
    setTipoMusica(v.tipoMusica);
    setParticipantes(v.participantes);
    setFoco("");
  };

  // O perfil lido guarda de QUEM e de QUAL tentativa ele é. Derivado, e não um booleano: no primeiro
  // efeito ainda não há usuário, e um booleano desligado ali dava o perfil por lido durante a busca.
  const [tentativaPerfil, setTentativaPerfil] = useState(0);
  const chavePerfil = `${tgId}|${tentativaPerfil}`;
  const [perfil, setPerfil] = useState<{ chave: string; erro: boolean; nome?: string } | null>(null);
  const perfilDaVez = perfil?.chave === chavePerfil ? perfil : null;
  // `ready` sempre chega (sem identidade, o app entra como convidado, com `tgId` "guest", que também
  // passa pela busca do perfil).
  const carregandoPerfil = !ready || (!!tgId && !perfilDaVez);

  // Mesma ideia para as faixas: ao trocar de artista, as do anterior somem na hora.
  const [tentativaLista, setTentativaLista] = useState(0);
  const chaveLista = `${artista}|${tentativaLista}`;
  const [lidas, setLidas] = useState<{ chave: string; faixas: FaixaPendente[]; erro: boolean } | null>(null);
  const daVez = lidas?.chave === chaveLista ? lidas : null;

  useEffect(() => {
    let vivo = true;
    if (!tgId) return;
    const chave = `${tgId}|${tentativaPerfil}`;
    fetch(`/api/user/me?telegram_id=${tgId}`, { headers: { "x-telegram-id": tgId } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!data?.success || !data.data) throw new Error(data?.error || "Perfil não veio.");
        if (!vivo) return;
        const associados: string[] = Array.isArray(data.data.associatedArtists) ? data.data.associatedArtists : [];
        setArtistasDoJogador(associados);
        // O artista vindo da URL (`artistaInicial`) vale mais que o do perfil.
        if (!artistaInicial) setArtistaLido(data.data.artistName || associados[0] || "");
        setPerfil({ chave, erro: false, nome: data.data.playerName ? String(data.data.playerName) : "" });
      })
      .catch((err) => {
        console.error("Erro ao carregar perfil:", err);
        if (vivo) setPerfil({ chave, erro: true });
      });
    return () => {
      vivo = false;
    };
  }, [tgId, artistaInicial, tentativaPerfil]);

  useEffect(() => {
    let vivo = true;
    if (!artista) return;
    const chave = `${artista}|${tentativaLista}`;
    fetch(`/api/gestao/faixas-pendentes?artista=${encodeURIComponent(artista)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!data?.success || !Array.isArray(data.data)) throw new Error(data?.error || "Lista não veio.");
        if (vivo) setLidas({ chave, faixas: data.data, erro: false });
      })
      .catch((err) => {
        console.error("Erro ao carregar faixas pendentes:", err);
        if (vivo) setLidas({ chave, faixas: [], erro: true });
      });
    return () => {
      vivo = false;
    };
  }, [artista, tentativaLista]);

  useEffect(() => {
    if (!faixa?.codigoUnico) return;
    lerFoco(faixa.codigoUnico)
      .then((r) => {
        if (r.foco) setFocoLido({ faixa, pais: r.foco.pais });
      })
      // Sem a leitura o campo fica aberto, como na tela de hoje; quem decide na gravação é o servidor.
      .catch((err) => console.error("Erro ao ler o foco:", err));
  }, [faixa]);

  useEffect(() => {
    if (!faixa?.codigoUnico) return;
    // Resposta de uma faixa que já saiu da tela não pode tomar o lugar da de agora.
    let vivo = true;
    const receber = (valor: ExtraMaterialEditorValue) => {
      if (vivo) setMaterial((m) => m && { ...m, valor });
    };
    fetchExtraMaterial(faixa.codigoUnico, "musica")
      .then((d) => receber({ shopAtivo: d.shop.length > 0, shop: d.shop, infoAtivo: !!d.info.trim(), info: d.info, visualAtivo: d.arte.length > 0, arte: d.arte }))
      .catch((err) => {
        console.warn("Erro ao ler os botões do tópico:", err);
        receber(emptyExtraMaterialEditorValue());
      });
    return () => {
      vivo = false;
    };
  }, [faixa]);
  const focoTravado = faixa && focoLido?.faixa === faixa ? focoLido.pais : null;
  const capa = capaEscolhida?.arquivo ?? null;
  const formulario: FormularioFaixa = { artista, faixa, tipoSingle, tipoMusica, participantes, letra, foco, focoTravado, capa, audio, linkAudio };
  const enviarArquivos = async () => {
    const r = await subirArquivosFaixa(
      formulario,
      (file, pasta, nome, aoAndar) => enviarParaDrive(file, pasta, { nome, aoAndar }),
      setEnvio,
    );
    setEnvio(null);
    return r;
  };

  const pedirConfirmacao = () => {
    setErro(null);
    setSucesso(null);
    const msg = validarFaixaAlbum(formulario);
    if (msg) setErro(msg);
    else setResumo(montarResumo(formulario));
  };
  // Mesma ordem do `handlePublicar` do modal de hoje. Tudo o que se grava vem do render em que se
  // confirmou (`formulario`, `material`): o que mudar na tela durante o envio não entra.
  const publicar = async () => {
    if (travado.current || !formulario.faixa) return;
    travado.current = true;
    const extra = material?.valor;
    setResumo(null);
    setEnviando(true);
    setErro(null);
    setSucesso(null);
    try {
      const arq = await enviarArquivos();
      if ("erro" in arq) {
        setErro(arq.erro);
        return;
      }
      const res = await fetch("/api/gestao/faixa/publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(montarPayload(formulario, perfilDaVez?.nome || user?.name || "Jogador", tgId, arq)),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error || "Erro ao lançar a faixa.");

      // Daqui em diante a faixa JÁ está publicada: falha vira aviso. Sem Código único na resposta
      // não há onde gravar os botões nem o foco.
      const codigo: string = data.data?.codigoUnico || "";
      let extraSalvo: boolean | null = null;
      if (extra && (extra.shopAtivo || extra.infoAtivo || extra.visualAtivo)) {
        extraSalvo = codigo
          ? await saveExtraMaterial(codigo, "musica", {
              shop: extra.shopAtivo ? extra.shop : [],
              info: extra.infoAtivo ? extra.info : "",
              arte: extra.visualAtivo ? extra.arte : [],
            }).catch(() => false)
          : false;
      }
      let focoSalvo: boolean | null = null;
      if (exigeFoco(formulario.tipoSingle, formulario.focoTravado) && formulario.foco) {
        focoSalvo = codigo ? await salvarFoco(codigo, formulario.foco).then(() => true, () => false) : false;
      }
      const m = mensagemPosPublicacao({ codigoUnico: codigo, aviso: data.aviso, focoSalvo, extraSalvo });
      escolherFaixa(null);
      setBusca("");
      setTentativaLista((n) => n + 1);
      setSucesso(m.sucesso);
      setErro(m.aviso);
    } catch (err) {
      console.error("Erro ao lançar a faixa:", err);
      setErro(err instanceof Error && err.message ? err.message : "Não foi possível lançar essa faixa.");
    } finally {
      setEnviando(false);
      setEnvio(null);
      travado.current = false;
    }
  };

  // Sem artista, quem pode ter falhado é o perfil; com artista, a tela depende só da lista.
  const erroFaixas = artista ? !!daVez?.erro : !!perfilDaVez?.erro;

  return {
    artista,
    setArtista: (v) => {
      if (v === artista) return;
      setArtistaLido(v);
      escolherFaixa(null);
    },
    artistasDoJogador,
    busca,
    setBusca,
    faixas: filtrarFaixas(daVez?.faixas ?? [], busca),
    semPendentes: !!daVez && !daVez.erro && daVez.faixas.length === 0,
    carregandoFaixas: artista ? !daVez : carregandoPerfil,
    erroFaixas,
    recarregarFaixas: () => {
      if (artista) setTentativaLista((n) => n + 1);
      else setTentativaPerfil((n) => n + 1);
    },
    faixa,
    escolherFaixa,
    tipoSingle,
    setTipoSingle,
    tipoMusica,
    setTipoMusica,
    foco,
    setFoco,
    focoTravado,
    participantes,
    trocarParticipante: (i, v) => setParticipantes((lista) => lista.map((p, idx) => (idx === i ? v : p))),
    adicionarParticipante: () => setParticipantes((lista) => (lista.length < MAX_PARTICIPANTES ? [...lista, ""] : lista)),
    tirarParticipante: (i) => setParticipantes((lista) => lista.filter((_, idx) => idx !== i)),
    capa,
    escolherCapa,
    previaCapa: capaEscolhida?.url ?? driveImg(faixa?.capaUrl, 100) ?? null,
    audio,
    escolherAudio: setAudio,
    linkAudio,
    setLinkAudio,
    letra,
    setLetra,
    extra: material?.valor ?? emptyExtraMaterialEditorValue(),
    setExtra: (valor) => {
      const visita = material?.visita;
      setMaterial((m) => (m && m.visita === visita ? { ...m, valor } : m));
    },
    carregandoExtra: material?.valor === null,
    formulario,
    envio,
    enviarArquivos,
    pedirConfirmacao,
    fecharResumo: () => setResumo(null),
    resumo,
    publicar,
    enviando,
    erro,
    sucesso,
  };
}
