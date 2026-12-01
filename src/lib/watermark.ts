const LABEL = "CorrigéPro";

/** Burns the "CorrigéPro" watermark into a downloaded PDF or image. Other files pass through. */
export async function watermarkFile(blob: Blob): Promise<Blob> {
  const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  const isPdf = String.fromCharCode(...head) === "%PDF-";
  if (isPdf) return watermarkPdf(blob);
  if (blob.type.startsWith("image/")) return watermarkImage(blob);
  return blob;
}

async function watermarkPdf(blob: Blob): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
  const pdf = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.max(18, Math.min(width, height) / 12);
    const textWidth = font.widthOfTextAtSize(LABEL, size);
    const stepX = textWidth * 1.6;
    const stepY = size * 5;
    for (let y = -height; y < height * 2; y += stepY) {
      for (let x = -width; x < width * 2; x += stepX) {
        page.drawText(LABEL, { x, y, size, font, color: rgb(0.4, 0.4, 0.45), opacity: 0.15, rotate: degrees(-30) });
      }
    }
  }
  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

async function watermarkImage(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return blob;
  ctx.drawImage(bitmap, 0, 0);
  const size = Math.max(16, Math.min(canvas.width, canvas.height) / 12);
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = "rgba(100,100,115,0.18)";
  ctx.textAlign = "center";
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 6);
  const diag = Math.hypot(canvas.width, canvas.height);
  const stepX = ctx.measureText(LABEL).width * 1.6;
  for (let y = -diag; y < diag; y += size * 5) {
    for (let x = -diag; x < diag; x += stepX) ctx.fillText(LABEL, x, y);
  }
  const type = ["image/png", "image/jpeg", "image/webp"].includes(blob.type) ? blob.type : "image/jpeg";
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.92));
  return out ?? blob;
}
