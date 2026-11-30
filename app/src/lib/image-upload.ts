/**
 * Redimensionne et compresse une image choisie localement vers un Data URL WebP/JPEG
 * afin de pouvoir la stocker directement en base sans bucket objet externe.
 */
export async function fileToResizedDataUrl(
  file: File,
  options: { maxDimension: number; quality?: number }
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Veuillez sélectionner un fichier image (PNG, JPG, WebP, GIF).");
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Impossible de lire cette image."));
      el.src = imageUrl;
    });

    const scale = Math.min(1, options.maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas non supporté par le navigateur.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mime = file.type === "image/png" ? "image/png" : "image/webp";
    return canvas.toDataURL(mime, options.quality ?? 0.85);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
