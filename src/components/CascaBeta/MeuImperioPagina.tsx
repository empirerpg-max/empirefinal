import { useState, type ReactNode } from "react";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { driveImg, fmtMoney, type Artist, type NivelJogador, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { PaginaEmpilhada } from "@/components/Beta/PaginaEmpilhada";
import { FolhaBeta } from "@/components/Beta/FolhaBeta";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";
import { iniciais } from "@/components/CascaBeta/TopoBeta";
import { MeuImperioAtalhos, TituloSecao } from "@/components/CascaBeta/MeuImperioAtalhos";
import { EVENTO_ABRIR_BOAS_VINDAS, EVENTO_ABRIR_NOTIFICACOES, type AcaoMeuImperio } from "@/lib/beta/casca-telas";
import { podeVoltar, rotuloVoltar } from "@/lib/beta/rotaAnterior";

type Carga<T> = { status: "loading" } | { status: "error" } | { status: "ok"; data: T };

export type DadosMeuImperio = {
  nome: string;
  usuario?: string;
  tipoPerfil?: string;
  aniversario?: string;
  /** URL da foto já no estágio certo (sized/raw) ou null. */
  fotoUrl: string | null;
  aoErroFoto: () => void;
  nivel: NivelJogador | null;
  podeEditar: boolean;
  editando: boolean;
  /** Formulário de editar perfil de hoje (foto, nome, aniversário). */
  formEdicao: ReactNode;
  aoEditar: () => void;
  artistas: Carga<Artist[]>;
  aoGerenciarArtistas: () => void;
  salvos: Carga<PlaylistTrack[]>;
  playlists: Carga<PlaylistPayload[]>;
  admin: boolean;
  impersonando: boolean;
  aoVoltarAdmin: () => void;
  entrarComo: {
    usuario: string;
    mudar: (v: string) => void;
    carregando: boolean;
    erro: string | null;
    aoEntrar: () => void;
  };
  build: string;
};

const fmtMil = (n: number) => n.toLocaleString("pt-BR");

function Carregando() {
  return <div className="h-12 animate-pulse rounded-[12px] bg-[var(--p-surface2)]" />;
}

/** Linha de faixa/playlist dentro de um bloco aberto (capa 44, título e subtítulo). */
function LinhaBloco({ capa, titulo, sub, vazio }: { capa?: string; titulo: string; sub: string; vazio: "heart" | "list" }) {
  return (
    <>
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-[var(--p-surface2)]">
        {capa ? (
          <img src={driveImg(capa, 100)} className="size-full object-cover" alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <IconeP nome={vazio} className="size-4 shrink-0 text-[var(--p-muted)]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[13.5px] font-bold">{titulo}</b>
        <small className="block truncate text-xs text-[var(--p-muted)]">{sub}</small>
      </span>
    </>
  );
}

/** Foto redonda de 96 do artista; sem foto (ou se falhar), círculo vazio. */
function FotoArtista({ foto }: { foto?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!foto || falhou) return <span className="block size-24 rounded-full bg-[var(--p-surface2)]" aria-hidden="true" />;
  return (
    <img
      src={driveImg(foto, 200)}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFalhou(true)}
      className="size-24 rounded-full bg-[var(--p-surface2)] object-cover"
    />
  );
}

/**
 * Meu Império do Beta (protótipo `openPage('me')`): página empilhada com
 * cabeçalho do jogador, cartão de nível, prateleira de artistas e os grupos.
 * Tudo o que a tela de hoje faz continua aqui (editar perfil, gerenciar
 * artistas, salvos, playlists, premiações, festivais, entrar como usuário,
 * admin, sair, build).
 */
export function MeuImperioPagina({ d }: { d: DadosMeuImperio }) {
  const router = useRouter();
  const loc = useLocation();
  const indice = (loc.state as { __TSR_index?: unknown } | undefined)?.__TSR_index;
  const [folhaBeta, setFolhaBeta] = useState(false);

  const voltar = () => {
    if (podeVoltar(indice)) router.history.back();
    else router.navigate({ to: "/" });
  };

  const aoAcao = (acao: AcaoMeuImperio) => {
    if (acao === "boas-vindas") window.dispatchEvent(new Event(EVENTO_ABRIR_BOAS_VINDAS));
    else if (acao === "notificacoes") window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_NOTIFICACOES, { detail: "config" }));
    else if (acao === "beta") setFolhaBeta(true);
    else if (acao === "voltar-admin") d.aoVoltarAdmin();
  };

  const nivel = d.nivel?.nivelAtual ? d.nivel : null;
  const linha = d.usuario ? `@${d.usuario}${d.tipoPerfil ? ` · ${d.tipoPerfil}` : ""}` : d.tipoPerfil || "";

  const salvos = d.salvos;
  const playlists = d.playlists;
  const expansoes = {
    salvos: {
      subtitulo: salvos.status === "ok" ? `${salvos.data.length} ${salvos.data.length === 1 ? "faixa" : "faixas"}` : undefined,
      conteudo:
        salvos.status === "loading" ? (
          <Carregando />
        ) : salvos.status === "ok" && salvos.data.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {salvos.data.map((t, i) => (
              <li key={`${t.drive_url}-${i}`} className="flex min-w-0 items-center gap-3">
                <LinhaBloco capa={t.capa_url} titulo={t.titulo} sub={t.artistas} vazio="heart" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-[var(--p-muted)]">
            Nenhuma faixa salva ainda. Toque no ⋮ de uma faixa e escolha "Salvar em Suas Curtidas".
          </p>
        ),
    },
    playlists: {
      subtitulo: playlists.status === "ok" ? String(playlists.data.length) : undefined,
      conteudo: (
        <div className="flex flex-col gap-2">
          {playlists.status === "loading" ? (
            <Carregando />
          ) : playlists.status === "ok" && playlists.data.length > 0 ? (
            playlists.data.map((p) => (
              <Link key={p.id} to="/empire-play/playlists/$id" params={{ id: p.id! }} className="flex min-w-0 items-center gap-3">
                <LinhaBloco capa={p.capa_url} titulo={p.titulo} sub={`${p.tracks?.length || 0} faixas`} vazio="list" />
              </Link>
            ))
          ) : (
            <Link to="/empire-play/playlists/nova" className="p-link flex min-h-10 items-center">
              Crie sua primeira playlist
            </Link>
          )}
          <Link to="/empire-play/playlists" className="p-link flex min-h-10 items-center">
            Ver todas as playlists
          </Link>
        </div>
      ),
    },
    "entrar-como": {
      conteudo: (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              value={d.entrarComo.usuario}
              onChange={(e) => d.entrarComo.mudar(e.target.value)}
              placeholder="usuário do jogador"
              aria-label="Usuário do jogador"
              className="h-10 min-w-0 flex-1 rounded-[12px] bg-[var(--p-surface2)] px-3 text-[13px] text-[var(--p-fg)] outline-none placeholder:text-[var(--p-muted)] focus:ring-1 focus:ring-[var(--p-accent)]"
            />
            <button
              type="button"
              onClick={d.entrarComo.aoEntrar}
              disabled={d.entrarComo.carregando || !d.entrarComo.usuario.trim()}
              className="p-btn shrink-0 bg-[var(--p-accent)] text-[var(--p-accent-fg)] disabled:opacity-50"
            >
              {d.entrarComo.carregando ? "Entrando…" : "Entrar"}
            </button>
          </div>
          {d.entrarComo.erro && <p className="text-[12px] text-[var(--p-down)]">{d.entrarComo.erro}</p>}
        </div>
      ),
    },
  };

  const artistas = d.artistas;
  return (
    <PaginaEmpilhada titulo="Meu Império" rotuloVoltar={rotuloVoltar(indice)} aoVoltar={voltar} idCorpo="meu-imperio-corpo">
      {d.editando ? (
        <div className="flex flex-col items-center px-4 pt-6 text-center">{d.formEdicao}</div>
      ) : (
        <div className="flex items-center gap-3.5 px-4 pb-1 pt-[18px]">
          {d.fotoUrl ? (
            <img
              src={d.fotoUrl}
              alt={d.nome}
              referrerPolicy="no-referrer"
              onError={d.aoErroFoto}
              className="size-16 shrink-0 rounded-full object-cover"
              style={{ boxShadow: "0 0 0 2px var(--p-bg), 0 0 0 3.5px var(--p-accent)" }}
            />
          ) : (
            <span
              className="grid size-16 shrink-0 place-items-center rounded-full text-[22px] font-extrabold text-[#0b0620]"
              style={{ background: "linear-gradient(135deg,#957AF8,#22d3ee)", boxShadow: "0 0 0 2px var(--p-bg), 0 0 0 3.5px var(--p-accent)" }}
              aria-hidden="true"
            >
              {iniciais(d.usuario || d.nome)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[19px] font-bold">{d.nome}</b>
            {linha && <div className="truncate text-[12.5px] text-[var(--p-muted)]">{linha}</div>}
            {d.aniversario && <div className="truncate text-[12.5px] text-[var(--p-muted)]">Aniversário: {d.aniversario}</div>}
          </div>
          {d.podeEditar && (
            <button
              type="button"
              onClick={d.aoEditar}
              className="-my-1 flex min-h-10 shrink-0 items-center px-0.5"
            >
              <span className="flex h-8 items-center rounded-full bg-[var(--p-surface2)] px-4 text-xs font-extrabold tracking-normal">
                Editar
              </span>
            </button>
          )}
        </div>
      )}

      {nivel?.nivelAtual && (
        <div className="mx-4 mt-3 flex gap-3 overflow-hidden rounded-[calc(var(--p-radius)+4px)] bg-[var(--p-surface)] p-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-2 text-[12.5px]">
              <b className="min-w-0 truncate font-bold">
                Nível {nivel.nivelAtual.nivel} · {nivel.nivelAtual.nome}
              </b>
              <span className="shrink-0 text-[var(--p-muted)]">
                {nivel.proximoNivel ? `${fmtMil(nivel.prestigioAtual)} / ${fmtMil(nivel.proximoNivel.prestigio)}` : fmtMil(nivel.prestigioAtual)}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-[3px] bg-[var(--p-surface2)]">
              <i
                className="block h-full"
                style={{ width: `${Math.round(nivel.progresso * 100)}%`, background: "linear-gradient(90deg,var(--p-accent),#22d3ee)" }}
              />
            </div>
            <p className="mb-0 mt-2 text-[12.5px] text-[var(--p-muted)]">
              {nivel.nivelAtual.fase}
              {" · "}
              {nivel.proximoNivel
                ? `faltam ${fmtMil(Math.max(0, nivel.proximoNivel.prestigio - nivel.prestigioAtual))} de prestígio pro próximo nível`
                : "nível máximo"}
            </p>
          </div>
          {nivel.nivelAtual.badge && (
            <img
              src={driveImg(nivel.nivelAtual.badge, 100)}
              alt={nivel.nivelAtual.nome}
              referrerPolicy="no-referrer"
              className="size-12 shrink-0 self-center object-contain"
            />
          )}
        </div>
      )}

      <TituloSecao
        titulo="Meus artistas"
        link={
          <button type="button" onClick={d.aoGerenciarArtistas} className="p-link -mx-2 -my-3 min-h-10 shrink-0 px-0 py-2 tracking-normal">
            Gerenciar
          </button>
        }
      />
      <div className="flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {artistas.status === "loading"
          ? [0, 1].map((i) => <div key={i} className="size-24 shrink-0 animate-pulse rounded-full bg-[var(--p-surface2)]" />)
          : artistas.status === "ok" &&
            artistas.data.map((a) => (
              <Link key={a.nome} to="/artistas/$nome" params={{ nome: a.nome }} className="w-24 shrink-0 text-center">
                <FotoArtista foto={a.foto} />
                <b className="mt-[7px] block truncate text-[13px] font-bold">{a.nome}</b>
                {a.fortuna_total !== null && (
                  <small className="block truncate text-xs text-[var(--p-muted)]">{fmtMoney(a.fortuna_total)}</small>
                )}
              </Link>
            ))}
        <button type="button" onClick={d.aoGerenciarArtistas} className="w-24 shrink-0 text-center">
          <span className="grid size-24 place-items-center rounded-full bg-[var(--p-surface2)] text-[30px] text-[var(--p-muted)]">+</span>
          <b className="mt-[7px] block truncate text-[13px] font-bold">
            {artistas.status === "ok" && artistas.data.length === 0 ? "Vincular" : "Adicionar"}
          </b>
        </button>
      </div>

      <MeuImperioAtalhos admin={d.admin} impersonando={d.impersonando} expansoes={expansoes} aoAcao={aoAcao} />

      <p className="mt-6 text-center font-mono text-[10px] text-[var(--p-muted)] opacity-50">build {d.build}</p>
      <FolhaBeta aberto={folhaBeta} aoFechar={() => setFolhaBeta(false)} />
    </PaginaEmpilhada>
  );
}
