import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { clearStoredLogin } from "@/components/LoginScreen";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";
import {
  gruposMeuImperio,
  type AcaoMeuImperio,
  type ExpansaoMeuImperio,
  type ItemMeuImperio,
} from "@/lib/beta/casca-telas";

/** Mesmo corpo do Sair do ☰ (__root.tsx). */
export function sair(): void {
  clearStoredLogin();
  localStorage.removeItem("tg_user_cache");
  window.location.reload();
}

/** Título de seção do protótipo (`.h2`): 18/800, margem 22 em cima e 14 embaixo; link roxo opcional à direita. */
export function TituloSecao({ titulo, link }: { titulo: string; link?: ReactNode }) {
  return (
    <div className="mx-4 mb-3.5 mt-[22px] flex items-baseline justify-between gap-2.5">
      <h2 className="p-h2 m-0 min-w-0 truncate">{titulo}</h2>
      {link}
    </div>
  );
}

const CLASSE_LINHA =
  "flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left tracking-normal transition-colors hover:bg-[var(--p-surface2)]";

function Conteudo({ item, subtitulo }: { item: ItemMeuImperio; subtitulo?: string }) {
  const sub = subtitulo ?? item.subtitulo;
  return (
    <>
      <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: item.cor }}>
        <IconeP nome={item.icone} className="size-[17px] shrink-0" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate font-bold">{item.rotulo}</b>
        {sub && <small className="block truncate text-[12.5px] text-[var(--p-muted)]">{sub}</small>}
      </span>
    </>
  );
}

const Chevron = ({ aberto }: { aberto?: boolean }) => (
  <IconeP
    nome="chev"
    className={`size-[18px] shrink-0 text-[var(--p-muted)] transition-transform ${aberto ? "rotate-90" : ""}`}
  />
);

export type ExpansoesMeuImperio = Partial<Record<ExpansaoMeuImperio, { subtitulo?: string; conteudo: ReactNode }>>;

/**
 * Grupos do Meu Império no visual do protótipo (`.group` com linhas de
 * ícone colorido + subtítulo). Itens com `expande` abrem o bloco dado em
 * `expansoes` dentro do próprio grupo; `acao` chama `aoAcao`.
 */
export function MeuImperioAtalhos({
  admin,
  impersonando = false,
  expansoes = {},
  aoAcao,
}: {
  admin: boolean;
  impersonando?: boolean;
  expansoes?: ExpansoesMeuImperio;
  aoAcao: (acao: AcaoMeuImperio) => void;
}) {
  const [aberta, setAberta] = useState<ExpansaoMeuImperio | null>(null);
  const grupos = gruposMeuImperio(admin, { impersonando });
  return (
    <nav aria-label="Atalhos do Meu Império">
      {grupos.map((g) => (
        <section key={g.titulo}>
          <TituloSecao titulo={g.titulo} />
          <div className="mx-4 overflow-hidden rounded-[var(--p-radius)] bg-[var(--p-surface)] [&>*+*]:border-t [&>*+*]:border-[var(--p-line)]">
            {g.itens.map((i) => {
              if (i.expande) {
                const ex = expansoes[i.expande];
                const estaAberta = aberta === i.expande;
                return (
                  <div key={i.id}>
                    <button
                      type="button"
                      aria-expanded={estaAberta}
                      onClick={() => setAberta(estaAberta ? null : i.expande!)}
                      className={CLASSE_LINHA}
                    >
                      <Conteudo item={i} subtitulo={ex?.subtitulo} />
                      <Chevron aberto={estaAberta} />
                    </button>
                    {estaAberta && ex && <div className="px-3.5 pb-3">{ex.conteudo}</div>}
                  </div>
                );
              }
              if (i.acao) {
                const acao = i.acao;
                return (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => (acao === "sair" ? sair() : aoAcao(acao))}
                    className={CLASSE_LINHA}
                  >
                    <Conteudo item={i} />
                    <Chevron />
                  </button>
                );
              }
              return (
                <Link key={i.id} to={i.to!} {...(i.search ? { search: i.search } : {})} className={CLASSE_LINHA}>
                  <Conteudo item={i} />
                  <Chevron />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </nav>
  );
}
