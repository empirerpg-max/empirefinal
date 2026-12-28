// Monta o que o anúncio de performance e o encerramento recebem.
import { CLIPES } from "./categoria/clipes";
import CORTADOS from "./categoria/clipes-cortados.json";
import type { DadosDoCaminho } from "./caminho/Caminho";
import { ULTIMA, entregues } from "./caminho/categorias";
import type { DadosDoCorredor } from "./corredor/Corredor";
import { elenco } from "./corredor/elenco";
import type { DadosDoEncerramento } from "./encerramento/Encerramento";
import { vencedores } from "./encerramento/vencedores";
import type { DadosDaPerformance } from "./performance/Performance";
import { type Performer, clipeDoPerformer } from "./performance/performers";

const telaDe = (nome?: string) => {
  const t = nome ? (CORTADOS as Record<string, { w: number; h: number }>)[nome] : undefined;
  return nome && t ? { nome, proporcao: t.w / t.h, desde: CLIPES[nome]?.aparece } : undefined;
};

export const dadosDaPerformance = (p: Performer): DadosDaPerformance => ({
  artista: p.artista,
  clipe: telaDe(clipeDoPerformer(p)),
});

export const dadosDoEncerramento = (): DadosDoEncerramento => ({
  vencedores: vencedores().map((v) => ({ ...v, tela: telaDe(v.clipe) })),
  chamada: "Até 2027",
  trilha: "categorias/trilha-final.m4a",
});

export const dadosDoCorredor = (): DadosDoCorredor => {
  const { paredes, fundo } = elenco();
  return { paredes: paredes.map((p) => ({ ...p, proporcao: telaDe(p.nome)?.proporcao ?? 16 / 9 })), fundo, chamada: "Até 2027", trilha: "corredor/trilha.m4a" };
};

export const dadosDoCaminho = (): DadosDoCaminho => {
  const { paredes, telao } = entregues();
  return { paredes: paredes.map((p) => ({ ...p, proporcao: telaDe(p.clipe)?.proporcao ?? 16 / 9 })), telao, ultima: ULTIMA, trilha: "corredor/caminho.m4a" };
};
