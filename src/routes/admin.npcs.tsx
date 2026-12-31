import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, EyeOff, Loader2, MoreHorizontal, Pencil, Plus, Power, RotateCcw, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { BackButton } from "@/components/BackButton";
import { ScrollRow } from "@/components/ScrollRow";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { Folha } from "@/components/Beta/Folha";
import { AvatarSocial } from "@/components/Social/beta/AvatarSocial";
import { useIsAdmin, useJogador } from "@/hooks/useJogador";
import { api, type NpcParaSalvar } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import type { ConfigNpc } from "@/lib/social/npc/engajamento";
import type { NpcPerfil } from "@/lib/social/npc/geracao";
import { cn } from "@/lib/utils";

// Tela só do admin: o elenco de NPCs dos comentários automáticos, a fila da IA, as denúncias e a configuração
// viva. A chave do Gemini é um secret do Worker e não aparece aqui (ver docs/social-npc.md).
export const Route = createFileRoute("/admin/npcs")({
  head: () => ({ meta: [{ title: "Comentários automáticos (admin) — Empire Hub" }] }),
  component: AdminNpcsPage,
});

const ABAS = [
  { id: "elenco", rotulo: "Elenco" },
  { id: "fila", rotulo: "Fila da IA" },
  { id: "denuncias", rotulo: "Denúncias" },
  { id: "historico", rotulo: "Histórico" },
  { id: "config", rotulo: "Configuração" },
] as const;
const FILTROS = [
  { id: "todos", rotulo: "Todos" },
  { id: "ativos", rotulo: "Ativos" },
  { id: "inativos", rotulo: "Inativos" },
] as const;
const POR_PAGINA = 40;
const ROTULO_STATUS: Record<string, string> = { pendente: "Pendente", processando: "Gerando", falhou: "Falhou", expirado: "Expirou", feito: "Feito" };
const NPC_VAZIO: NpcParaSalvar = {
  nome: "",
  handle: "",
  foto_url: "",
  estilo: "",
  escrita: 3,
  humor: "",
  verbosidade: 2,
  atividade: 0.6,
  gosto_generos: [],
  ativo: true,
  bio: "",
};

const BOTAO = "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold disabled:opacity-50";
const CAMPO =
  "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-linha-controle bg-superficie-1 px-3 py-2 text-base text-foreground outline-none placeholder:text-texto-secundario focus:border-destaque";

function AdminNpcsPage() {
  const { carregado } = useJogador();
  const isAdmin = useIsAdmin();
  const [aba, setAba] = useState<(typeof ABAS)[number]["id"]>("elenco");
  // NPC na folha de edição: vale para o Elenco e para as Denúncias.
  const [editando, setEditando] = useState<NpcParaSalvar | null>(null);

  // Antes de ler o login não dá para saber se é admin: não pisca o aviso.
  if (!carregado) return <main className="flex-1" />;
  if (!isAdmin) {
    return (
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 pt-6 pb-20">
        <BackButton className="min-h-11 px-1" />
        <p className="mt-6 text-texto-secundario">Só o admin pode ver esta tela.</p>
        <Link to="/" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-superficie-2 px-4 text-sm font-bold">
          Ir para o Início
        </Link>
      </main>
    );
  }

  return (
    <main className="flex-1 mx-auto w-full max-w-2xl px-4 pt-6 pb-20">
      <BackButton className="min-h-11 px-1" />
      <h1 className="mt-4 break-words text-2xl font-black">Comentários automáticos</h1>
      <Fileira itens={ABAS} atual={aba} aoEscolher={setAba} rotulo="Seções dos comentários automáticos" className="mt-3" />
      {aba === "elenco" ? (
        <AbaElenco aoEditar={setEditando} />
      ) : aba === "fila" ? (
        <AbaFila />
      ) : aba === "denuncias" ? (
        <AbaDenuncias aoEditar={setEditando} />
      ) : aba === "historico" ? (
        <AbaHistorico />
      ) : (
        <AbaConfig />
      )}
      <FolhaNpc npc={editando} aoFechar={() => setEditando(null)} />
    </main>
  );
}

function Fileira<T extends string>({
  itens,
  atual,
  aoEscolher,
  rotulo,
  className,
}: {
  itens: readonly { id: T; rotulo: string }[];
  atual: T;
  aoEscolher: (id: T) => void;
  rotulo: string;
  className?: string;
}) {
  return (
    <ScrollRow rotulo={rotulo} selecionado={atual} className={cn("-mx-4", className)}>
      {itens.map((a, i) => (
        <div key={a.id} data-scroll-item={a.id} className={cn("shrink-0 py-1 pr-2", i === 0 && "pl-4")}>
          <button
            type="button"
            aria-pressed={a.id === atual}
            onClick={() => aoEscolher(a.id)}
            className={cn(
              "min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-bold transition-colors",
              a.id === atual ? "bg-destaque text-background" : "bg-superficie-2 text-foreground",
            )}
          >
            {a.rotulo}
          </button>
        </div>
      ))}
    </ScrollRow>
  );
}

/** Carregando e erro (com "Tentar novamente") de uma consulta; com dados, o conteúdo. */
function Estado({ q, children }: { q: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }; children: ReactNode }) {
  if (q.isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="size-6 animate-spin text-texto-secundario" aria-label="Carregando" />
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="mt-3 rounded-2xl bg-superficie-1 p-4 text-sm">
        <p className="text-foreground">{(q.error as Error).message}</p>
        <button type="button" onClick={() => q.refetch()} className={cn(BOTAO, "mt-2 bg-superficie-2")}>
          Tentar novamente
        </button>
      </div>
    );
  }
  return <>{children}</>;
}

const Vazio = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-texto-secundario">{children}</p>;

const useElenco = () =>
  useQuery({ queryKey: ["admin-npc", "elenco"], queryFn: async () => (await api.npcElenco()).npcs, ...opcoesConsulta("social") });

function AbaElenco({ aoEditar }: { aoEditar: (n: NpcParaSalvar) => void }) {
  const qc = useQueryClient();
  const q = useElenco();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["id"]>("todos");
  const [busca, setBusca] = useState("");
  const [quantos, setQuantos] = useState(POR_PAGINA);
  const [menuDe, setMenuDe] = useState<NpcPerfil | null>(null);
  const [confirmaLote, setConfirmaLote] = useState(false);
  const [confirmaAtivar, setConfirmaAtivar] = useState(false);
  const [confirmaCarga, setConfirmaCarga] = useState(false);
  const recarregar = () => qc.invalidateQueries({ queryKey: ["admin-npc", "elenco"] });
  const erro = (e: Error) => toast.error(e.message);

  const ativar = useMutation({ mutationFn: (n: NpcPerfil) => api.npcAtivar(n.id, !n.ativo), onSuccess: recarregar, onError: erro });
  const ativarTodos = useMutation({
    mutationFn: () => api.npcAtivarTodos(),
    onSuccess: (r) => {
      toast.success(`${r.ativados} NPCs ativados.`);
      void recarregar();
    },
    onError: erro,
  });
  const carregar = useMutation({
    mutationFn: () => api.npcCarregarElenco(),
    onSuccess: (r) => {
      toast.success(`${r.npcs} NPCs carregados, ${r.relacoes} torcidas no mapa.`);
      void recarregar();
    },
    onError: erro,
  });
  const gerar = useMutation({
    mutationFn: () => api.npcGerarLote(),
    onSuccess: (r) => {
      toast.success(`${r.criados} NPCs criados, ${r.rejeitados} recusados.`);
      void recarregar();
    },
    onError: erro,
  });

  const todos = q.data ?? [];
  const alvo = busca.trim().toLowerCase();
  const inativos = todos.filter((n) => !n.ativo).length;
  const lista = todos.filter(
    (n) => (filtro === "todos" || n.ativo === (filtro === "ativos")) && (!alvo || `${n.nome} ${n.handle}`.toLowerCase().includes(alvo)),
  );
  const acoes: AcaoMenu[] = menuDe
    ? [
        { id: "editar", rotulo: "Editar", icone: Pencil, aoEscolher: () => aoEditar(menuDe) },
        { id: "ativar", rotulo: menuDe.ativo ? "Desativar" : "Ativar", icone: Power, destrutiva: menuDe.ativo, aoEscolher: () => ativar.mutate(menuDe) },
      ]
    : [];

  return (
    <section className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={carregar.isPending} onClick={() => setConfirmaCarga(true)} className={cn(BOTAO, "bg-superficie-2")}>
          {carregar.isPending ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Upload className="size-4 shrink-0" />}
          <span className="truncate">Carregar elenco do projeto</span>
        </button>
        <button type="button" disabled={gerar.isPending} onClick={() => setConfirmaLote(true)} className={cn(BOTAO, "bg-destaque text-background")}>
          {gerar.isPending ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Sparkles className="size-4 shrink-0" />}
          <span className="truncate">Gerar lote de 25</span>
        </button>
        <button type="button" onClick={() => aoEditar(NPC_VAZIO)} className={cn(BOTAO, "bg-superficie-2")}>
          <Plus className="size-4 shrink-0" />
          <span className="truncate">Novo NPC</span>
        </button>
        {inativos > 0 && (
          <button type="button" disabled={ativarTodos.isPending} onClick={() => setConfirmaAtivar(true)} className={cn(BOTAO, "bg-superficie-2")}>
            {ativarTodos.isPending ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Power className="size-4 shrink-0" />}
            <span className="truncate">Ativar todos</span>
          </button>
        )}
      </div>
      <Estado q={q}>
        <p className="mt-3 text-xs text-texto-secundario">
          {todos.filter((n) => n.ativo).length} ativos de {todos.length}
        </p>
        <input
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setQuantos(POR_PAGINA);
          }}
          aria-label="Buscar NPC por nome ou @"
          placeholder="Buscar por nome ou @"
          className={CAMPO}
        />
        <Fileira itens={FILTROS} atual={filtro} aoEscolher={setFiltro} rotulo="Filtrar NPCs" className="mt-2" />
        {lista.length === 0 && <Vazio>Nenhum NPC aqui.</Vazio>}
        <ul className="mt-2 space-y-2">
          {lista.slice(0, quantos).map((n) => (
            <li key={n.id} data-npc="" className="flex min-w-0 items-start gap-3 rounded-2xl bg-superficie-1 p-3">
              <AvatarSocial nome={n.nome} foto={n.foto_url} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-bold">
                  {n.nome} <span className="text-xs text-texto-secundario">{n.handle}</span>
                </p>
                <p className="line-clamp-2 break-words text-xs text-texto-secundario">{n.estilo || "Sem estilo definido."}</p>
                {!n.ativo && <span className="mt-1 inline-block rounded-full bg-superficie-2 px-2 py-0.5 text-[11px] font-bold">Inativo</span>}
              </div>
              <button
                type="button"
                aria-label={`Mais opções de ${n.nome}`}
                onClick={() => setMenuDe(n)}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-superficie-2 px-1"
              >
                <MoreHorizontal className="size-5 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
        {lista.length > quantos && (
          <button type="button" onClick={() => setQuantos(quantos + POR_PAGINA)} className={cn(BOTAO, "mx-auto mt-3 flex bg-superficie-2")}>
            <span className="truncate">Carregar mais</span>
          </button>
        )}
      </Estado>
      <ActionSheet aberto={!!menuDe} titulo={menuDe?.nome} acoes={acoes} aoFechar={() => setMenuDe(null)} />
      <ActionSheet
        aberto={confirmaCarga}
        titulo="Carregar os 500 NPCs do projeto e o mapa de torcidas? Só entra o que falta: quem já está no banco fica como está (edições e torcidas) e os novos chegam inativos."
        acoes={[{ id: "carregar-elenco", rotulo: "Carregar", icone: Upload, aoEscolher: () => carregar.mutate() }]}
        aoFechar={() => setConfirmaCarga(false)}
      />
      <ActionSheet
        aberto={confirmaLote}
        titulo="Gerar 25 inativos? Usa 3 chamadas."
        acoes={[{ id: "gerar", rotulo: "Gerar", icone: Sparkles, aoEscolher: () => gerar.mutate() }]}
        aoFechar={() => setConfirmaLote(false)}
      />
      <ActionSheet
        aberto={confirmaAtivar}
        titulo={inativos === 1 ? "Ativar o NPC inativo?" : `Ativar os ${inativos} inativos?`}
        acoes={[{ id: "ativar-todos", rotulo: "Ativar todos", icone: Power, aoEscolher: () => ativarTodos.mutate() }]}
        aoFechar={() => setConfirmaAtivar(false)}
      />
    </section>
  );
}

function FolhaNpc({ npc: aberto, aoFechar }: { npc: NpcParaSalvar | null; aoFechar: () => void }) {
  // Guarda o último: na saída da folha o formulário não some antes da animação acabar.
  const ultimo = useRef<NpcParaSalvar | null>(null);
  if (aberto) ultimo.current = aberto;
  const npc = aberto ?? ultimo.current;
  return (
    <Folha aberto={!!aberto} titulo={npc?.id ? "Editar NPC" : "Novo NPC"} aoFechar={aoFechar} movimento="beta">
      {(fechar) =>
        npc && (
          <>
            <FormNpc key={npc.id ?? "novo"} inicial={npc} aoSalvar={() => fechar()} />
            {npc.id && <MemoriaDoNpc id={npc.id} />}
          </>
        )
      }
    </Folha>
  );
}

// O que o NPC aprendeu de cada artista nos posts que comentou (fã: conexões; hater: argumentos). Entra no prompt
// dos próximos comentários; o admin apaga o que não fizer sentido.
function MemoriaDoNpc({ id }: { id: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-npc", "memoria", id], queryFn: async () => (await api.npcMemorias(id)).memorias, ...opcoesConsulta("aoVivo") });
  const apagar = useMutation({
    mutationFn: (artista: string) => api.npcApagarMemoria(id, artista),
    onSuccess: () => {
      toast.success("Memória apagada.");
      void qc.invalidateQueries({ queryKey: ["admin-npc", "memoria", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section data-memoria-npc="" className="mt-5 border-t border-linha pt-4">
      <h3 className="text-sm font-black">Memória</h3>
      <p className="mt-1 break-words text-xs text-texto-secundario">O que este NPC guardou de cada artista. Entra nos próximos comentários.</p>
      <Estado q={q}>
        {q.data?.length === 0 && <p className="mt-2 text-xs text-texto-secundario">Ainda não guardou nada.</p>}
        <ul className="mt-2 space-y-2">
          {q.data?.map((m) => (
            <li key={m.artista} className="min-w-0 rounded-2xl bg-superficie-1 p-3">
              <div className="flex min-w-0 items-start gap-2">
                <p className="min-w-0 flex-1 break-words text-sm font-bold">{m.artista}</p>
                <button
                  type="button"
                  disabled={apagar.isPending}
                  onClick={() => apagar.mutate(m.artista)}
                  className={cn(BOTAO, "min-w-0 shrink-0 bg-superficie-2 px-3 text-xs text-foreground")}
                >
                  <span className="truncate">Apagar</span>
                </button>
              </div>
              <ul className="mt-1 space-y-1">
                {m.lembrancas.map((l, i) => (
                  <li key={i} className="break-words text-xs text-texto-secundario">
                    {l}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Estado>
    </section>
  );
}

function FormNpc({ inicial, aoSalvar }: { inicial: NpcParaSalvar; aoSalvar: () => void }) {
  const qc = useQueryClient();
  const [n, setN] = useState(inicial);
  const [generos, setGeneros] = useState(inicial.gosto_generos.join(", "));
  const muda = (m: Partial<NpcParaSalvar>) => setN((v) => ({ ...v, ...m }));
  const salvar = useMutation({
    mutationFn: () => api.npcSalvar({ ...n, gosto_generos: generos.split(",").map((g) => g.trim()).filter(Boolean) }),
    onSuccess: () => {
      toast.success("NPC salvo.");
      void qc.invalidateQueries({ queryKey: ["admin-npc", "elenco"] });
      aoSalvar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const textos: [keyof NpcParaSalvar & ("nome" | "handle" | "foto_url" | "humor"), string][] = [
    ["nome", "Nome"],
    ["handle", "@"],
    ["foto_url", "Foto (endereço https)"],
    ["humor", "Humor"],
  ];
  const escolhas: [keyof NpcParaSalvar & ("escrita" | "verbosidade"), string, number][] = [
    ["escrita", "Escrita (1 erra muito, 5 escreve muito bem)", 5],
    ["verbosidade", "Tamanho do comentário (1 curto, 3 longo)", 3],
  ];

  return (
    <form
      className="space-y-3 pb-1"
      onSubmit={(e) => {
        e.preventDefault();
        salvar.mutate();
      }}
    >
      {textos.map(([campo, rotulo]) => (
        <label key={campo} className="block text-xs font-bold text-texto-secundario">
          {rotulo}
          <input value={n[campo]} onChange={(e) => muda({ [campo]: e.target.value })} autoCapitalize="none" className={CAMPO} />
        </label>
      ))}
      <label className="block text-xs font-bold text-texto-secundario">
        Estilo (uma linha; é o que vai para a IA)
        <textarea value={n.estilo} onChange={(e) => muda({ estilo: e.target.value })} rows={2} maxLength={200} className={CAMPO} />
      </label>
      <label className="block text-xs font-bold text-texto-secundario">
        Bio (aparece no mini-perfil)
        <textarea value={n.bio} onChange={(e) => muda({ bio: e.target.value })} rows={2} maxLength={300} className={CAMPO} />
      </label>
      {escolhas.map(([campo, rotulo, max]) => (
        <label key={campo} className="block text-xs font-bold text-texto-secundario">
          {rotulo}
          <select value={n[campo]} onChange={(e) => muda({ [campo]: Number(e.target.value) })} className={CAMPO}>
            {Array.from({ length: max }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="block text-xs font-bold text-texto-secundario">
        Atividade (de 0,2 a 1)
        <input type="number" min={0.2} max={1} step={0.01} value={n.atividade} onChange={(e) => muda({ atividade: Number(e.target.value) })} className={CAMPO} />
      </label>
      <label className="block text-xs font-bold text-texto-secundario">
        Gêneros que ouve (separados por vírgula)
        <input value={generos} onChange={(e) => setGeneros(e.target.value)} className={CAMPO} />
      </label>
      <button type="submit" disabled={salvar.isPending} className={cn(BOTAO, "flex w-full bg-destaque text-background")}>
        {salvar.isPending && <Loader2 className="size-4 shrink-0 animate-spin" />}
        <span className="truncate">Salvar NPC</span>
      </button>
    </form>
  );
}

function AbaFila() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-npc", "fila"], queryFn: () => api.npcFila(), ...opcoesConsulta("aoVivo") });
  const reprocessar = useMutation({
    mutationFn: (id: string) => api.npcReprocessar(id),
    onSuccess: () => {
      toast.success("Voltou para a fila.");
      void qc.invalidateQueries({ queryKey: ["admin-npc", "fila"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const d = q.data;

  return (
    <section className="mt-3">
      <Estado q={q}>
        {d && (
          <>
            <div className="rounded-2xl bg-superficie-1 p-4">
              <p className="text-sm font-bold">
                Chamadas de IA hoje: {d.chamadasHoje} de {d.chamadasDiaMax}
              </p>
              <p className="mt-1 break-words text-xs text-texto-secundario">
                {Object.entries(d.contagem)
                  .map(([s, n]) => `${ROTULO_STATUS[s] ?? s}: ${n}`)
                  .join(" · ") || "A fila está vazia."}
              </p>
            </div>
            {d.itens.length === 0 && <Vazio>Nada pendente nem com falha.</Vazio>}
            <ul className="mt-2 space-y-2">
              {d.itens.map((i) => (
                <li key={i.id} className="min-w-0 rounded-2xl bg-superficie-1 p-3">
                  <p className="break-words text-sm font-bold">
                    {i.tipo === "post" ? "Comentários de um post" : "Tréplica"} ·{" "}
                    {/* O vermelho fica no ícone: em texto pequeno sobre o cartão claro ele não passa em 4,5:1. */}
                    {i.status === "falhou" && <AlertTriangle className="mr-1 inline size-4 shrink-0 text-queda" aria-hidden="true" />}
                    <span className={i.status === "falhou" ? "text-foreground" : "text-texto-secundario"}>{ROTULO_STATUS[i.status] ?? i.status}</span>
                  </p>
                  <p className="break-all text-xs text-texto-secundario">
                    {i.id} · {i.tentativas} tentativas
                  </p>
                  {(i.status === "falhou" || i.status === "expirado") && (
                    <button type="button" disabled={reprocessar.isPending} onClick={() => reprocessar.mutate(i.id)} className={cn(BOTAO, "mt-2 bg-superficie-2")}>
                      <RotateCcw className="size-4 shrink-0" />
                      <span className="truncate">Reprocessar</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Estado>
    </section>
  );
}

/** Início da semana (segunda) de uma data, em AAAA-MM-DD. */
function segundaDe(ms: number): string {
  const d = new Date(ms);
  const dia = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dia)).toISOString().slice(0, 10);
}

// Arquivo da revisão semanal (pedido do dono, 22/12): baixa um .md com os comentários de NPC da semana
// para trazer ao Claude e pedir uma revisão. O servidor guarda o histórico mesmo quando o post é apagado.
function AbaHistorico() {
  const [de, setDe] = useState(() => segundaDe(Date.now() - 7 * 86_400_000));
  const baixar = useMutation({
    mutationFn: async () => {
      const r = await api.npcHistorico(de);
      const url = URL.createObjectURL(new Blob([r.arquivo], { type: "text/markdown;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = r.nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return r.total;
    },
    onSuccess: (total) => toast.success(total === 1 ? "Arquivo baixado com 1 comentário." : `Arquivo baixado com ${total} comentários.`),
    onError: (e: Error) => toast.error(e.message || "Não deu para gerar o arquivo. Tente de novo."),
  });
  return (
    <section className="mt-3 space-y-3">
      <p className="break-words text-sm text-texto-secundario">
        Baixe o arquivo da semana e traga para o Claude pedir uma revisão: o que soa real, o que soa robô, o que repetiu. A semana vai de segunda a domingo.
      </p>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-texto-secundario">
          Início da semana
          <input type="date" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} className="min-h-11 rounded-xl bg-superficie-1 px-3 text-base text-foreground" />
        </label>
        <div className="flex min-w-0 gap-2">
          <button type="button" onClick={() => setDe(segundaDe(Date.now()))} className="min-h-11 min-w-0 shrink-0 rounded-full bg-superficie-1 px-4 text-sm font-bold text-foreground">
            <span className="truncate">Esta semana</span>
          </button>
          <button type="button" onClick={() => setDe(segundaDe(Date.now() - 7 * 86_400_000))} className="min-h-11 min-w-0 shrink-0 rounded-full bg-superficie-1 px-4 text-sm font-bold text-foreground">
            <span className="truncate">Semana passada</span>
          </button>
        </div>
      </div>
      <button
        type="button"
        disabled={baixar.isPending}
        onClick={() => baixar.mutate()}
        className="flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-sm font-black text-background disabled:opacity-60"
      >
        <span className="truncate">{baixar.isPending ? "Gerando…" : "Baixar arquivo da semana"}</span>
      </button>
    </section>
  );
}

function AbaDenuncias({ aoEditar }: { aoEditar: (n: NpcParaSalvar) => void }) {
  const q = useQuery({ queryKey: ["admin-npc", "denuncias"], queryFn: async () => (await api.npcDenuncias()).denuncias, ...opcoesConsulta("aoVivo") });
  const elenco = useElenco();
  const { jogador } = useJogador();
  const qc = useQueryClient();
  const [menuDe, setMenuDe] = useState<{ id: string; nome: string } | null>(null);
  const ocultar = useMutation({
    mutationFn: async (id: string) => {
      const r = await api.ocultarComentarioNpc(id, String(jogador?.id ?? ""));
      if (!(r as { ok?: boolean }).ok) throw new Error("Não deu para ocultar. Tente de novo.");
    },
    onSuccess: () => {
      toast.success("Comentário ocultado.");
      void qc.invalidateQueries({ queryKey: ["admin-npc", "denuncias"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section className="mt-3">
      <Estado q={q}>
        {q.data?.length === 0 && <Vazio>Nenhuma denúncia.</Vazio>}
        <ul className="space-y-2">
          {q.data?.map((c) => {
            const npc = elenco.data?.find((n) => n.id === c.npcId);
            return (
              <li key={c.id} className="min-w-0 rounded-2xl bg-superficie-1 p-3">
                <div className="flex min-w-0 items-start gap-2">
                  <p className="min-w-0 flex-1 break-words text-sm font-bold">
                    {c.nome}{" "}
                    <span className="text-xs text-texto-secundario">
                      {c.denuncias === 1 ? "1 denúncia" : `${c.denuncias} denúncias`}
                      {c.oculto ? " · oculto" : ""}
                    </span>
                  </p>
                  {!c.oculto && (
                    <button
                      type="button"
                      aria-label={`Opções da denúncia de ${c.nome}`}
                      onClick={() => setMenuDe(c)}
                      className="grid size-11 shrink-0 place-items-center rounded-full bg-superficie-2 px-1"
                    >
                      <MoreHorizontal className="size-5 shrink-0" />
                    </button>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.texto}</p>
                {npc && (
                  <button type="button" onClick={() => aoEditar(npc)} className={cn(BOTAO, "mt-2 bg-superficie-2")}>
                    <Pencil className="size-4 shrink-0" />
                    <span className="truncate">Editar NPC</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Estado>
      <ActionSheet
        aberto={!!menuDe}
        titulo={menuDe ? `Comentário de ${menuDe.nome}` : undefined}
        acoes={menuDe ? [{ id: "ocultar", rotulo: "Ocultar", icone: EyeOff, destrutiva: true, aoEscolher: () => ocultar.mutate(menuDe.id) }] : []}
        aoFechar={() => setMenuDe(null)}
      />
    </section>
  );
}

function AbaConfig() {
  const q = useQuery({ queryKey: ["admin-npc", "config"], queryFn: async () => (await api.npcConfig()).config, ...opcoesConsulta("aoVivo") });
  return (
    <section className="mt-3">
      <Estado q={q}>{q.data && <FormConfig config={q.data} />}</Estado>
    </section>
  );
}

/** "10000:8, 100000:15" ⇄ [[10000, 8], [100000, 15]]. */
function curvaParaTexto(c: [number, number][]): string {
  return c.map(([x, y]) => `${x}:${y}`).join(", ");
}
function textoParaCurva(t: string): [number, number][] | null {
  const pontos = t
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.replace(/[._\s]/g, "").split(":").map(Number));
  if (pontos.length < 2 || pontos.some((p) => p.length !== 2 || !p.every((n) => Number.isFinite(n) && n > 0) || p[1]! > 500))
    return null;
  return pontos.map(([x, y]) => [x!, y!] as [number, number]).sort((a, b) => a[0] - b[0]);
}

function FormConfig({ config }: { config: ConfigNpc }) {
  const qc = useQueryClient();
  const [chamadas, setChamadas] = useState(String(config.chamadasDiaMax));
  const [porRodada, setPorRodada] = useState(String(config.postsPorRodada));
  const [prob, setProb] = useState(String(Math.round(config.probTreplica * 100)));
  const [modelo, setModelo] = useState(config.modelo);
  const [curva, setCurva] = useState(curvaParaTexto(config.curvaComentarios ?? []));
  const salvar = useMutation({
    mutationFn: (mudanca: Partial<ConfigNpc>) => api.npcSalvarConfig(mudanca),
    onSuccess: (r) => {
      qc.setQueryData(["admin-npc", "config"], r.config);
      toast.success("Configuração salva.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const interruptores = [
    ["ligado", "Comentários automáticos", "Vale para posts novos. A chave da IA é configurada fora do app."],
    ["curtidasLigado", "Curtidas automáticas", "Vale para todo post novo de artista, qualquer que seja a opção de comentários. Ao ligar, também preenche uma vez os posts antigos que ainda não têm curtidas."],
  ] as const;
  const numeros: [string, string, (v: string) => void][] = [
    ["Chamadas de IA por dia (máximo)", chamadas, setChamadas],
    ["Posts gerados a cada 10 minutos (o cron faz no máximo 2)", porRodada, setPorRodada],
    ["Chance de tréplica (%)", prob, setProb],
  ];

  return (
    <>
      <div className="space-y-2">
        {interruptores.map(([campo, titulo, ajuda]) => (
          <button
            key={campo}
            type="button"
            role="switch"
            aria-checked={config[campo]}
            disabled={salvar.isPending}
            onClick={() => salvar.mutate({ [campo]: !config[campo] })}
            className="flex w-full min-w-0 items-center gap-3 rounded-2xl border border-linha-controle bg-superficie-1 px-4 py-3 text-left disabled:opacity-50"
          >
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-bold">
                {titulo}: {config[campo] ? "Ligado" : "Desligado"}
              </span>
              <span className="block break-words text-xs text-texto-secundario">{ajuda}</span>
            </span>
            <Power className={cn("size-6 shrink-0", config[campo] ? "text-alta" : "text-texto-secundario")} aria-hidden="true" />
          </button>
        ))}
      </div>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const curvaComentarios = textoParaCurva(curva);
          if (!curvaComentarios) {
            toast.error("Comentários por porte: use pares seguidores:comentários, como 1000000:25, 10000000:45.");
            return;
          }
          salvar.mutate({
            curvaComentarios,
            chamadasDiaMax: Number(chamadas),
            postsPorRodada: Number(porRodada),
            probTreplica: Number(prob) / 100,
            modelo: modelo.trim(),
          });
        }}
      >
        {numeros.map(([rotulo, valor, mudar]) => (
          <label key={rotulo} className="block text-xs font-bold text-texto-secundario">
            {rotulo}
            <input type="number" inputMode="numeric" min={0} value={valor} onChange={(e) => mudar(e.target.value)} className={CAMPO} />
          </label>
        ))}
        <label className="block text-xs font-bold text-texto-secundario">
          Comentários por porte (seguidores:comentários)
          <input value={curva} onChange={(e) => setCurva(e.target.value)} autoCapitalize="none" autoCorrect="off" className={CAMPO} />
          <span className="mt-1 block break-words font-normal">
            Quantos comentários um post recebe pelo número de seguidores do artista, entre os pontos em escala log. O
            impacto do post muda até 25% para cima ou para baixo.
          </span>
        </label>
        <label className="block text-xs font-bold text-texto-secundario">
          Modelo do Gemini
          <input value={modelo} onChange={(e) => setModelo(e.target.value)} autoCapitalize="none" autoCorrect="off" className={CAMPO} />
        </label>
        <button type="submit" disabled={salvar.isPending} className={cn(BOTAO, "flex w-full bg-destaque text-background")}>
          {salvar.isPending && <Loader2 className="size-4 shrink-0 animate-spin" />}
          <span className="truncate">Salvar configuração</span>
        </button>
      </form>
    </>
  );
}
