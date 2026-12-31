import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, FileWarning, Loader2, Minus, Plus, RotateCcw } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DocumentRow } from "@/lib/licencehub";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

type ViewerKind = "pdf" | "image" | "other";

function fileKind(path: string): ViewerKind {
  const extension = path.split("?")[0]?.split(".").pop()?.toLowerCase();
  if (extension === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(extension ?? "")) return "image";
  return "other";
}

export function DocumentViewerDialog({
  document,
  url,
  watermark,
  open,
  onOpenChange,
  onDownload,
  downloading,
}: {
  document: DocumentRow | null;
  url: string | null;
  watermark?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDownload: () => void;
  downloading: boolean;
}) {
  const [viewportWidth, setViewportWidth] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(1);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageNaturalWidth, setImageNaturalWidth] = useState(0);
  const [detectedKind, setDetectedKind] = useState<ViewerKind | null>(null);

  // Le nom du fichier peut ne pas porter d'extension (fichiers choisis depuis
  // un téléphone) : on identifie alors le format réel depuis son contenu.
  useEffect(() => {
    setDetectedKind(null);
    if (!url || !document || fileKind(document.storage_path) !== "other") return;
    let active = true;
    fetch(url)
      .then(async (response) => {
        const type = response.headers.get("content-type") ?? "";
        const head = new Uint8Array((await response.arrayBuffer()).slice(0, 8));
        const pdf = type.includes("pdf") || String.fromCharCode(...head.slice(0, 4)) === "%PDF";
        if (active) setDetectedKind(pdf ? "pdf" : type.startsWith("image/") ? "image" : "other");
      })
      .catch(() => active && setDetectedKind("other"));
    return () => {
      active = false;
    };
  }, [url, document]);

  // Mesure la largeur disponible dès que la zone d'affichage est montée,
  // indépendamment du moment où le dialogue s'ouvre.
  const attachViewport = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const update = () => setViewportWidth(Math.max(0, node.clientWidth - 24));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setPageNumber(1);
    setNumPages(0);
    setPdfZoom(1);
    setImageZoom(1);
    setImageNaturalWidth(0);
  }, [document?.id]);

  if (!document) return null;

  const extensionKind = fileKind(document.storage_path);
  const kind: ViewerKind = extensionKind !== "other" ? extensionKind : detectedKind ?? "pdf";
  const detecting = extensionKind === "other" && detectedKind === null;
  // Zoom par défaut : toute la largeur visible, sans jamais agrandir le document
  // au-delà d'une taille de lecture confortable (un PDF ne dépasse pas ~800 px).
  const pdfBaseWidth = viewportWidth > 0 ? Math.min(viewportWidth, 800) : 0;
  const pageWidth = pdfBaseWidth > 0 ? Math.floor(pdfBaseWidth * pdfZoom) : undefined;
  const imageBaseWidth =
    viewportWidth > 0
      ? imageNaturalWidth > 0
        ? Math.min(viewportWidth, imageNaturalWidth)
        : viewportWidth
      : 0;
  const imageWidth = imageBaseWidth > 0 ? Math.floor(imageBaseWidth * imageZoom) : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="document-viewer-description"
        className="inset-0 top-0 left-0 grid h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden border-0 p-0 duration-150 sm:inset-x-3 sm:top-3 sm:left-3 sm:h-[calc(100dvh-1.5rem)] sm:w-[calc(100vw-1.5rem)] sm:translate-x-0 sm:translate-y-0 sm:rounded-lg sm:border [&>button]:hidden"
      >
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-3 py-2 sm:px-4">
          <DialogClose asChild>
            <Button size="sm" variant="outline" aria-label="Retour">
              <ArrowLeft />Retour
            </Button>
          </DialogClose>
          <div className="min-w-0">
            <DialogTitle className="truncate text-sm sm:text-base">{document.title}</DialogTitle>
            <DialogDescription id="document-viewer-description" className="truncate text-xs">
              {document.subject} · {document.year}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="sm"
              onClick={onDownload}
              disabled={downloading}
              aria-label="Télécharger le document"
            >
              {downloading ? <Loader2 className="animate-spin" /> : <Download />}
              <span className="hidden sm:inline">Télécharger</span>
            </Button>
          </div>
        </header>

        <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] bg-muted/50">
          {kind === "pdf" ? (
            <div className="flex min-w-0 items-center justify-center gap-1 border-b border-border bg-background px-2 py-2">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setPageNumber((page) => Math.max(1, page - 1))}
                disabled={pageNumber <= 1}
                aria-label="Page précédente"
              >
                <ChevronLeft />
              </Button>
              <span className="w-20 text-center text-xs tabular-nums sm:text-sm">
                {numPages ? `${pageNumber} / ${numPages}` : "— / —"}
              </span>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setPageNumber((page) => Math.min(numPages, page + 1))}
                disabled={!numPages || pageNumber >= numPages}
                aria-label="Page suivante"
              >
                <ChevronRight />
              </Button>
              <span className="mx-1 h-5 w-px bg-border" />
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setPdfZoom((zoom) => Math.max(0.75, zoom - 0.25))}
                disabled={pdfZoom <= 0.75}
                aria-label="Réduire le zoom"
              >
                <Minus />
              </Button>
              <span className="w-10 text-center text-xs tabular-nums">{Math.round(pdfZoom * 100)}%</span>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setPdfZoom((zoom) => Math.min(2, zoom + 0.25))}
                disabled={pdfZoom >= 2}
                aria-label="Agrandir le zoom"
              >
                <Plus />
              </Button>
            </div>
          ) : kind === "image" ? (
            <div className="flex items-center justify-center gap-1 border-b border-border bg-background px-2 py-2">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setImageZoom((zoom) => (zoom === 2 ? 1.5 : 1))}
                disabled={imageZoom === 1}
                aria-label="Réduire le zoom"
              >
                <Minus />
              </Button>
              <span className="w-12 text-center text-xs tabular-nums">{Math.round(imageZoom * 100)}%</span>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setImageZoom((zoom) => (zoom === 1 ? 1.5 : 2))}
                disabled={imageZoom === 2}
                aria-label="Agrandir le zoom"
              >
                <Plus />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setImageZoom(1)}
                disabled={imageZoom === 1}
                aria-label="Réinitialiser le zoom"
              >
                <RotateCcw />
              </Button>
            </div>
          ) : (
            <div />
          )}

          <div
            ref={attachViewport}
            className="min-h-0 min-w-0 touch-pan-x touch-pan-y overflow-x-auto overflow-y-auto overscroll-contain"
          >
            {!url || detecting ? (
              <div className="grid h-full place-items-center">
                <Loader2 className="size-7 animate-spin text-muted-foreground" />
              </div>
            ) : kind === "pdf" ? (
              <Document
                file={url}
                onLoadSuccess={({ numPages: total }) => {
                  setNumPages(total);
                  setPageNumber((page) => Math.min(page, total));
                }}
                loading={
                  <div className="grid h-full place-items-center py-16">
                    <Loader2 className="size-7 animate-spin text-muted-foreground" />
                  </div>
                }
                error={
                  <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
                    Impossible d’afficher ce PDF. Vous pouvez toujours le télécharger.
                  </div>
                }
                className="flex min-h-full w-max min-w-full items-start justify-center p-3"
              >
                <div className="relative w-fit max-w-none shrink-0 overflow-visible">
                  <Page pageNumber={pageNumber} {...(pageWidth ? { width: pageWidth } : {})} />
                  {watermark ? <WatermarkOverlay text={watermark} /> : null}
                </div>
              </Document>
            ) : kind === "image" ? (
              <div className="flex min-h-full w-max min-w-full items-start justify-center p-2 sm:p-4">
                <div
                  className="relative max-w-none shrink-0 overflow-visible"
                  {...(imageWidth ? { style: { width: imageWidth } } : {})}
                  onDoubleClick={() => setImageZoom((zoom) => (zoom === 1 ? 2 : 1))}
                >
                  <img
                    src={url}
                    alt={document.title}
                    onLoad={(event) => setImageNaturalWidth(event.currentTarget.naturalWidth)}
                    className="block h-auto w-full max-w-none object-contain"
                  />
                  {watermark ? <WatermarkOverlay text={watermark} /> : null}
                </div>
              </div>
            ) : (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <FileWarning className="mx-auto size-10 text-muted-foreground" />
                  <p className="mt-4 font-semibold">Aperçu indisponible pour ce format</p>
                  <p className="mt-1 text-sm text-muted-foreground">Téléchargez le fichier pour le consulter.</p>
                  <Button className="mt-5" onClick={onDownload} disabled={downloading}>
                    {downloading ? <Loader2 className="animate-spin" /> : <Download />}
                    Télécharger
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function WatermarkOverlay({ text }: { text: string }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 grid select-none grid-cols-2 content-around overflow-hidden text-foreground/15 sm:grid-cols-3"
    >
      {Array.from({ length: 12 }, (_, index) => (
        <span
          key={index}
          className="block rotate-[-28deg] whitespace-nowrap px-2 text-center text-[10px] font-semibold sm:text-xs"
        >
          {text}
        </span>
      ))}
    </div>
  );
}