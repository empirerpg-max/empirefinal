import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Folha } from "@/components/Beta/Folha";
import { AlturaAnimada } from "@/components/Movimento/AlturaAnimada";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { useIsAdmin } from "@/hooks/useJogador";
import { haptic } from "@/lib/telegram";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { IconeProto } from "./IconeProto";
import {
  CRIAR_EDITAR,
  CRIAR_PRINCIPAIS,
  CRIAR_SUB,
  itensMais,
  stateCriar,
  type ItemCriar,
} from "@/lib/casca/criar";

type Sub = "album" | "presave";

const TITULO_SUB: Record<Sub, string> = { album: "Novo álbum", presave: "Pre-save" };

/**
 * Folha "Criar" da casca do Beta (spec 5.7.1): 6 principais em 3×2, "Editar
 * meus lançamentos", "Mais opções" que abre dentro da folha e subfolhas
 * (Novo álbum, Pre-save) que trocam o conteúdo da MESMA camada — sem nova
 * entrada no histórico, então o voltar do celular fecha a folha inteira.
 * Item que muda de tela usa `fechar(depois)` (a entrada da folha sai antes
 * de navegar; ver useHistoryOverlay).
 * Movimento (6.23): a folha nasce do botão que a abriu (`origem`); trocar de
 * subfolha e abrir "Mais opções" é cross-fade desfocado no lugar, a altura
 * acompanha com a mola e os itens entram em cascata.
 */
export function FolhaCriar({
  aberto,
  aoFechar,
  aoVincularArtista,
  origem,
  tamanho = "celular",
}: {
  tamanho?: TamanhoCasca;
  aberto: boolean;
  aoFechar: () => void;
  aoVincularArtista: () => void;
  origem?: { x: number; y: number } | null;
}) {
  const mov = useMovimento();
  const router = useRouter();
  const admin = useIsAdmin();
  const [sub, setSub] = useState<Sub | null>(null);
  const [maisAberto, setMaisAberto] = useState(false);

  // Cada abertura começa na raiz, com "Mais opções" recolhido.
  useEffect(() => {
    if (aberto) return;
    setSub(null);
    setMaisAberto(false);
  }, [aberto]);

  const mais = itensMais(admin);
  const maisComuns = mais.filter((i) => !i.soAdmin);
  const maisAdmin = mais.filter((i) => i.soAdmin);

  const tocar = (item: ItemCriar, fechar: (depois?: () => void) => void) => {
    if (item.emBreve) return;
    const d = item.destino;
    haptic.selection();
    if (d.tipo === "sub") {
      setSub(d.sub);
      return;
    }
    if (d.tipo === "vincularArtista") {
      fechar(aoVincularArtista);
      return;
    }
    fechar(() => {
      // `state` com carimbo novo: empurra entrada mesmo se o destino for a URL atual.
      void router.navigate({
        to: d.to as any,
        search: (d.search ?? {}) as any,
        state: ((anterior: unknown) => stateCriar(anterior, Date.now())) as any,
      });
    });
  };

  return (
    <Folha
      aberto={aberto}
      titulo={sub ? TITULO_SUB[sub] : "Criar"}
      aoFechar={aoFechar}
      larga
      // Computador: o painel alto do protótipo (vai quase até o topo, "Só admin"
      // à vista sem rolar); celular/tablet: a folha de baixo (62% da tela).
      alturaMax={tamanho === "computador" ? "max-h-[calc(100dvh-1rem)]" : "max-h-[62dvh]"}
      arrastavel
      movimento="beta"
      origem={origem}
      voltar={sub ? { rotulo: "Criar", aoVoltar: () => setSub(null) } : undefined}
    >
      {(fechar) => (
        <AlturaAnimada>
        <AnimatePresence initial={false} mode="popLayout">
        {sub ? (
          <motion.div
            key={sub}
            className="min-w-0 overflow-hidden rounded-[18px] divide-y divide-linha"
            initial={mov.troca.initial as any}
            animate={mov.troca.animate as any}
            exit={mov.troca.exit as any}
          >
            {CRIAR_SUB[sub].map((item, i) => (
              <ItemLinha key={item.id} item={item} ordem={i} aoTocar={() => tocar(item, fechar)} />
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="raiz"
            className="relative"
            initial={mov.troca.initial as any}
            animate={mov.troca.animate as any}
            exit={mov.troca.exit as any}
          >
            {/* Protótipo `.crGrid`/`.crT`: 3 colunas, blocos em bg-folha-2 sem contorno. */}
            <div className="grid grid-cols-3 gap-2">
              {CRIAR_PRINCIPAIS.map((item) => {
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-criar={item.id}
                    onClick={() => tocar(item, fechar)}
                    className={`min-w-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-folha-2 px-1.5 py-3.5 text-center ${CLASSE_TOQUE}`}
                  >
                    <span className="grid size-9 shrink-0 place-items-center">
                      <IconeProto nome={item.icone} className="size-6 shrink-0 text-destaque" />
                    </span>
                    <span className="max-w-full min-w-0 line-clamp-2 break-words text-[12.5px] font-bold leading-tight">
                      {item.rotulo}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-criar={CRIAR_EDITAR.id}
              onClick={() => tocar(CRIAR_EDITAR, fechar)}
              className={`mt-2.5 w-full min-w-0 min-h-12 flex items-center gap-3 rounded-2xl bg-folha-2 px-3.5 py-3 text-left ${CLASSE_TOQUE}`}
            >
              <IconeProto nome={CRIAR_EDITAR.icone} className="size-5 shrink-0 text-destaque" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{CRIAR_EDITAR.rotulo}</span>
                {CRIAR_EDITAR.descricao && (
                  <span className="block truncate text-xs text-texto-secundario">{CRIAR_EDITAR.descricao}</span>
                )}
              </span>
              <ChevronRight className="size-[18px] shrink-0 text-texto-secundario" aria-hidden="true" />
            </button>

            {/* "(10)": o número do spec 5.7.1 conta só as opções de todo mundo; as de admin vêm à parte. */}
            <button
              type="button"
              aria-expanded={maisAberto}
              onClick={() => setMaisAberto((v) => !v)}
              className={`mt-1.5 w-full min-w-0 min-h-11 flex items-center gap-1.5 px-1 py-3 text-left text-[13.5px] font-bold ${CLASSE_TOQUE}`}
            >
              <span className="min-w-0 truncate">{maisAberto ? "Menos opções" : "Mais opções"}</span>
              <span className="shrink-0 text-texto-secundario">({maisComuns.length})</span>
              <ChevronRight
                className={`ml-auto size-[18px] shrink-0 text-texto-secundario transition-[rotate] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${maisAberto ? "rotate-90" : ""}`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence initial={false} mode="popLayout">
            {maisAberto && (
              <motion.div
                key="mais"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                exit={mov.troca.exit as any}
              >
                <div className="grid grid-cols-2 gap-1.5">
                  {maisComuns.map((item, i) => (
                    <ItemCompacto key={item.id} item={item} ordem={i} aoTocar={() => tocar(item, fechar)} />
                  ))}
                </div>
                {maisAdmin.length > 0 && (
                  <div>
                    {/* Protótipo `.crSec` e spec 6.17 ("SÓ ADMIN"): aceito no chart. */}
                    {/* unslop-anything-ignore tracked-caps-label */}
                    <p className="mb-1.5 mt-3 text-[11px] font-bold uppercase tracking-[0.06em] text-texto-secundario">
                      Só admin
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {maisAdmin.map((item, i) => (
                        <ItemCompacto
                          key={item.id}
                          item={item}
                          ordem={maisComuns.length + i}
                          aoTocar={() => tocar(item, fechar)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
            </AnimatePresence>
          </motion.div>
        )}
        </AnimatePresence>
        </AlturaAnimada>
      )}
    </Folha>
  );
}

/**
 * Item das "Mais opções" (protótipo `.crL`: 2 colunas, alvo ≥ 44 px, ícone
 * cinza). Cinema: o rótulo já diz "(em breve)" como no protótipo; o toque não
 * faz nada (`aria-disabled`).
 */
function ItemCompacto({ item, ordem, aoTocar }: { item: ItemCriar; ordem: number; aoTocar: () => void }) {
  const { item: cascata } = useMovimento();
  const c = cascata(ordem);
  return (
    <motion.button
      initial={c.initial as any}
      animate={c.animate as any}
      type="button"
      data-criar={item.id}
      aria-disabled={item.emBreve || undefined}
      onClick={aoTocar}
      className={`min-w-0 min-h-11 flex items-center gap-2.5 rounded-xl bg-folha px-3 py-2 text-left hover:bg-folha-2 ${item.emBreve ? "cursor-default" : CLASSE_TOQUE}`}
    >
      <IconeProto nome={item.icone} className="size-[18px] shrink-0 text-texto-secundario" />
      <span className="min-w-0 flex-1 line-clamp-2 break-words text-[13px] font-bold leading-tight">
        {item.rotulo}
      </span>
    </motion.button>
  );
}

/** Item de subfolha (protótipo: linha do grupo, título + linha de apoio + ›). */
function ItemLinha({ item, ordem, aoTocar }: { item: ItemCriar; ordem: number; aoTocar: () => void }) {
  const { item: cascata } = useMovimento();
  const c = cascata(ordem);
  return (
    <motion.button
      initial={c.initial as any}
      animate={c.animate as any}
      type="button"
      data-criar={item.id}
      onClick={aoTocar}
      className={`w-full min-w-0 min-h-12 flex items-center gap-3 px-3.5 py-3 text-left hover:bg-folha-2 ${CLASSE_TOQUE}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{item.rotulo}</span>
        {item.descricao && <span className="block truncate text-[12.5px] text-texto-secundario">{item.descricao}</span>}
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-texto-secundario" aria-hidden="true" />
    </motion.button>
  );
}
