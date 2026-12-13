export type AwardBadgeInfo = { award: string; ano: string; status: "vencedor" | "indicado" };

// Os arquivos originais (SVG exportado do Figma/Canva) na verdade embrulham
// uma imagem rasterizada opaca com uma máscara de luminância simulando
// transparência — renderizava com fundo branco sólido em vez de
// transparente (o SVG em si não tem bug, mas depender do Drive/proxy pra
// servir esse formato específico é frágil). Composto localmente uma vez só
// (extraindo a imagem + máscara de dentro do SVG) num PNG de verdade com
// canal alfa, e serve como asset estático do próprio app — sem depender do
// Drive pra esses dois ícones específicos.
const ICON_VENCEDOR = "/badges/vencedor.png";
const ICON_INDICADO = "/badges/indicado.png";

/**
 * Cardzinho "Vencedor do X (ano)" / "Indicado ao X (ano)" com ícone+texto —
 * usado onde NÃO há capa/thumb por perto pra disputar espaço (ex: aba
 * Awards do artista, linha de info abaixo do título no Fórum).
 */
export function AwardBadge({ award, ano, status, className = "" }: AwardBadgeInfo & { className?: string }) {
  const label = status === "vencedor" ? `Vencedor do ${award} ${ano}` : `Indicado ao ${award} ${ano}`;
  const icone = status === "vencedor" ? ICON_VENCEDOR : ICON_INDICADO;
  return (
    <span
      className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border backdrop-blur-md max-w-full ${
        status === "vencedor"
          ? "bg-fundo-ambar-500-10 border-linha-ambar-400-30 text-texto-ambar-300"
          : "bg-superficie-1 border-linha text-muted-foreground"
      } ${className}`}
      title={label}
    >
      <img src={icone} alt="" className="size-4 shrink-0" />
      <span className="text-[10px] font-bold truncate">{label}</span>
    </span>
  );
}
