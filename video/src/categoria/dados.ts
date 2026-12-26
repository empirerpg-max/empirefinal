// As categorias da premiação, lidas dos pódios apurados.
//
// Nada aqui é digitado: 53 categorias, 409 recortes e 1915 colocados saem de
// docs/wrapped/wrapped-2026-podios.md, que o próprio apurador do app gerou a
// partir de 28.160 linhas de chart.
//
// O arquivo vem de scripts/gerar-categorias.ts, porque o empacotador do
// Remotion não importa markdown — a fonte continua sendo o documento.
//
// O que resta para fazer à mão é UMA coisa: apontar o vídeo de cada colocado
// em clipes.ts, conforme eles chegarem. Enquanto um vídeo não existe, a peça usa
// a carta do artista e roda inteira — nunca fica um buraco esperando arquivo.
import { PODIOS } from "./podios-apurados";
import type { DadosDaCategoria } from "./Categoria";
import { clipeDe, trechoDe } from "./clipes";
import { unidadeDe } from "./texto";
import CORTADOS from "./clipes-cortados.json";

export const CATEGORIAS = PODIOS;

/** Monta o objeto que a peça recebe, com os vídeos que já existirem. */
export function daCategoria(categoria: string, recorte = "Geral"): DadosDaCategoria {
  const c = CATEGORIAS.find((x) => x.categoria === categoria);
  if (!c) throw new Error(`categoria não apurada: ${categoria}`);
  const r = c.recortes.find((x) => x.recorte === recorte);
  if (!r) throw new Error(`${categoria} não tem o recorte ${recorte}`);
  return {
    categoria: c.categoria,
    recorte,
    criterio: c.criterio,
    unidade: unidadeDe(c.categoria),
    itens: r.itens.map((i) => {
      const clipe = clipeDe(categoria, i.rotulo);
      const nome = clipe && trechoDe(categoria, clipe);
      const tela = nome ? (CORTADOS as Record<string, { w: number; h: number }>)[nome] : undefined;
      return nome && tela ? { ...i, clipe: { nome, proporcao: tela.w / tela.h } } : i;
    }),
  };
}
