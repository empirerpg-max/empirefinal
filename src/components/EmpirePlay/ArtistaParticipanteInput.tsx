import { useMemo, useState } from "react";
import { SmartImg } from "@/components/SmartImg";
import { normalizeNome } from "@/lib/api";
import { useArtistas } from "@/lib/catalogo/leituras";

/**
 * Campo de "artista participante" (feat) com lista própria do app.
 *
 * Antes era um <input list> (datalist nativo) montado só com os artistas
 * que já tinham música no catálogo do Empire Play — quem ainda não tinha
 * nenhuma música não aparecia, e o datalist nativo é branco e funciona mal
 * no celular. Agora a lista vem da aba ARTISTAS inteira
 * (/api/artistas/listar-todos, cache compartilhado do react-query) somada
 * aos nomes extras recebidos (artistas do catálogo/perfil), com busca
 * enquanto digita. O texto continua livre: dá pra digitar um nome que não
 * está na lista.
 */
type Props = {
  value: string;
  onChange: (valor: string) => void;
  placeholder?: string;
  /** Nomes a mais pra sugerir (ex.: artistas do catálogo e do perfil). */
  extras?: string[];
  className?: string;
};

const MAX_ITENS = 40;

export function ArtistaParticipanteInput({ value, onChange, placeholder, extras, className }: Props) {
  const [aberto, setAberto] = useState(false);
  const { data: artistas, isLoading } = useArtistas("all", null);

  const todos = useMemo(() => {
    const porChave = new Map<string, { nome: string; foto: string }>();
    (artistas || []).forEach((a) => {
      const chave = normalizeNome(a.nome);
      if (chave && !porChave.has(chave)) porChave.set(chave, { nome: a.nome, foto: a.foto || "" });
    });
    (extras || []).forEach((nome) => {
      const chave = normalizeNome(nome);
      if (chave && !porChave.has(chave)) porChave.set(chave, { nome, foto: "" });
    });
    return Array.from(porChave.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [artistas, extras]);

  const filtrados = useMemo(() => {
    const q = normalizeNome(value);
    const lista = q ? todos.filter((a) => normalizeNome(a.nome).includes(q)) : todos;
    return lista.slice(0, MAX_ITENS);
  }, [todos, value]);

  // Esconde a lista quando o texto já é exatamente o único resultado
  // (acabou de escolher) — evita a lista "grudada" aberta.
  const jaEscolhido =
    filtrados.length === 1 && normalizeNome(filtrados[0].nome) === normalizeNome(value);

  return (
    <div className="relative w-full min-w-0">
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setAberto(false);
        }}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />
      {aberto && !jaEscolhido && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-y-auto overscroll-contain rounded-xl bg-fundo-neutro-900 border border-linha shadow-2xl">
          {isLoading && todos.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-texto-secundario-2">Carregando artistas...</div>
          ) : filtrados.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-texto-secundario-2">
              Nenhum artista encontrado — o nome digitado será usado assim mesmo.
            </div>
          ) : (
            filtrados.map((a) => (
              <button
                key={a.nome}
                type="button"
                // onMouseDown + preventDefault: escolhe antes do blur do input
                // fechar a lista.
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(a.nome);
                  setAberto(false);
                }}
                className="w-full min-w-0 flex items-center gap-2 px-3 py-2 hover:bg-fundo-esmeralda-500-10 text-left border-b border-linha-2 last:border-b-0"
              >
                <div className="size-6 rounded-full bg-fundo-neutro-800 overflow-hidden shrink-0">
                  {a.foto && (
                    <SmartImg src={a.foto} size={50} alt="" className="w-full h-full object-cover" />
                  )}
                </div>
                <span className="text-sm text-texto-principal truncate">{a.nome}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
