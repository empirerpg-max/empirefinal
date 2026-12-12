// Aba Tá na Mídia (fase 4, Task 14; fase 4b, Task 6): a grade alta dos perfis de mídia compartilhados (qualquer jogador
// pode postar e interagir como eles). Tocar no tile abre a página do perfil, onde "Interagir como" tem o botão em largura
// inteira; o tile do perfil com quem o jogador age aparece marcado. O avatar do veículo aparece INTEIRO (R10).
import { ehPerfilDeMidia, type PerfilSocialApi } from "@/lib/social/perfil";
import { gradienteDoArtista } from "@/lib/social/artistaCor";
import { GradeAlta } from "./GradeAlta";

export function AbaMidia({
  perfis,
  ativo,
  aoAbrir,
}: {
  perfis: PerfilSocialApi[];
  ativo: string | null;
  aoAbrir: (p: PerfilSocialApi) => void;
}) {
  const vistos = new Set<string>();
  const midias = perfis.filter(ehPerfilDeMidia).filter((p) => {
    const k = p.artista.trim().toLowerCase();
    if (!k || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  const euSou = (p: PerfilSocialApi) => ativo !== null && ativo.trim().toLowerCase() === p.artista.trim().toLowerCase();
  return (
    <div data-aba-social="midia" className="pb-4">
      <p className="mx-4 mb-3 break-words text-[13px] text-texto-secundario">
        Perfis de mídia compartilhados: qualquer jogador pode postar e interagir como eles. Toque num perfil para abrir a página dele — é lá que fica o botão
        &quot;Interagir como&quot;.
      </p>
      {midias.length === 0 ? (
        <p className="py-10 text-center text-[14px] font-bold text-texto-secundario">Nenhum perfil de mídia disponível ainda.</p>
      ) : (
        <GradeAlta
          itens={midias}
          chave={(p) => p.artista}
          rotulo={(p) => `Abrir o perfil de ${p.artista}${euSou(p) ? " (você interage como ele)" : ""}`}
          fundo={(p) => ({ url: p.avatar_url || p.avatar || p.foto, gradiente: gradienteDoArtista(p.artista), inteiro: true })}
          selo={(p) => ({ texto: p.artista })}
          aoAbrir={aoAbrir}
          marcado={euSou}
        />
      )}
    </div>
  );
}
