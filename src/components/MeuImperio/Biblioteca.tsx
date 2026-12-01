import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { ChevronRight, Heart, ListMusic } from "lucide-react";
import { haptic } from "@/lib/telegram";
import { api, driveImg, type PlaylistPayload, type PlaylistTrack } from "@/lib/api";
import { Folha } from "@/components/Beta/Folha";
import { LoadErrorState } from "@/components/LoadErrorState";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { Grupo, LinhaImperio } from "./Grupo";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ok"; data: T };
export type AbaBiblioteca = "salvos" | "playlists";

/** Linhas do grupo Biblioteca no Beta (protótipo: Salvos, depois Minhas playlists). */
const LINHAS_BETA: { id: AbaBiblioteca; rotulo: string; icone: typeof Heart; cor: string }[] = [
  { id: "salvos", rotulo: "Salvos", icone: Heart, cor: "bg-rose-600" },
  { id: "playlists", rotulo: "Minhas playlists", icone: ListMusic, cor: "bg-violet-600" },
];

/**
 * Biblioteca do /perfil: abas Salvos / Minhas Playlists com as listas.
 * `inicial` vem do ?biblioteca= (atalhos da barra lateral do Beta).
 * `variante="beta"` (protótipo): o grupo "Biblioteca" com duas linhas (Salvos
 * · N faixas, Minhas playlists · N); cada uma abre a MESMA lista de hoje numa
 * folha (voltar fecha só a folha). Tocar numa playlist fecha a folha antes
 * de navegar (1 voltar da playlist volta ao Meu Império).
 */
export function Biblioteca({
  tgId,
  inicial,
  variante = "anterior",
}: {
  tgId: string;
  inicial?: AbaBiblioteca;
  variante?: "anterior" | "beta";
}) {
  const [libTab, setLibTab] = useState<AbaBiblioteca>(inicial ?? "salvos");
  // Trocar o ?biblioteca= com a tela já aberta (atalho da barra lateral).
  useEffect(() => {
    if (inicial) setLibTab(inicial);
  }, [inicial]);
  const [salvos, setSalvos] = useState<LoadState<PlaylistTrack[]>>({ status: "loading" });
  const [minhasPlaylists, setMinhasPlaylists] = useState<LoadState<PlaylistPayload[]>>({
    status: "loading",
  });

  const carregarSalvos = useCallback(() => {
    if (!tgId) return;
    api
      .listarSalvos(tgId)
      .then((d) => setSalvos({ status: "ok", data: d }))
      .catch(() => setSalvos({ status: "error" }));
  }, [tgId]);
  const carregarPlaylists = useCallback(() => {
    if (!tgId) return;
    api
      .listarPlaylists()
      .then((all) =>
        setMinhasPlaylists({
          status: "ok",
          data: all.filter((p) => String(p.telegram_id) === String(tgId)),
        }),
      )
      .catch(() => setMinhasPlaylists({ status: "error" }));
  }, [tgId]);
  useEffect(() => {
    carregarSalvos();
    carregarPlaylists();
  }, [carregarSalvos, carregarPlaylists]);

  if (variante === "beta") {
    return (
      <BibliotecaBeta
        inicial={inicial}
        salvos={salvos}
        playlists={minhasPlaylists}
        recarregar={(aba) => {
          if (aba === "salvos") {
            setSalvos({ status: "loading" });
            carregarSalvos();
          } else {
            setMinhasPlaylists({ status: "loading" });
            carregarPlaylists();
          }
        }}
      />
    );
  }

  const renderLista = (aba: AbaBiblioteca) =>
    aba === "salvos" ? (
      salvos.status === "loading" ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : salvos.status === "ok" && salvos.data.length > 0 ? (
        <div className="space-y-2">
          {salvos.data.map((t, i) => (
            <div
              key={`${t.drive_url}-${i}`}
              className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10"
            >
              <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-white/10 grid place-items-center">
                {t.capa_url ? (
                  <img
                    src={driveImg(t.capa_url, 100)}
                    className="w-full h-full object-cover"
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Heart className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{t.titulo}</p>
                <p className="text-[11px] text-muted-foreground truncate">{t.artistas}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center">
          <Heart className="size-8 text-primary mb-2" />
          <p className="text-sm font-black uppercase">Nenhuma faixa salva ainda</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Toque no ⋮ de uma faixa e escolha "Salvar em Suas Curtidas".
          </p>
        </div>
      )
    ) : minhasPlaylists.status === "loading" ? (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-14 rounded-2xl bg-white/5 animate-pulse" />
        ))}
      </div>
    ) : minhasPlaylists.status === "ok" && minhasPlaylists.data.length > 0 ? (
      <div className="space-y-2">
        {minhasPlaylists.data.map((p) => (
          <Link
            key={p.id}
            to="/empire-play/playlists/$id"
            params={{ id: p.id! }}
            onClick={() => haptic.selection()}
            className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/[0.08] transition-all"
          >
            <div className="size-11 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-white/10 grid place-items-center">
              {p.capa_url ? (
                <img
                  src={driveImg(p.capa_url, 100)}
                  className="w-full h-full object-cover"
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ListMusic className="size-4 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate">{p.titulo}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {p.tracks?.length || 0} faixas
              </p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    ) : (
      <Link
        to="/empire-play/playlists/nova"
        onClick={() => haptic.selection()}
        className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center hover:bg-primary/5 transition-all"
      >
        <ListMusic className="size-8 text-primary mb-2" />
        <p className="text-sm font-black uppercase">Crie sua primeira playlist</p>
      </Link>
    );

  const lista = renderLista(libTab);

  return (
    <section className="mb-8">
      <div className="grid grid-cols-2 gap-2 p-1 bg-white/5 border border-white/10 rounded-2xl mb-3">
        <button
          onClick={() => {
            haptic.selection();
            setLibTab("salvos");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-all ${libTab === "salvos" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          <Heart className="size-3.5" /> Salvos
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setLibTab("playlists");
          }}
          className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-all ${libTab === "playlists" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          <ListMusic className="size-3.5" /> Minhas Playlists
        </button>
      </div>
      {lista}
    </section>
  );
}

type Navegar = (destino: { to: string; params?: Record<string, string> }) => void;

/** Clique simples navega pela folha (`fechar(depois)`); Ctrl/Cmd/meio abre em outra guia como link comum. */
function aoTocarLink(navegar: () => void) {
  return (e: { preventDefault: () => void; button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) => {
    haptic.selection();
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navegar();
  };
}

/** Capa de 48 px da linha (protótipo `.row .cv`), com o ícone quando não há capa. */
function CapaLinha({ url, icone: Icone }: { url?: string; icone: typeof Heart }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-folha-2">
      {url ? (
        <img src={driveImg(url, 100)} className="size-full object-cover" alt="" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        <Icone className="size-5 text-texto-secundario" aria-hidden="true" />
      )}
    </span>
  );
}

const LINHA_LISTA = "flex w-full min-w-0 items-center gap-3 px-1 py-2.5 text-left";

/**
 * Lista da folha da Biblioteca no Beta (protótipo `.row`): carregando com
 * linhas no formato do conteúdo, erro com "Tentar de novo" (falha não vira
 * "nenhuma faixa"), vazio com o que falta e a ação, e as linhas.
 */
function ListaBiblioteca({
  aba,
  salvos,
  playlists,
  recarregar,
  navegar,
}: {
  aba: AbaBiblioteca;
  salvos: LoadState<PlaylistTrack[]>;
  playlists: LoadState<PlaylistPayload[]>;
  recarregar: (aba: AbaBiblioteca) => void;
  navegar: Navegar;
}) {
  const estado = aba === "salvos" ? salvos : playlists;
  if (estado.status === "loading") {
    return (
      <div aria-hidden="true" className="divide-y divide-linha">
        {[0, 1, 2].map((k) => (
          <div key={k} className={LINHA_LISTA}>
            <span className="size-12 shrink-0 rounded-[8px] bg-folha-2 motion-safe:animate-pulse" />
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className="block h-3.5 w-2/5 rounded bg-folha-2 motion-safe:animate-pulse" />
              <span className="block h-3 w-1/4 rounded bg-folha-2 motion-safe:animate-pulse" />
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (estado.status === "error") return <LoadErrorState variante="beta" onRetry={() => recarregar(aba)} />;

  if (aba === "salvos") {
    if (salvos.status !== "ok") return null;
    if (salvos.data.length === 0) {
      return (
        <p className="px-1 py-4 text-[13px] leading-snug text-texto-secundario">
          Nenhuma faixa salva ainda. Toque no ⋮ de uma faixa e escolha "Salvar em Suas Curtidas".
        </p>
      );
    }
    return (
      <ul className="divide-y divide-linha">
        {salvos.data.map((t, i) => (
          <li key={`${t.drive_url}-${i}`} className={LINHA_LISTA}>
            <CapaLinha url={t.capa_url} icone={Heart} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{t.titulo}</span>
              <span className="block truncate text-[12.5px] text-texto-secundario">{t.artistas}</span>
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (playlists.status !== "ok") return null;
  if (playlists.data.length === 0) {
    return (
      <div className="flex min-w-0 flex-col items-start gap-1 px-1 py-4">
        <p className="text-[13px] leading-snug text-texto-secundario">Você ainda não criou nenhuma playlist.</p>
        <Link
          to="/empire-play/playlists/nova"
          onClick={aoTocarLink(() => navegar({ to: "/empire-play/playlists/nova" }))}
          className={`-ml-1 flex min-h-11 min-w-0 items-center px-1 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`}
        >
          <span className="truncate">Criar playlist</span>
        </Link>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-linha">
      {playlists.data.map((p) => (
        <li key={p.id} className="min-w-0">
          <Link
            to="/empire-play/playlists/$id"
            params={{ id: p.id! }}
            onClick={aoTocarLink(() => navegar({ to: "/empire-play/playlists/$id", params: { id: p.id! } }))}
            className={`${LINHA_LISTA} rounded-[10px] hover:bg-folha-2 ${CLASSE_TOQUE}`}
          >
            <CapaLinha url={p.capa_url} icone={ListMusic} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{p.titulo}</span>
              <span className="block truncate text-[12.5px] text-texto-secundario">
                {p.tracks?.length || 0} {(p.tracks?.length || 0) === 1 ? "faixa" : "faixas"}
              </span>
            </span>
            <ChevronRight className="size-[18px] shrink-0 text-texto-secundario" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Grupo "Biblioteca" do Meu Império (Beta): duas linhas que abrem a lista numa folha. */
function BibliotecaBeta({
  inicial,
  salvos,
  playlists,
  recarregar,
}: {
  inicial?: AbaBiblioteca;
  salvos: LoadState<PlaylistTrack[]>;
  playlists: LoadState<PlaylistPayload[]>;
  recarregar: (aba: AbaBiblioteca) => void;
}) {
  const router = useRouter();
  const [aberta, setAberta] = useState<AbaBiblioteca | null>(null);
  // ?biblioteca= (atalhos "Sua biblioteca" da barra lateral): abre a lista pedida.
  useEffect(() => {
    if (inicial) setAberta(inicial);
  }, [inicial]);
  const linha = LINHAS_BETA.find((l) => l.id === aberta);
  // Linha de apoio: a contagem quando leu; "Não carregou" quando a leitura falhou (nunca "0").
  const apoio: Record<AbaBiblioteca, string | undefined> = {
    salvos:
      salvos.status === "ok"
        ? `${salvos.data.length} ${salvos.data.length === 1 ? "faixa" : "faixas"}`
        : salvos.status === "error"
          ? "Não carregou"
          : undefined,
    playlists:
      playlists.status === "ok" ? String(playlists.data.length) : playlists.status === "error" ? "Não carregou" : undefined,
  };
  return (
    <>
      <Grupo titulo="Biblioteca" id="biblioteca" ordem={4}>
        {LINHAS_BETA.map((l) => (
          <LinhaImperio
            key={l.id}
            icone={l.icone}
            cor={l.cor}
            rotulo={l.rotulo}
            apoio={apoio[l.id]}
            onClick={() => setAberta(l.id)}
          />
        ))}
      </Grupo>
      <Folha
        aberto={aberta !== null}
        titulo={linha?.rotulo ?? "Biblioteca"}
        aoFechar={() => setAberta(null)}
        larga
        arrastavel
        movimento="beta"
      >
        {(fechar) =>
          aberta && (
            <div className="min-w-0 pb-1">
              <ListaBiblioteca
                aba={aberta}
                salvos={salvos}
                playlists={playlists}
                recarregar={recarregar}
                navegar={(destino) => fechar(() => void router.navigate(destino as any))}
              />
            </div>
          )
        }
      </Folha>
    </>
  );
}
