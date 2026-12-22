import { useEffect, useState } from "react";
import { User, Crown, Pencil, X, Check, ImageIcon, Loader2, Cake } from "lucide-react";
import { haptic, type TgUser } from "@/lib/telegram";
import { driveImg, driveRawImg, type NivelJogador } from "@/lib/api";
import { setStoredLogin, type LoginResult } from "@/components/LoginScreen";
import { toast } from "sonner";
import { iniciaisDe } from "@/lib/casca/iniciais";

const MESES_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

// Usuários!Aniversário guarda "DD/MM" (sem ano) — aceita também
// AAAA-MM-DD por compatibilidade com qualquer linha antiga nesse formato.
function formatAniversario(valor: string): string {
  const br = valor.match(/^(\d{1,2})\/(\d{1,2})$/);
  const iso = valor.match(/^\d{4}-(\d{2})-(\d{2})$/);
  const dia = br ? Number(br[1]) : iso ? Number(iso[2]) : null;
  const mes = br ? Number(br[2]) : iso ? Number(iso[1]) : null;
  if (!dia || !mes || mes < 1 || mes > 12) return valor;
  return `${dia} de ${MESES_PT[mes - 1]}`;
}

/**
 * Cartão de nível e prestígio (badge, barra e texto do próximo nível).
 * Na versão anterior fica dentro do cabeçalho; no Meu Império, no grupo
 * "Nível e prestígio".
 */
export function CartaoNivel({
  nivel,
  className = "mt-4 w-full max-w-xs flex items-center gap-3 bg-superficie-1 border border-linha rounded-2xl p-3",
}: {
  nivel: NivelJogador;
  className?: string;
}) {
  if (!nivel.nivelAtual) return null;
  return (
    <div className={className}>
      {nivel.nivelAtual.badge ? (
        <img
          src={driveRawImg(nivel.nivelAtual.badge)}
          alt={nivel.nivelAtual.nome}
          referrerPolicy="no-referrer"
          className="size-14 object-contain flex-shrink-0"
        />
      ) : (
        <Crown className="size-8 text-primary flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0 text-left">
        <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider truncate">
          Nível {nivel.nivelAtual.nivel} · {nivel.nivelAtual.fase}
        </p>
        <p className="text-sm font-black uppercase truncate">{nivel.nivelAtual.nome}</p>
        <div className="mt-1.5 h-1.5 rounded-full bg-superficie-2 overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.round(nivel.progresso * 100)}%` }}
          />
        </div>
        <p className="mt-1 text-[10px] font-medium text-muted-foreground">
          {nivel.proximoNivel
            ? `${nivel.prestigioAtual} / ${nivel.proximoNivel.prestigio} prestígio pro próximo nível`
            : `${nivel.prestigioAtual} prestígio · nível máximo`}
        </p>
      </div>
    </div>
  );
}

/**
 * Cartão de nível do Meu Império no Beta (protótipo `.card` + `.lvl`): nível e
 * nome, prestígio atual / próximo, barra em degradê e a dica de como ganhar.
 */
export function CartaoNivelBeta({ nivel }: { nivel: NivelJogador }) {
  if (!nivel.nivelAtual) return null;
  return (
    <div className="min-w-0 rounded-[22px] bg-superficie-1 p-3.5">
      <div className="flex min-w-0 justify-between gap-2 text-[12.5px]">
        <b className="min-w-0 truncate font-bold">
          Nível {nivel.nivelAtual.nivel} · {nivel.nivelAtual.nome}
        </b>
        <span className="shrink-0 text-texto-secundario">
          {nivel.proximoNivel
            ? `${nivel.prestigioAtual.toLocaleString("pt-BR")} / ${nivel.proximoNivel.prestigio.toLocaleString("pt-BR")}`
            : `${nivel.prestigioAtual.toLocaleString("pt-BR")} · máximo`}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-[3px] bg-superficie-2">
        <div
          className="h-full bg-gradient-to-r from-destaque to-fundo-ciano-400"
          style={{ width: `${Math.round(nivel.progresso * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-[12.5px] text-texto-secundario">
        Ganhe prestígio comentando, postando e lançando.
      </p>
    </div>
  );
}

/**
 * Cabeçalho do /perfil de hoje: foto (com corte), nome, tipo de perfil,
 * aniversário, nível (opcional) e "Editar Perfil" com a edição inline.
 */
export function Cabecalho({
  login,
  setLogin,
  user,
  nivel,
  cropImage,
  mostrarNivel = true,
  variante = "anterior",
}: {
  login: LoginResult | null;
  setLogin: (l: LoginResult) => void;
  user: TgUser | null;
  nivel: NivelJogador | null;
  cropImage: (file: File) => Promise<File | null>;
  mostrarNivel?: boolean;
  /** "beta": botões e o seletor de foto com alvo de 44 px (o resto igual). */
  variante?: "anterior" | "beta";
}) {
  const beta = variante === "beta";
  // "sized" (thumbnail público lh3.googleusercontent.com, mais rápido) →
  // "raw" (proxy autenticado /api/media/image, funciona mesmo se o arquivo
  // do Drive não estiver compartilhado publicamente — caso do jogador
  // Gilson, cuja foto foi colada manualmente na planilha sem "Qualquer
  // pessoa com o link") → "falhou" (ícone placeholder). Mesmo padrão de
  // fallback já usado em TopicThumbImg (Forum.tsx) e AlbumCoverImg
  // (AlbumList.tsx).
  const [fotoStage, setFotoStage] = useState<"sized" | "raw" | "falhou">("sized");
  // Sem isso, salvar uma foto nova (ou o heartbeat trazer uma trocada na
  // planilha) ficava preso no estágio da foto ANTERIOR — o cascata só
  // reagia a erro de carregamento, nunca a troca de URL.
  useEffect(() => {
    setFotoStage("sized");
  }, [login?.fotoPerfil]);
  const [isEditing, setIsEditing] = useState(false);
  const [editNome, setEditNome] = useState("");
  const [editFoto, setEditFoto] = useState("");
  const [editAniversario, setEditAniversario] = useState("");
  // Mesmo cascata, mas pro preview da foto sendo editada (editFoto) — antes
  // era um <img> sem fallback nenhum, então uma foto colada manualmente na
  // planilha sem "qualquer pessoa com o link" aparecia quebrada no editor.
  const [editFotoStage, setEditFotoStage] = useState<"sized" | "raw" | "falhou">("sized");
  useEffect(() => {
    setEditFotoStage("sized");
  }, [editFoto]);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [savingPerfil, setSavingPerfil] = useState(false);

  const startEditing = () => {
    haptic.light();
    setEditNome(login?.nome || "");
    setEditFoto(login?.fotoPerfil || "");
    setEditAniversario(login?.aniversario || "");
    setIsEditing(true);
  };

  const handleUploadFoto = async (file: File) => {
    setUploadingFoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "playerAvatars");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) {
        setEditFoto(data.data.fileUrl);
      } else {
        toast.error("Não foi possível enviar a foto.");
      }
    } catch {
      toast.error("Não foi possível enviar a foto.");
    } finally {
      setUploadingFoto(false);
    }
  };

  const handleSavePerfil = async () => {
    if (!login?.usuario || savingPerfil) return;
    setSavingPerfil(true);
    try {
      const res = await fetch("/api/auth/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario: login.usuario,
          nome: editNome,
          fotoPerfil: editFoto,
          aniversario: login.aniversario ? undefined : editAniversario,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setStoredLogin(json.data);
        setLogin(json.data);
        setIsEditing(false);
        haptic.success();
        toast.success("Perfil atualizado.");
      } else {
        toast.error(json?.error || "Não foi possível salvar o perfil.");
      }
    } catch {
      toast.error("Erro de conexão ao salvar o perfil.");
    } finally {
      setSavingPerfil(false);
    }
  };

  if (beta && !isEditing) {
    // Protótipo (Meu Império): foto de 64 px à esquerda, nome, "@usuário · tipo" e Editar.
    const nome = login?.nome || user?.name || "Jogador";
    const foto = login?.fotoPerfil || user?.photo_url || "";
    return (
      <header className="flex min-w-0 items-center gap-3.5 pt-1.5">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-destaque to-fundo-ciano-400 text-[22px] font-bold text-sobre-destaque-2 ring-2 ring-destaque ring-offset-2 ring-offset-background">
          {foto && fotoStage !== "falhou" ? (
            <img
              src={fotoStage === "raw" ? driveRawImg(foto) : driveImg(foto, 200)}
              className="size-16 rounded-full object-cover"
              alt={nome}
              referrerPolicy="no-referrer"
              onError={() => setFotoStage((st) => (st === "sized" ? "raw" : "falhou"))}
            />
          ) : (
            <span aria-hidden="true">{iniciaisDe(nome) || <User className="size-7" />}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-bold leading-tight">{nome}</h1>
          <p className="truncate text-[12.5px] text-texto-secundario">
            {[login?.usuario ? `@${login.usuario}` : "", login?.tipoPerfil || ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {login?.aniversario && (
            <p className="flex min-w-0 items-center gap-1 text-[11px] text-texto-secundario">
              <Cake className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{formatAniversario(login.aniversario)}</span>
            </p>
          )}
        </div>
        {login?.usuario && (
          <button
            type="button"
            onClick={startEditing}
            className="relative shrink-0 min-h-11 px-4 text-xs font-bold before:content-[''] before:absolute before:inset-x-0 before:inset-y-1.5 before:rounded-full before:bg-superficie-2 active:scale-[0.97] transition-[scale] [&>*]:relative"
          >
            <span>Editar</span>
          </button>
        )}
      </header>
    );
  }

  return (
    <header className="flex flex-col items-center text-center mb-8">
      {isEditing ? (
        <>
          <div className="relative mb-4">
            <div className="size-24 rounded-full bg-primary/20 border-2 border-primary/30 grid place-items-center overflow-hidden">
              {editFoto && editFotoStage !== "falhou" ? (
                <img
                  src={editFotoStage === "raw" ? driveRawImg(editFoto) : driveImg(editFoto, 200)}
                  className="size-24 rounded-full object-cover"
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setEditFotoStage((s) => (s === "sized" ? "raw" : "falhou"))}
                />
              ) : (
                <User className="size-10 text-primary" />
              )}
            </div>
            <label
              className={
                beta
                  ? "absolute -bottom-1 -right-1 size-11 rounded-full bg-primary text-primary-foreground grid place-items-center border-2 border-background cursor-pointer active:scale-90 transition-transform"
                  : "absolute -bottom-1 -right-1 size-9 rounded-full bg-primary text-primary-foreground grid place-items-center border-2 border-background cursor-pointer active:scale-90 transition-transform"
              }
            >
              {uploadingFoto ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingFoto}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const cropped = await cropImage(file);
                  if (cropped) handleUploadFoto(cropped);
                }}
              />
            </label>
          </div>
          <input
            type="text"
            value={editNome}
            onChange={(e) => setEditNome(e.target.value)}
            placeholder="Seu nome"
            className="w-full max-w-[16rem] px-4 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm text-center font-black uppercase outline-none focus:border-primary/50 transition"
          />
          <p className="text-[10px] text-muted-foreground/70 mb-3 max-w-[16rem]">
            Esse é também o usuário usado pra entrar no app — mudar aqui muda seu login.
          </p>

          {login?.aniversario ? (
            <div className="w-full max-w-[16rem] flex items-center gap-2 px-4 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm mb-3">
              <Cake className="size-4 text-primary shrink-0" />
              <span className="flex-1">{formatAniversario(login.aniversario)}</span>
            </div>
          ) : (
            <div className="w-full max-w-[16rem] mb-3">
              <label className="flex items-center gap-2 px-4 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm focus-within:border-primary/50 transition">
                <Cake className="size-4 text-primary shrink-0" />
                <input
                  type="date"
                  value={editAniversario}
                  onChange={(e) => setEditAniversario(e.target.value)}
                  className="flex-1 bg-transparent outline-none [color-scheme:dark]"
                />
              </label>
              <p className="text-[10px] text-muted-foreground/70 mt-1.5">
                Preenche uma vez só — depois disso só um admin pode corrigir.
              </p>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(false)}
              className={
                beta
                  ? "flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-superficie-1 border border-linha text-xs font-black uppercase tracking-wider"
                  : "flex items-center gap-1.5 px-4 py-2 rounded-full bg-superficie-1 border border-linha text-xs font-black uppercase tracking-wider"
              }
            >
              <X className="size-3.5" /> Cancelar
            </button>
            <button
              onClick={handleSavePerfil}
              disabled={savingPerfil || !editNome.trim()}
              className={
                beta
                  ? "flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider disabled:opacity-50"
                  : "flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider disabled:opacity-50"
              }
            >
              {savingPerfil ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              Salvar
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="size-24 rounded-full bg-primary/20 border-2 border-primary/30 grid place-items-center overflow-hidden mb-4">
            {(login?.fotoPerfil || user?.photo_url) && fotoStage !== "falhou" ? (
              <img
                src={
                  fotoStage === "raw"
                    ? driveRawImg(login?.fotoPerfil || user?.photo_url || "")
                    : driveImg(login?.fotoPerfil || user?.photo_url || "", 200)
                }
                className="size-24 rounded-full object-cover"
                alt={login?.nome || user?.name || "Foto do jogador"}
                referrerPolicy="no-referrer"
                onError={() => setFotoStage((s) => (s === "sized" ? "raw" : "falhou"))}
              />
            ) : (
              <User className="size-10 text-primary" />
            )}
          </div>
          <h1 className="text-xl font-black uppercase tracking-tight">
            {login?.nome || user?.name || "Jogador"}
          </h1>
          {login?.tipoPerfil && (
            <span className="mt-1 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-[10px] font-black uppercase tracking-wider">
              {login.tipoPerfil}
            </span>
          )}
          {login?.aniversario && (
            <span className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Cake className="size-3" />
              {formatAniversario(login.aniversario)}
            </span>
          )}

          {mostrarNivel && nivel?.nivelAtual && <CartaoNivel nivel={nivel} />}

          {login?.usuario && (
            <button
              onClick={startEditing}
              className={
                beta
                  ? "mt-3 flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-superficie-1 border border-linha text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition"
                  : "mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-superficie-1 border border-linha text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition"
              }
            >
              <Pencil className="size-3" /> Editar Perfil
            </button>
          )}
        </>
      )}
    </header>
  );
}
