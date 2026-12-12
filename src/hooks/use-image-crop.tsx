import { useCallback, useRef, useState, type ReactNode } from "react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ImageCropModal, type ImageCropOptions } from "@/components/ImageCropModal";

/**
 * Injeta o editor de recorte (arrastar + zoom) na frente de qualquer input
 * de upload de imagem já existente — sem precisar reescrever o fluxo de
 * upload de cada tela. Uso:
 *
 *   const { cropModal, cropImage } = useImageCrop({ targetW: 512, targetH: 512, shape: "circle" });
 *   <input type="file" onChange={async (e) => {
 *     const f = e.target.files?.[0];
 *     if (!f) return;
 *     const cropped = await cropImage(f);
 *     if (!cropped) return; // usuário cancelou
 *     // segue o upload normal com `cropped` no lugar do arquivo original
 *   }} />
 *   {cropModal}
 */
/**
 * Camada do recorte com entrada própria no histórico (só quando `historico`): o voltar do celular fecha só o recorte
 * (cancela) e a tela de baixo fica. Sair por qualquer botão desmonta e a entrada é consumida pela própria camada.
 */
function CamadaDoRecorte({ aoVoltar, children }: { aoVoltar: () => void; children: ReactNode }) {
  useHistoryOverlay(true, aoVoltar);
  return <>{children}</>;
}

/**
 * `historico` (padrão false: o comportamento de sempre, nenhuma tela antiga muda): liga a entrada no histórico do recorte.
 * Só os caminhos do Beta passam true (Configurar meus perfis, SocialPostComposer visual="beta"); estender à versão anterior
 * é decisão do dono (R20).
 */
export function useImageCrop(options: ImageCropOptions, historico: boolean = false) {
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const resolverRef = useRef<((file: File | null) => void) | null>(null);

  const cropImage = useCallback((file: File): Promise<File | null> => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setPendingFile(file);
    });
  }, []);

  const finish = useCallback(
    (result: File | null) => {
      setPendingFile(null);
      resolverRef.current?.(result);
      resolverRef.current = null;
    },
    [],
  );

  const modal = pendingFile ? (
    <ImageCropModal
      file={pendingFile}
      options={options}
      onCancel={() => finish(null)}
      onUseOriginal={() => finish(pendingFile)}
      onCropped={(blob) => {
        const cropped = new File([blob], pendingFile.name.replace(/\.\w+$/, ".jpg"), {
          type: "image/jpeg",
        });
        finish(cropped);
      }}
    />
  ) : null;
  const cropModal = modal && historico ? <CamadaDoRecorte aoVoltar={() => finish(null)}>{modal}</CamadaDoRecorte> : modal;

  return { cropModal, cropImage };
}
