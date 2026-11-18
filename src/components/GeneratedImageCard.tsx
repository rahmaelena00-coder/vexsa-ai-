import React, { useEffect, useRef, useState } from "react";
import { Check, Download, Loader2, Maximize2, Sparkles, X } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";

interface GeneratedImageCardProps {
  imageUrl: string;
  prompt?: string;
  language: Language;
  onImageLoaded?: () => void;
  onImageError?: () => void;
}

function getExtensionFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);/);
  if (!match) return "png";
  const subtype = match[1].toLowerCase();
  if (subtype === "jpeg") return "jpg";
  if (subtype.includes("webp")) return "webp";
  return "png";
}

export const GeneratedImageCard: React.FC<GeneratedImageCardProps> = React.memo(({
  imageUrl,
  prompt,
  language,
  onImageLoaded,
  onImageError,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [downloaded, setDownloaded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const notifiedLoadedRef = useRef(false);
  const notifiedErrorRef = useRef(false);
  const preloadImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setStatus("loading");
    notifiedLoadedRef.current = false;
    notifiedErrorRef.current = false;

    const img = preloadImgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        setStatus("loaded");
        if (!notifiedLoadedRef.current) {
          notifiedLoadedRef.current = true;
          onImageLoaded?.();
        }
      } else {
        setStatus("error");
        if (!notifiedErrorRef.current) {
          notifiedErrorRef.current = true;
          onImageError?.();
        }
      }
    }
  }, [imageUrl, onImageLoaded, onImageError]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen]);

  const handleLoadSuccess = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      handleLoadError();
      return;
    }
    setStatus("loaded");
    if (!notifiedLoadedRef.current) {
      notifiedLoadedRef.current = true;
      onImageLoaded?.();
    }
  };

  const handleLoadError = () => {
    setStatus("error");
    if (!notifiedErrorRef.current) {
      notifiedErrorRef.current = true;
      onImageError?.();
    }
  };

  const handleDownload = async () => {
    const ext = getExtensionFromDataUrl(imageUrl);
    const filename = `vexsa-ai-${Date.now()}.${ext}`;

    try {
      let blob: Blob;
      const dataMatch = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (dataMatch) {
        const mime = dataMatch[1] || "image/png";
        const binary = window.atob(dataMatch[2]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        blob = new Blob([bytes], { type: mime });
      } else {
        const response = await fetch(imageUrl);
        blob = await response.blob();
      }

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2000);
    } catch {
      const link = document.createElement("a");
      link.href = imageUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2000);
    }
  };

  if (status === "error") {
    return null;
  }

  return (
    <>
      {status === "loading" ? (
        <div className="w-card relative inline-flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-[#000000] dark:text-[#FFFFFF] shrink-0" />
          <span>{t.generatingImageSimple}</span>
          <img
            ref={preloadImgRef}
            src={imageUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={handleLoadSuccess}
            onError={handleLoadError}
            className="opacity-0 pointer-events-none absolute w-px h-px overflow-hidden"
          />
        </div>
      ) : (
        <div className="w-card w-full max-w-2xl overflow-hidden rounded-2xl border">
          <div className="w-surface relative flex items-center justify-center">
            <img
              src={imageUrl}
              alt={prompt || t.generatedImageAlt}
              decoding="async"
              referrerPolicy="no-referrer"
              onClick={() => setLightboxOpen(true)}
              onError={handleLoadError}
              className="block w-full h-auto max-h-[65dvh] sm:max-h-[520px] object-contain mx-auto cursor-zoom-in"
            />
          </div>

          <div className="w-card w-divider flex flex-wrap items-center justify-between gap-2.5 border-t px-3.5 py-3">
            <div className="w-muted flex items-center gap-2 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
              <span>{t.aiDesignedBadge}</span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t.zoom}
                className="w-surface inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] hover:bg-[#EBEBEB] dark:hover:bg-[#262626] text-[#000000] dark:text-[#FFFFFF] px-3.5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>{t.zoom}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                aria-label={t.downloadImage}
                className="w-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold min-h-[44px] flex-1 sm:flex-initial cursor-pointer"
              >
                {downloaded ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                    <span>{t.downloaded}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 stroke-[2.5] shrink-0" />
                    <span>{t.downloadImage}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightboxOpen && status === "loaded" && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000]/95 p-4 pt-safe pb-safe sm:p-6"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.viewFullImage}
        >
          <div className="w-full max-w-4xl flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDownload();
              }}
              className="w-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold min-h-[46px] cursor-pointer"
            >
              {downloaded ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{t.downloaded}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 stroke-[2.5]" />
                  <span>{t.downloadImage}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label={t.closePreview}
              className="w-surface flex items-center justify-center min-h-[46px] min-w-[46px] rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative max-w-4xl max-h-[82dvh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageUrl}
              alt={prompt || t.generatedImageAlt}
              decoding="async"
              referrerPolicy="no-referrer"
              className="max-h-[82dvh] max-w-full w-auto h-auto rounded-2xl border border-white/[0.12] object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
});
