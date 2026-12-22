// Regras puras do "Pra fazer hoje" (Início › Para você) e das "Abertas
// agora" (Início › Premiações). Sem DOM e sem leitura: recebem o que
// useDadosInicio já leu. `null` numa fonte = falhou ou sem dado; a fonte
// simplesmente não gera item (as outras continuam).
import { TEXTO_FECHA_SEMANA } from "@/lib/semana";
import { rotuloMissao } from "@/lib/presave/missoes";

export type IconePraFazer = "ticket" | "rocket" | "mic" | "user" | "target" | "trophy" | "star";

export type ItemPraFazer = {
  id: "turne" | "presave" | "performance" | "perfil" | "ponto" | "indicar" | "votacao" | "festival";
  titulo: string;
  apoio: string;
  icone: IconePraFazer;
  cor: string;
  para: { to: string; params?: Record<string, string>; search?: Record<string, string> };
};

export type EntradaPraFazer = {
  turne: { idUnico: string; artista: string; nomeTurne: string; showNumero: number; cidade: string; hoje: boolean }[] | null;
  presave: { albumTituloFull: string; status: string; missoes: { dia: number; tipo: string | null; status: string }[] }[] | null;
  performance: { premiacao: string; artista: string }[] | null;
  perfis: { nome: string; faltando: string[] }[] | null;
  ponto: { musicas: { categorias: Record<string, string> }[] }[] | null;
  indicar: { premiacao: string; encerramento: string; minhas: number | null } | null;
  votacao: { premiacao: string; encerramento: string; categorias: number | null } | null;
  festival: { nome: string; prazo: string } | null;
};

/** Primeiro "dd/mm" de "28/11/2026", "2026-11-28" ou "17/11 às 23:59 (…)"; senão o texto como veio. */
export function diaMes(s: string): string {
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const br = /(\d{1,2})\/(\d{1,2})/.exec(s);
  if (br && (!iso || br.index < iso.index)) return `${br[1].padStart(2, "0")}/${br[2].padStart(2, "0")}`;
  if (iso) return `${iso[3]}/${iso[2]}`;
  return s;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function itemIndicar(i: NonNullable<EntradaPraFazer["indicar"]>): ItemPraFazer {
  const minhas = i.minhas ? ` · ${plural(i.minhas, "indicação sua", "indicações suas")}` : "";
  return {
    id: "indicar",
    titulo: `Indicar ao ${i.premiacao}`,
    apoio: `Indicações até ${diaMes(i.encerramento)}${minhas}`,
    icone: "trophy",
    cor: "#f59e0b",
    para: { to: "/premiacoes/indicar" },
  };
}

function itemVotacao(v: NonNullable<EntradaPraFazer["votacao"]>, praFazer: boolean): ItemPraFazer {
  const categorias = v.categorias ? ` · ${plural(v.categorias, "categoria", "categorias")}` : "";
  return {
    id: "votacao",
    titulo: praFazer ? `Votação do ${v.premiacao} aberta` : `Votação do ${v.premiacao}`,
    apoio: `Termina em ${diaMes(v.encerramento)}${categorias}`,
    icone: praFazer ? "trophy" : "star",
    cor: praFazer ? "#f59e0b" : "#e11d48",
    para: { to: "/premiacoes/votacao" },
  };
}

function itemFestival(f: NonNullable<EntradaPraFazer["festival"]>): ItemPraFazer {
  return {
    id: "festival",
    titulo: `Inscrição: ${f.nome}`,
    apoio: `Inscrições abertas até ${diaMes(f.prazo)}`,
    icone: "ticket",
    cor: "#ec4899",
    para: { to: "/festivais/inscricao" },
  };
}

/** Itens do "Pra fazer hoje", na ordem fixa: turne, presave, performance, perfil, ponto, indicar, votacao, festival. */
export function montarPraFazer(e: EntradaPraFazer): ItemPraFazer[] {
  const itens: ItemPraFazer[] = [];

  const turne = e.turne?.find((m) => m.hoje);
  if (turne)
    itens.push({
      id: "turne",
      titulo: "Ação do dia na turnê",
      apoio: `${turne.nomeTurne} · show ${turne.showNumero} · ${turne.cidade}`,
      icone: "ticket",
      cor: "#10b981",
      para: { to: "/tours/$nome", params: { nome: turne.artista }, search: { id: turne.idUnico } },
    });

  for (const c of e.presave ?? []) {
    if (c.status !== "ativa") continue;
    const m = c.missoes.find((x) => x.status === "pendente" && x.tipo);
    if (!m?.tipo) continue;
    itens.push({
      id: "presave",
      titulo: `Missão do pre-save · dia ${m.dia}`,
      apoio: `${rotuloMissao(m.tipo)} · ${c.albumTituloFull}`,
      icone: "rocket",
      cor: "#957AF8",
      para: { to: "/empire-play/gestao-presave", search: { aba: "minhas" } },
    });
    break;
  }

  const perf = e.performance ?? [];
  if (perf.length)
    itens.push({
      id: "performance",
      titulo: "Performance Award pendente",
      apoio: perf.length === 1 ? `${perf[0].premiacao} · ${perf[0].artista}` : `${perf.length} pendentes`,
      icone: "mic",
      cor: "#ec4899",
      para: { to: "/empire-play/gestao", search: { acao: "performance" } },
    });

  for (const p of e.perfis ?? [])
    itens.push({
      id: "perfil",
      titulo: `Complete o perfil de ${p.nome}`,
      apoio: `Falta: ${p.faltando.join(" e ")}`,
      icone: "user",
      cor: "#f59e0b",
      para: { to: "/artistas/$nome", params: { nome: p.nome }, search: { aba: "gestao" } },
    });

  const semPontos = (e.ponto ?? [])
    .flatMap((g) => g.musicas)
    .filter((m) => Object.values(m.categorias).every((v) => !String(v ?? "").trim())).length;
  if (semPontos)
    itens.push({
      id: "ponto",
      titulo: "Distribuir seus pontos da semana",
      apoio: `${plural(semPontos, "música sem pontos", "músicas sem pontos")} · ${TEXTO_FECHA_SEMANA}`,
      icone: "target",
      cor: "#0ea5e9",
      para: { to: "/ponto" },
    });

  if (e.indicar) itens.push(itemIndicar(e.indicar));
  if (e.votacao) itens.push(itemVotacao(e.votacao, true));
  if (e.festival) itens.push(itemFestival(e.festival));
  return itens;
}

/** Itens das "Abertas agora" (aba Premiações): indicar, votação e festival. */
export function abertasAgora(e: Pick<EntradaPraFazer, "indicar" | "votacao" | "festival">): ItemPraFazer[] {
  const itens: ItemPraFazer[] = [];
  if (e.indicar) itens.push(itemIndicar(e.indicar));
  if (e.votacao) itens.push(itemVotacao(e.votacao, false));
  if (e.festival) itens.push(itemFestival(e.festival));
  return itens;
}
