// Missões do pre-save (Gestão Pre save e "Pra fazer hoje" do Início).

export type MissaoTipo =
  | "post_anuncio"
  | "bastidores"
  | "entrevista"
  | "tracklist_reveal"
  | "capa_alternativa"
  | "trecho_letra"
  | "making_of_video"
  | "enquete_fas"
  | "countdown_marco"
  | "desafio_som";

// Catálogo de missões (espelha MISSOES_CATALOGO do backend — só pra
// exibir label/descrição aqui; o peso real/validação vivem no servidor).
export const MISSOES_PRESAVE: { tipo: MissaoTipo; label: string; descricao: string }[] = [
  { tipo: "post_anuncio", label: "Post de anúncio", descricao: "Post social, qualquer rede." },
  {
    tipo: "bastidores",
    label: "Bastidores",
    descricao: 'Post via um perfil de "Tá na Mídia" disponível.',
  },
  {
    tipo: "entrevista",
    label: "Entrevista",
    descricao: "Cadastro direto em Acervo > Entrevistas.",
  },
  {
    tipo: "tracklist_reveal",
    label: "Revelar faixa",
    descricao: "Post social + revela o nome real de uma faixa oculta.",
  },
  { tipo: "capa_alternativa", label: "Capa alternativa", descricao: "Post social, qualquer rede." },
  { tipo: "trecho_letra", label: "Trecho de letra", descricao: "Post social, qualquer rede." },
  {
    tipo: "making_of_video",
    label: "Making of",
    descricao: "TikTok exclusivo OU vídeo real em Fórum > Vídeos.",
  },
  { tipo: "enquete_fas", label: "Enquete pros fãs", descricao: "Post social, qualquer rede." },
  { tipo: "countdown_marco", label: "Marco da contagem", descricao: "Post social, qualquer rede." },
  { tipo: "desafio_som", label: "Desafio de som", descricao: "Post social EXCLUSIVO de TikTok." },
];

/** Rótulo da missão pelo tipo; tipo desconhecido volta como veio. */
export function rotuloMissao(tipo: string): string {
  return MISSOES_PRESAVE.find((m) => m.tipo === tipo)?.label ?? tipo;
}
