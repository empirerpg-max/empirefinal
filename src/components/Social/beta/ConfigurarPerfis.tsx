// Configurar meus perfis (fase 4, Task 15; spec 5.6.3, protótipo pages.meuPerfilSocial): UMA tela para os 3 perfis do artista.
// Escolhe o artista (chips); a chave "Mesma foto e bio nas 3 redes" já vem ligada para quem não personalizou; cada rede tem
// @, foto, bio e o "Seguindo" digitado; rede sem perfil mostra "Não configurado". Entra por 3 caminhos (aba Perfis, "Editar
// perfil desta rede" no perfil e a linha do Meu Império) e o voltar leva sempre à tela de onde se veio (é uma rota, não uma camada;
// só o recorte da foto é camada, com `useHistoryOverlay`).
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ImageIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { opcoesConsulta } from "@/lib/consultas";
import { useImageCrop } from "@/hooks/use-image-crop";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { enviarParaDrive } from "@/lib/envioComProgresso";
import { FaixaEnvio, type EnvioEmAndamento } from "@/components/Beta/FaixaEnvio";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { SmartImg } from "@/components/SmartImg";
import { chaveLigadaPorPadrao, copiarFotoEBioParaTodas, naoConfigurado, rascunhoDoPerfil, REDES_CONFIG, type RascunhoRede } from "@/lib/social/configurarPerfis";
import type { PerfilSocialApi } from "@/lib/social/perfil";
import { useContextoSocial } from "./useContextoSocial";

const norm = (s: string) => (s || "").trim().toLowerCase();
const CAMPO = "min-h-11 w-full min-w-0 rounded-xl bg-superficie-2 px-3 text-[14px] text-foreground outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60";

type Rascunhos = Record<string, RascunhoRede>;

export function ConfigurarPerfis({ artista: artistaDaUrl, rede: redeDaUrl }: { artista?: string; rede?: string }) {
  const navigate = useNavigate();
  const social = useContextoSocial();
  const { myTgId, admin, contexto, profiles } = social;
  const donos = useMemo(() => (contexto.data?.arts ?? []).map((a) => a.nome), [contexto.data]);
  const opcoesArtista = useMemo(() => {
    const lista = [...donos];
    if (artistaDaUrl && admin && !lista.some((n) => norm(n) === norm(artistaDaUrl))) lista.push(artistaDaUrl);
    return lista;
  }, [donos, artistaDaUrl, admin]);
  const [artistaEscolhido, setArtistaEscolhido] = useState<string | null>(null);
  const artista = artistaEscolhido ?? opcoesArtista.find((n) => norm(n) === norm(artistaDaUrl ?? "")) ?? opcoesArtista[0] ?? "";
  const [redeAtual, setRedeAtual] = useState<string>(REDES_CONFIG.find((r) => norm(r) === norm(redeDaUrl ?? "")) ?? "Instagram");

  if (contexto.isPending && !!myTgId) return <EsqueletoTela forma="lista" abas={false} />;
  if (!artista) {
    return (
      <main data-tela="social-config" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-32">
        <Cabecalho aoVoltar={() => voltar(navigate)} />
        <p className="mx-4 break-words text-[14px] text-texto-secundario">Você ainda não tem artista para configurar perfis.</p>
      </main>
    );
  }
  return (
    <Formulario
      key={artista}
      artista={artista}
      opcoesArtista={opcoesArtista}
      aoEscolherArtista={setArtistaEscolhido}
      redeAtual={redeAtual}
      aoMudarRede={setRedeAtual}
      perfis={(profiles as PerfilSocialApi[]).filter((p) => norm(p.artista) === norm(artista))}
      myTgId={myTgId}
    />
  );
}

function voltar(navigate: ReturnType<typeof useNavigate>) {
  if (window.history.length > 1) window.history.back();
  else void navigate({ to: "/social" });
}

function Cabecalho({ aoVoltar }: { aoVoltar: () => void }) {
  return (
    <div className="mx-2 mb-1 mt-1.5 flex min-w-0 items-center gap-1">
      <button type="button" aria-label="Voltar" onClick={aoVoltar} className={`grid size-11 shrink-0 place-items-center rounded-full text-foreground ${CLASSE_TOQUE}`}>
        <ArrowLeft aria-hidden="true" className="size-6" />
      </button>
      <h1 className="min-w-0 flex-1 break-words text-[20px] font-bold leading-tight text-foreground">Configurar meus perfis</h1>
    </div>
  );
}

function Formulario({ artista, opcoesArtista, aoEscolherArtista, redeAtual, aoMudarRede, perfis, myTgId }: {
  artista: string;
  opcoesArtista: string[];
  aoEscolherArtista: (n: string) => void;
  redeAtual: string;
  aoMudarRede: (r: string) => void;
  perfis: PerfilSocialApi[];
  myTgId: string;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const porRede = (r: string) => perfis.find((p) => norm(p.rede) === norm(r));
  // O digitado de verdade (sem somar os seguidos reais) vem do servidor, só para as redes que já têm perfil.
  const digitados = useQuery({
    queryKey: ["social", "perfil-digitado", artista],
    queryFn: async () => {
      const saida: Record<string, number> = {};
      await Promise.all(perfis.map(async (p) => {
        const r = await (api as any).perfilSocial({ artista, rede: p.rede });
        if (r?.ok && typeof r.seguindoDigitado === "number") saida[p.rede] = r.seguindoDigitado;
      }));
      return saida;
    },
    ...opcoesConsulta("social"),
  });
  const [rascunhos, setRascunhos] = useState<Rascunhos>(() => Object.fromEntries(REDES_CONFIG.map((r) => [r, rascunhoDoPerfil(porRede(r))])));
  const [tocadas, setTocadas] = useState<Set<string>>(new Set());
  const [mesma, setMesma] = useState(() => chaveLigadaPorPadrao(perfis));
  const [salvando, setSalvando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [envio, setEnvio] = useState<EnvioEmAndamento | null>(null);
  const { cropModal, cropImage } = useImageCrop({ targetW: 400, targetH: 400, shape: "circle", title: "Editar foto de perfil" }, true);

  // O número digitado chega depois; só entra nas redes que a pessoa ainda não mexeu.
  useEffect(() => {
    if (!digitados.data) return;
    setRascunhos((atual) => {
      const novo = { ...atual };
      for (const [rede, n] of Object.entries(digitados.data!)) if (!tocadas.has(rede)) novo[rede] = { ...novo[rede], seguindo: String(n) };
      return novo;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digitados.data]);

  const atual = rascunhos[redeAtual];
  function mudar(campo: keyof RascunhoRede, valor: string) {
    setRascunhos((r) => {
      const prox = { ...r, [redeAtual]: { ...r[redeAtual], [campo]: valor } };
      return mesma && (campo === "avatar" || campo === "bio") ? copiarFotoEBioParaTodas(prox, redeAtual) : prox;
    });
    if (campo === "seguindo") setTocadas((t) => new Set(t).add(redeAtual));
  }
  function alternarChave() {
    const nova = !mesma;
    setMesma(nova);
    if (nova) setRascunhos((r) => copiarFotoEBioParaTodas(r, redeAtual));
  }

  async function escolherFoto(file: File) {
    const recortada = await cropImage(file);
    if (!recortada) return;
    setEnviando(true);
    try {
      // Mesmo corpo e mesma rota de antes; o que mudou é a porcentagem real (ver src/lib/envioComProgresso.ts).
      const { url, erro } = await enviarParaDrive(recortada, "socialAvatars", { aoAndar: (a) => setEnvio({ rotulo: "Enviando a foto", ...a }) });
      if (url) mudar("avatar", url);
      else toast.error(erro || "Não deu pra enviar a foto. Tenta de novo.");
    } finally {
      setEnviando(false);
      setEnvio(null);
    }
  }

  async function salvar() {
    if (salvando) return;
    setSalvando(true);
    try {
      // Só as redes que existem ou que a pessoa preencheu (@ além do "@"); com a chave ligada, foto e bio já estão iguais nas 3.
      const redes = REDES_CONFIG.filter((r) => !!porRede(r) || rascunhos[r].handle.replace(/^@+/, "").trim() !== "");
      if (redes.length === 0) {
        toast.error("Digite o @ de pelo menos uma rede.");
        return;
      }
      for (const rede of redes) {
        const r = rascunhos[rede];
        const existe = !!porRede(rede);
        const payload: Record<string, unknown> = { artista, rede, handle: r.handle || "@", avatar_url: r.avatar, bio: r.bio };
        // Criação pede o "seguindo"; na edição só vai se a pessoa mexeu (senão o digitado fica como está).
        if (!existe || tocadas.has(rede)) payload.seguindo = parseInt(r.seguindo.replace(/\D/g, ""), 10) || 0;
        const res = await api.salvarPerfilSocial(payload, myTgId);
        if (!res?.ok) throw new Error(res?.erro || "falhou");
      }
      haptic.success();
      await Promise.all([qc.invalidateQueries({ queryKey: ["social", "contexto"] }), qc.invalidateQueries({ queryKey: ["social", "perfil"] }), qc.invalidateQueries({ queryKey: ["social", "perfil-digitado"] })]);
      toast.success("Perfis salvos");
      voltar(navigate);
    } catch {
      toast.error("Não deu pra salvar. Tenta de novo.");
    } finally {
      setSalvando(false);
    }
  }

  const semPerfil = naoConfigurado(porRede(redeAtual)) && atual.handle.replace(/^@+/, "").trim() === "";
  return (
    <main data-tela="social-config" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-32">
      <div className="mx-auto w-full min-w-0 max-w-[640px]">
        <Cabecalho aoVoltar={() => voltar(navigate)} />
        {opcoesArtista.length > 1 && (
          <ScrollRow rotulo="Artista" selecionado={artista} className="mb-3">
            {opcoesArtista.map((n, i) => (
              <div key={n} data-scroll-item={n} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""} ${i === opcoesArtista.length - 1 ? "pr-4" : ""}`}>
                <button type="button" aria-pressed={norm(n) === norm(artista)} data-artista={n} onClick={() => aoEscolherArtista(n)} className={classePilula(norm(n) === norm(artista))}>
                  <IndicadorPilula ativa={norm(n) === norm(artista)} grupo="config-artista" />
                  <RotuloPilula>{n}</RotuloPilula>
                </button>
              </div>
            ))}
          </ScrollRow>
        )}
        {opcoesArtista.length === 1 && <p className="mx-4 mb-3 break-words text-[13px] text-texto-secundario">Artista: <b className="text-foreground">{artista}</b></p>}

        <button type="button" role="switch" aria-checked={mesma} data-chave="mesma-foto-bio" onClick={alternarChave} className={`mx-4 mb-3 flex min-h-11 w-[calc(100%-2rem)] min-w-0 items-center justify-between gap-3 rounded-xl bg-superficie-1 px-3 text-left ${CLASSE_TOQUE}`}>
          <span className="min-w-0 flex-1 break-words text-[14px] font-semibold text-foreground">Mesma foto e bio nas 3 redes</span>
          <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${mesma ? "justify-end bg-destaque" : "justify-start bg-superficie-3"}`}>
            <span className="size-5 rounded-full bg-white" />
          </span>
        </button>

        <ScrollRow rotulo="Rede" selecionado={redeAtual} className="mb-3">
          {REDES_CONFIG.map((r, i) => (
            <div key={r} data-scroll-item={r} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""} ${i === REDES_CONFIG.length - 1 ? "pr-4" : ""}`}>
              <button type="button" aria-pressed={r === redeAtual} data-rede={r} onClick={() => aoMudarRede(r)} className={classePilula(r === redeAtual)}>
                <IndicadorPilula ativa={r === redeAtual} grupo="config-rede" />
                <RotuloPilula>{r}</RotuloPilula>
              </button>
            </div>
          ))}
        </ScrollRow>

        <section aria-label={`Perfil no ${redeAtual}`} data-rede-form={redeAtual} className="mx-4 min-w-0 space-y-3">
          {semPerfil && <p data-nao-configurado="" className="text-[13px] font-semibold text-queda">Não configurado</p>}
          <label className="block min-w-0 space-y-1">
            <span className="text-[12px] font-bold text-texto-secundario">@ no {redeAtual}</span>
            <input value={atual.handle} onChange={(e) => mudar("handle", e.target.value)} placeholder="@usuario" aria-label={`@ no ${redeAtual}`} className={CAMPO} />
          </label>
          <div className="flex min-w-0 items-center gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-full bg-superficie-2">
              {atual.avatar && <SmartImg src={atual.avatar} alt="" className="size-full object-cover" />}
            </div>
            <label className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-superficie-2 px-3 text-[14px] font-semibold text-foreground ${enviando ? "pointer-events-none opacity-60" : ""}`}>
              <ImageIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 break-words">{enviando ? "Enviando..." : atual.avatar ? "Trocar foto" : "Selecionar do dispositivo"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void escolherFoto(f); }} />
            </label>
          </div>
          <FaixaEnvio envio={envio} />
          <label className="block min-w-0 space-y-1">
            <span className="text-[12px] font-bold text-texto-secundario">Bio</span>
            <textarea value={atual.bio} onChange={(e) => mudar("bio", e.target.value)} rows={3} aria-label="Bio" className={`${CAMPO} py-2`} />
          </label>
          <label className="block min-w-0 space-y-1">
            <span className="text-[12px] font-bold text-texto-secundario">Seguindo</span>
            <input value={atual.seguindo} inputMode="numeric" onChange={(e) => mudar("seguindo", e.target.value.replace(/\D/g, ""))} aria-label="Seguindo" className={CAMPO} />
          </label>
        </section>

        <div className="mx-4 mt-5">
          <button type="button" data-salvar-perfis="" disabled={salvando || enviando} onClick={() => void salvar()} className={`flex min-h-11 w-full min-w-0 items-center justify-center rounded-full bg-destaque px-4 text-[15px] font-bold text-destaque-foreground disabled:opacity-60 ${CLASSE_TOQUE}`}>
            <span className="min-w-0 break-words">{salvando ? "Salvando..." : "Salvar"}</span>
          </button>
        </div>
      </div>
      {cropModal}
    </main>
  );
}
