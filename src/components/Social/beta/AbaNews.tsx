// Imprensa › News no Beta (fase 4, Task 16): as matérias que moravam na aba News do Social. Mesmas chamadas, mesmas
// regras de hoje (qualquer um lê e comenta; quem publicou edita e exclui; notícia de ação de turnê abre os comentários da
// turnê). Camadas por cima (leitura, editor, comentários, menu ⋯) usam `useHistoryOverlay` via Folha/ActionSheet.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit, ImageIcon, MessageCircle, MoreHorizontal, Newspaper, Plus, Send, Trash2, UserCircle } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { api, resolveImg, isDirectImageUrl } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { opcoesConsulta } from "@/lib/consultas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { useImageCrop } from "@/hooks/use-image-crop";
import type { Post } from "@/lib/social/tipos";
import { enviarParaDrive, type AoAndar } from "@/lib/envioComProgresso";
import { FaixaEnvio, type EnvioEmAndamento } from "@/components/Beta/FaixaEnvio";
import { FolhaComentarios } from "./FolhaComentarios";
import { useContextoSocial } from "./useContextoSocial";
import type { ContextoSocial } from "./contexto";

export type NewsItem = {
  id: string;
  titulo: string;
  conteudo: string;
  imagem: string;
  autor: string;
  data: string;
  telegramId?: string;
  // Notícia que veio de uma ação de turnê: "Comentar" leva aos comentários daquela turnê.
  origemTipo?: string;
  origemId?: string;
  origemShow?: string;
};

const CHAVE_NEWS = ["social", "news"] as const;
const CAMPO = "w-full rounded-2xl bg-superficie-2 p-3.5 text-base font-medium text-foreground placeholder:text-texto-secundario focus:outline-none focus:ring-1 focus:ring-destaque/60";

// Mesmo corpo e mesma rota de antes; o que mudou é a porcentagem real (ver src/lib/envioComProgresso.ts).
async function enviarImagem(file: File, aoAndar?: AoAndar): Promise<string | null> {
  const { url, erro } = await enviarParaDrive(file, "socialNews", { aoAndar });
  if (url) return url;
  toast.error(erro || "Não deu pra enviar o arquivo. Tenta de novo ou cola o link direto.");
  return null;
}

function Capa({ item, classe, selo }: { item: NewsItem; classe: string; selo?: boolean }) {
  const vazio = (
    <div className="flex h-full w-full items-center justify-center bg-superficie-1">
      <Newspaper aria-hidden="true" className="size-12 text-icone-vazio" />
    </div>
  );
  return (
    <div className={classe}>
      {item.imagem ? <SmartImg src={item.imagem} alt="" className="h-full w-full object-cover" fallback={vazio} /> : vazio}
      {selo && (
        <span className="absolute left-3 top-3 rounded-full bg-destaque px-2.5 py-1 text-[12px] font-black uppercase text-background">Exclusivo</span>
      )}
    </div>
  );
}

/** Link da imagem colada (alternativa ao envio): só vale se terminar em .png/.jpg/.jpeg/.webp e não for do Drive. */
function ColarLinkImagem({ aoAplicar }: { aoAplicar: (url: string) => void }) {
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState(false);
  function confirmar() {
    const v = valor.trim();
    if (!v) return setErro(false);
    if (isDirectImageUrl(v)) {
      aoAplicar(v);
      setErro(false);
    } else setErro(true);
  }
  return (
    <div className="space-y-1">
      <input
        type="url"
        inputMode="url"
        value={valor}
        aria-label="Link da imagem de capa"
        onChange={(e) => {
          setValor(e.target.value);
          if (erro) setErro(false);
        }}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            confirmar();
          }
        }}
        placeholder="ou cole o link da imagem (.png/.jpg)"
        className={CAMPO}
      />
      {erro && <p className="text-[12px] font-bold text-destructive">O link precisa terminar em .png, .jpg ou .jpeg (e não pode ser um link do Drive).</p>}
    </div>
  );
}

export function AbaNews({ postId, aoConsumirPostId }: { postId?: string; aoConsumirPostId?: (id: string) => void } = {}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { myTgId, admin, ativo, meusNomes, profiles } = useContextoSocial();
  const lista = useQuery({
    queryKey: CHAVE_NEWS,
    queryFn: async () => (await (api as any).listarNewsSocial()) as NewsItem[],
    ...opcoesConsulta("social"),
  });
  const news = lista.data ?? [];

  const [lida, setLida] = useState<NewsItem | null>(null);
  const [editor, setEditor] = useState<{ item: NewsItem | null } | null>(null);
  const [comentando, setComentando] = useState<Post | null>(null);
  const [menuDe, setMenuDe] = useState<NewsItem | null>(null);

  const ehMinha = (n: NewsItem) => !!n.telegramId && String(n.telegramId) === String(myTgId || "");

  // Link `?postId=` de uma News (o sino e o Início mandam): abre a matéria uma vez por id.
  const abertoPara = useRef<string | null>(null);
  useEffect(() => {
    if (!postId || !lista.isSuccess || abertoPara.current === postId) return;
    abertoPara.current = postId;
    const achada = news.find((n) => n.id === postId);
    if (achada) setLida(achada);
    aoConsumirPostId?.(postId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, lista.isSuccess, lista.data]);

  const ctx: ContextoSocial = {
    myTgId,
    userId: myTgId,
    admin,
    ativo: ativo ? { nome: ativo.nome, foto: ativo.foto } : null,
    meusNomes,
    profiles,
    abrirComentarios: setComentando,
    editarPost: () => {},
    abrirFoto: () => {},
    abrirTikTok: () => {},
    abrirPerfil: () => {},
  };

  /** Comentar: notícia de turnê leva aos comentários da turnê; as demais abrem os comentários da própria matéria. */
  function comentar(item: NewsItem, fechar: (depois?: () => void) => void) {
    if (item.origemTipo === "tour" && item.origemId) {
      fechar(() =>
        void navigate({
          to: "/tours/$nome",
          params: { nome: item.autor },
          search: { id: item.origemId } as never,
          hash: item.origemShow ? `show-comentar-${item.origemShow}` : undefined,
        } as never),
      );
      return;
    }
    fechar();
    setComentando({
      id: item.id,
      tipo: "News" as never,
      autor: item.autor,
      handle: "",
      texto: item.titulo,
      analytics: { likes: 0, comments: 0, shares: 0 },
      data: item.data,
    });
  }

  async function excluir(item: NewsItem) {
    haptic.selection();
    if (!confirm("Excluir esta matéria? Não dá pra desfazer.")) return;
    const res = await (api as any).excluirNewsSocial(item.id, myTgId);
    if (res?.ok) {
      haptic.success();
      void qc.invalidateQueries({ queryKey: CHAVE_NEWS });
    } else {
      toast.error(res?.error || res?.erro || "Não deu pra excluir a matéria.");
    }
  }

  const acoesMenu: AcaoMenu[] = menuDe
    ? [
        { id: "editar", rotulo: "Editar", icone: Edit, aoEscolher: () => setEditor({ item: menuDe }) },
        { id: "excluir", rotulo: "Excluir", icone: Trash2, destrutiva: true, aoEscolher: () => void excluir(menuDe) },
      ]
    : [];

  return (
    <section data-aba-news="" className="grid min-w-0 gap-4 pb-6">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 className="min-w-0 break-words text-xl font-black uppercase tracking-tight">
          Empire <span className="text-destaque">News</span>
        </h2>
        <button
          type="button"
          onClick={() => {
            haptic.light();
            setEditor({ item: null });
          }}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-destaque px-4 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}
        >
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          <span>Publicar notícia</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {news.map((item) => (
          <article key={item.id} data-news={item.id} className="relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] bg-superficie-1">
            <button type="button" onClick={() => setLida(item)} className="flex min-w-0 flex-col text-left active:scale-[0.99]">
              <Capa item={item} selo classe="relative aspect-[16/9] w-full overflow-hidden bg-superficie-2" />
              <div className="min-w-0 p-4">
                <div className="mb-2 flex min-w-0 items-center gap-2 text-[11px] font-black uppercase tracking-widest text-texto-secundario">
                  <span className="min-w-0 break-words text-destaque">{item.autor}</span>
                  <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-superficie-2" />
                  <span className="shrink-0">{new Date(item.data).toLocaleDateString("pt-BR")}</span>
                </div>
                <h3 className="mb-2 break-words text-lg font-black uppercase leading-tight">{item.titulo}</h3>
                <p className="mb-3 break-words text-[13px] font-medium leading-snug text-texto-secundario">{item.conteudo}</p>
                <div className="flex items-center justify-between border-t border-superficie-2 pt-3">
                  <span className="text-[12px] font-bold uppercase text-texto-secundario">Leitura 2 min</span>
                  <span className="text-xs font-black uppercase text-destaque">Ler matéria</span>
                </div>
              </div>
            </button>
            {ehMinha(item) && (
              <button
                type="button"
                aria-label={`Mais opções da matéria ${item.titulo}`}
                onClick={() => setMenuDe(item)}
                className={`absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-veu-55 text-texto-principal ${CLASSE_TOQUE}`}
              >
                <MoreHorizontal aria-hidden="true" className="size-5" />
              </button>
            )}
          </article>
        ))}
      </div>

      {lista.isPending && <div aria-hidden="true" className="h-40 animate-pulse rounded-[1.75rem] bg-superficie-1 motion-reduce:animate-none" />}
      {lista.isSuccess && news.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Newspaper aria-hidden="true" className="size-10 text-icone-vazio" />
          <p className="text-xs font-black uppercase text-texto-secundario">Sem manchetes no momento</p>
        </div>
      )}
      {lista.isError && <p className="py-6 text-center text-[14px] text-texto-secundario">Não deu para carregar as notícias. Tente de novo em instantes.</p>}

      <Folha aberto={!!lida} titulo="Flash News" aoFechar={() => setLida(null)} movimento="beta" alturaMax="max-h-[92dvh]">
        {(fechar) =>
          lida && (
            <div className="flex min-h-0 min-w-0 flex-col">
              <Capa item={lida} classe="mx-4 aspect-[16/9] shrink-0 overflow-hidden rounded-2xl bg-superficie-2" />
              <div className="min-w-0 overflow-y-auto px-4 pt-4">
                <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-widest text-texto-secundario">
                  <span className="inline-flex min-w-0 items-center gap-1 text-destaque">
                    <span className="min-w-0 break-words">Por {lida.autor}</span>
                    <VerifiedBadge className="size-3.5 shrink-0" />
                  </span>
                  <span>{new Date(lida.data).toLocaleDateString("pt-BR")}</span>
                </div>
                <h2 className="mb-4 break-words text-2xl font-black uppercase leading-tight tracking-tight">{lida.titulo}</h2>
                <p className="whitespace-pre-wrap break-words border-l-2 border-destaque/40 pl-4 text-sm font-medium leading-relaxed text-texto-secundario">{lida.conteudo}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 px-4 pb-4 pt-5">
                <button
                  type="button"
                  onClick={() => comentar(lida, fechar)}
                  className={`flex min-h-11 items-center gap-2 rounded-full bg-superficie-2 px-5 text-sm font-black uppercase ${CLASSE_TOQUE}`}
                >
                  <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
                  <span>Comentar</span>
                </button>
                {ehMinha(lida) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const item = lida;
                        fechar();
                        setEditor({ item });
                      }}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full bg-superficie-2 px-5 text-sm font-black uppercase ${CLASSE_TOQUE}`}
                    >
                      <Edit aria-hidden="true" className="size-4 shrink-0" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const item = lida;
                        fechar();
                        void excluir(item);
                      }}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full bg-destructive/10 px-5 text-sm font-black uppercase text-destructive ${CLASSE_TOQUE}`}
                    >
                      <Trash2 aria-hidden="true" className="size-4 shrink-0" />
                      <span>Excluir</span>
                    </button>
                  </>
                )}
                <button type="button" onClick={() => fechar()} className={`min-h-11 rounded-full bg-destaque px-8 text-sm font-black uppercase text-background ${CLASSE_TOQUE}`}>
                  Fechar
                </button>
              </div>
            </div>
          )
        }
      </Folha>

      <EditorNews
        aberto={!!editor}
        item={editor?.item ?? null}
        myTgId={myTgId}
        ativo={ativo ? { nome: ativo.nome, foto: ativo.foto } : null}
        aoFechar={() => setEditor(null)}
        aoSalvar={() => {
          setEditor(null);
          void qc.invalidateQueries({ queryKey: CHAVE_NEWS });
        }}
      />

      <FolhaComentarios post={comentando} ctx={ctx} aoFechar={() => setComentando(null)} />

      <ActionSheet aberto={!!menuDe} titulo="Opções da matéria" acoes={acoesMenu} aoFechar={() => setMenuDe(null)} />
    </section>
  );
}

function EditorNews({
  aberto,
  item,
  myTgId,
  ativo,
  aoFechar,
  aoSalvar,
}: {
  aberto: boolean;
  item: NewsItem | null;
  myTgId: string;
  ativo: { nome: string; foto?: string } | null;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [imagem, setImagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [envio, setEnvio] = useState<EnvioEmAndamento | null>(null);
  const [salvando, setSalvando] = useState(false);
  const { cropModal, cropImage } = useImageCrop({ targetW: 1200, targetH: 675, shape: "square", title: "Editar capa da notícia" }, true);

  // Ao abrir: campos da matéria editada (ou vazios para uma nova).
  useEffect(() => {
    if (!aberto) return;
    setTitulo(item?.titulo ?? "");
    setConteudo(item?.conteudo ?? "");
    setImagem(item?.imagem ?? "");
  }, [aberto, item]);

  async function salvar() {
    if (!titulo.trim() || !conteudo.trim() || salvando) return;
    setSalvando(true);
    try {
      if (item) {
        const res = await (api as any).editarNewsSocial(item.id, titulo, conteudo, imagem, myTgId);
        if (res?.ok) {
          haptic.success();
          aoSalvar();
        } else toast.error(res?.error || "Não deu para salvar a matéria. Tente de novo.");
        return;
      }
      if (!ativo) return;
      const res = await (api as any).salvarNewsSocial({ titulo, conteudo, imagem, autor: ativo.nome }, myTgId);
      if (res?.ok) {
        haptic.success();
        aoSalvar();
      } else toast.error(res?.error || "Não deu para publicar a matéria. Tente de novo.");
    } catch {
      toast.error("Não deu para salvar a matéria. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Folha aberto={aberto} titulo={item ? "Editar Matéria" : "Nova Matéria"} aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[92dvh]">
        {() => (
          <div className="grid min-w-0 gap-4 overflow-y-auto px-4 pb-4">
            <label className="grid gap-1.5">
              <span className="text-[12px] font-black uppercase text-texto-secundario">Título da matéria:</span>
              <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Manchete impactante..." className={CAMPO} />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-black uppercase text-texto-secundario">Conteúdo:</span>
              <textarea value={conteudo} onChange={(e) => setConteudo(e.target.value)} placeholder="O que está acontecendo?" className={`${CAMPO} h-32 resize-none`} />
            </label>
            <div className="grid gap-1.5">
              <p className="text-[12px] font-black uppercase text-texto-secundario">Imagem de capa:</p>
              {imagem && (
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-superficie-2">
                  <img src={resolveImg(imagem)} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                </div>
              )}
              <label className={`${CAMPO} flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center ${enviando ? "pointer-events-none opacity-60" : ""}`}>
                <ImageIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{enviando ? "Enviando..." : imagem ? "Trocar imagem" : "Selecionar do dispositivo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const recortada = await cropImage(file);
                    if (!recortada) return;
                    setEnviando(true);
                    const url = await enviarImagem(recortada, (a) => setEnvio({ rotulo: "Enviando a imagem de capa", ...a }));
                    if (url) setImagem(url);
                    setEnviando(false);
                    setEnvio(null);
                  }}
                />
              </label>
              <FaixaEnvio envio={envio} />
              <ColarLinkImagem aoAplicar={setImagem} />
            </div>
            {!item && (
              <div className="flex min-w-0 items-center gap-2.5 rounded-xl bg-superficie-1 p-3">
                <div className="size-7 shrink-0 overflow-hidden rounded-full bg-superficie-2">
                  <SmartImg src={ativo?.foto} alt="" className="h-full w-full object-cover" fallback={<UserCircle className="size-full text-texto-secundario/40" />} />
                </div>
                <p className="min-w-0 break-words text-[12px] font-black uppercase text-texto-secundario">
                  Publicar como <span className="text-foreground">{ativo?.nome}</span>
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={salvando || !titulo.trim() || !conteudo.trim() || (!item && !ativo)}
              className={`flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-destaque p-4 font-black uppercase tracking-wide text-background disabled:opacity-50 ${CLASSE_TOQUE}`}
            >
              <span>{salvando ? "Salvando..." : item ? "Salvar alterações" : "Publicar News"}</span>
              <Send aria-hidden="true" className="size-4 shrink-0" />
            </button>
          </div>
        )}
      </Folha>
      {cropModal}
    </>
  );
}
