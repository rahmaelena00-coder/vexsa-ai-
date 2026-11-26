import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  ImagePlus,
  Images,
  Phone,
  Trash2,
  X,
} from "lucide-react";
import { MessageImage } from "../types";
import { UiStrings } from "../i18n";
import { ArticleAdsterraNativeBanner } from "./AdsterraNativeBanner";

const MAX_INLINE_COMPOSER_THUMBS = 6;

interface ChatComposerProps {
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder: string;
  isLoading: boolean;
  isProcessingImage: boolean;
  isMessageQuotaReached?: boolean;
  isMonthlyImageLimitReached?: boolean;
  usedImages?: number;
  attachedImages: MessageImage[];
  maxAttachedImages?: number;
  attachError: string | null;
  t: UiStrings;
  onAttachFiles: (files: File[]) => void;
  onRemoveAttachedImage: (index: number) => void;
  onClearAttachedImages?: () => void;
  onDismissAttachError: () => void;
  onSend: (text: string) => void;
  onGenerateImage?: (prompt: string) => void;
  onEnhancePhoto?: () => void;
  onAskImageSubject?: () => void;
  inCall?: boolean;
  isRecording?: boolean;
  showHomepageBanners?: boolean;
  onToggleCall?: () => void;
  onToggleRecording?: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = React.memo(
  ({
    value,
    onValueChange,
    placeholder,
    isLoading,
    isProcessingImage,
    isMessageQuotaReached = false,
    isMonthlyImageLimitReached = false,
    usedImages = 0,
    attachedImages,
    maxAttachedImages = 50,
    attachError,
    t,
    onAttachFiles,
    onRemoveAttachedImage,
    onClearAttachedImages,
    onDismissAttachError,
    onSend,
    onEnhancePhoto,
    inCall = false,
    isRecording = false,
    showHomepageBanners = true,
    onToggleCall,
    onToggleRecording,
  }) => {
    const [internalInput, setInternalInput] = useState("");
    const [isDraggingOver, setIsDraggingOver] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(false);
    const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
    const [cameraReady, setCameraReady] = useState(false);
    const [galleryModalOpen, setGalleryModalOpen] = useState(false);

    const galleryInputRef = useRef<HTMLInputElement | null>(null);
    const cameraInputRef = useRef<HTMLInputElement | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const isControlled = value !== undefined && onValueChange !== undefined;
    const input = isControlled ? value : internalInput;
    const setInput = (next: string) => {
      if (isControlled) {
        onValueChange(next);
      } else {
        setInternalInput(next);
      }
    };

    const stopCameraStream = () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraReady(false);
    };

    useEffect(() => {
      return () => {
        stopCameraStream();
      };
    }, []);

    useEffect(() => {
      if (!cameraOpen) {
        stopCameraStream();
        return;
      }
      let cancelled = false;
      const startStream = async () => {
        stopCameraStream();
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: cameraFacing } },
            audio: false,
          });
          if (cancelled) {
            for (const track of stream.getTracks()) track.stop();
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play().catch(() => {});
          }
          setCameraReady(true);
        } catch {
          if (!cancelled) {
            setCameraOpen(false);
            cameraInputRef.current?.click();
          }
        }
      };
      void startStream();
      return () => {
        cancelled = true;
      };
    }, [cameraOpen, cameraFacing]);

    useEffect(() => {
      if (attachedImages.length === 0 && galleryModalOpen) {
        setGalleryModalOpen(false);
      }
    }, [attachedImages.length, galleryModalOpen]);

    const hasText = input.trim().length > 0;
    const hasAttached = attachedImages.length > 0;
    const isAttachmentFull =
      usedImages + attachedImages.length >= maxAttachedImages ||
      attachedImages.length >= maxAttachedImages;
    const exceedsMonthlyCap = usedImages + attachedImages.length > maxAttachedImages;

    const visibleThumbs = attachedImages.slice(0, MAX_INLINE_COMPOSER_THUMBS);
    const hiddenThumbCount = Math.max(0, attachedImages.length - MAX_INLINE_COMPOSER_THUMBS);

    const canSend =
      (hasText || hasAttached) &&
      !(hasAttached && (isMonthlyImageLimitReached || exceedsMonthlyCap)) &&
      !isLoading &&
      !isProcessingImage &&
      !isMessageQuotaReached;
    const canAttach =
      !isLoading &&
      !isProcessingImage &&
      !isMessageQuotaReached &&
      !isMonthlyImageLimitReached &&
      !isAttachmentFull;

    const submitMessage = () => {
      const trimmed = input.trim();
      if (
        isMessageQuotaReached ||
        (!trimmed && !hasAttached) ||
        isLoading ||
        isProcessingImage
      ) {
        return;
      }
      if (hasAttached && (isMonthlyImageLimitReached || exceedsMonthlyCap)) {
        return;
      }
      setInput("");
      onSend(trimmed);
    };

    const handleGalleryClick = () => {
      if (isMonthlyImageLimitReached) return;
      galleryInputRef.current?.click();
    };

    const handleCameraClick = () => {
      if (isMonthlyImageLimitReached) return;
      const isMobileDevice =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      if (isMobileDevice || !navigator.mediaDevices?.getUserMedia) {
        cameraInputRef.current?.click();
        return;
      }
      setCameraOpen(true);
    };

    const handleCaptureFrame = () => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) return;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const file = new File([blob], `camera_${Date.now()}.jpg`, {
            type: "image/jpeg",
          });
          setCameraOpen(false);
          onAttachFiles([file]);
        },
        "image/jpeg",
        0.88
      );
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
        e.preventDefault();
        submitMessage();
      }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        if (isMonthlyImageLimitReached) return;
        onAttachFiles(files);
      }
    };

    const handleDrop = (e: React.DragEvent<HTMLFormElement>) => {
      e.preventDefault();
      setIsDraggingOver(false);
      const dropped = Array.from(e.dataTransfer.files ?? []).filter((file) =>
        file.type.startsWith("image/")
      );
      if (dropped.length > 0) {
        if (isMonthlyImageLimitReached) return;
        onAttachFiles(dropped);
      }
    };

    return (
      <>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitMessage();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDraggingOver) setIsDraggingOver(true);
          }}
          onDragLeave={() => {
            if (isDraggingOver) setIsDraggingOver(false);
          }}
          onDrop={handleDrop}
          className="mx-auto w-full max-w-3xl space-y-2"
        >
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              if (selected.length > 0) onAttachFiles(selected);
              e.target.value = "";
            }}
            aria-label={t.fromGallery}
            className="hidden"
          />

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              if (selected.length > 0) onAttachFiles(selected);
              e.target.value = "";
            }}
            aria-label={t.takePhotoCamera}
            className="hidden"
          />

          {attachError && (
            <div className="w-danger-btn flex items-center justify-between gap-2 rounded-2xl px-4 py-2 text-xs font-semibold">
              <span>{attachError}</span>
              <button
                type="button"
                onClick={onDismissAttachError}
                aria-label={t.dismissError}
                className="flex items-center justify-center min-h-[36px] min-w-[36px] text-current cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div
            className={`w-card rounded-3xl border px-3.5 py-3 transition-colors shadow-lg ${
              isDraggingOver
                ? "w-card-alt border-[#000000] dark:border-[#FFFFFF]"
                : "focus-within:border-[#000000] dark:focus-within:border-[#FFFFFF]"
            }`}
          >
            {(hasAttached || isProcessingImage) && (
              <div className="w-divider px-1 pb-2 space-y-1.5 border-b mb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                    {isProcessingImage
                      ? t.preparingImage
                      : attachedImages.length > 1
                        ? t.imagesCountLabel(attachedImages.length)
                        : t.imageReadyTitle}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {hasAttached && !isMonthlyImageLimitReached && onEnhancePhoto && (
                      <button
                        type="button"
                        onClick={onEnhancePhoto}
                        disabled={isLoading || isProcessingImage}
                        className="w-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <span>{t.enhancePhotoBtn}</span>
                      </button>
                    )}
                    {hiddenThumbCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setGalleryModalOpen(true)}
                        className="text-xs font-bold text-[#000000] dark:text-[#FFFFFF] hover:underline cursor-pointer"
                      >
                        {t.viewAllImages}
                      </button>
                    )}
                    {attachedImages.length > 1 && onClearAttachedImages && (
                      <button
                        type="button"
                        onClick={onClearAttachedImages}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] dark:text-[#A3A3A3] hover:text-[#000000] dark:hover:text-[#FFFFFF] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{t.clearAll}</span>
                      </button>
                    )}
                  </div>
                </div>

                {hasAttached && (
                  <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                    {visibleThumbs.map((img, idx) => (
                      <div
                        key={`${idx}_${img.dataUrl.slice(0, 20)}`}
                        className="w-surface relative shrink-0 rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] overflow-hidden"
                      >
                        <img
                          src={img.dataUrl}
                          alt={`${t.imageReadyTitle} ${idx + 1}`}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 object-cover block"
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveAttachedImage(idx)}
                          aria-label={t.removeImage}
                          className="absolute top-0.5 end-0.5 flex items-center justify-center h-4 w-4 rounded-full bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000] cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                    {hiddenThumbCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setGalleryModalOpen(true)}
                        aria-label={t.viewAllImages}
                        className="w-btn-primary h-11 min-w-[44px] px-2 shrink-0 rounded-xl text-xs font-bold tabular-nums flex items-center justify-center cursor-pointer"
                      >
                        +{hiddenThumbCount}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={placeholder}
              disabled={isMessageQuotaReached}
              rows={2}
              dir="auto"
              aria-label={t.messageAria}
              className="w-input w-full resize-none rounded-2xl border-0 px-2 py-1.5 text-[16px] sm:text-base disabled:opacity-50 focus:outline-none min-h-[60px] sm:min-h-[68px] max-h-40 overflow-y-auto leading-relaxed"
            />

            <div className="mt-2 flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleGalleryClick}
                  disabled={!canAttach}
                  aria-label={t.fromGallery}
                  title={t.fromGallery}
                  className="w-surface inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] hover:bg-[#EBEBEB] dark:hover:bg-[#262626] disabled:opacity-40 disabled:pointer-events-none text-[#000000] dark:text-[#FFFFFF] text-xs font-semibold min-h-[42px] px-3 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Images className="w-4 h-4 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
                  <span className="hidden sm:inline">{t.fromGallery}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCameraClick}
                  disabled={!canAttach}
                  aria-label={t.takePhotoCamera}
                  title={t.takePhotoCamera}
                  className="w-surface inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] hover:bg-[#EBEBEB] dark:hover:bg-[#262626] disabled:opacity-40 disabled:pointer-events-none text-[#000000] dark:text-[#FFFFFF] text-xs font-semibold min-h-[42px] px-3 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Camera className="w-4 h-4 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
                  <span className="hidden sm:inline">{t.takePhotoCamera}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {onToggleRecording && (
                  <button
                    id="record-btn"
                    type="button"
                    onClick={onToggleRecording}
                    aria-label={isRecording ? t.stopRecording : t.startRecording}
                    title={isRecording ? t.stopRecording : t.startRecording}
                    className={`w-[42px] h-[42px] sm:w-[44px] sm:h-[44px] rounded-full border-0 cursor-pointer shrink-0 flex items-center justify-center transition-all active:scale-95 shadow-sm touch-manipulation ${
                      isRecording
                        ? "bg-[#DC2626] ring-4 ring-[#EF4444]/40 animate-pulse"
                        : "bg-[#EF4444] hover:brightness-110"
                    }`}
                  >
                    <span
                      className={`block transition-all ${
                        isRecording
                          ? "w-3.5 h-3.5 rounded-sm bg-[#FFFFFF]"
                          : "w-3.5 h-3.5 rounded-full bg-[#FFFFFF]"
                      }`}
                    />
                  </button>
                )}

                {onToggleCall && (
                  <button
                    id="call-btn"
                    type="button"
                    onClick={onToggleCall}
                    disabled={isMessageQuotaReached}
                    aria-label={inCall ? t.endCall : t.startCall}
                    title={inCall ? t.endCall : t.startCall}
                    className={`w-[42px] h-[42px] sm:w-[44px] sm:h-[44px] rounded-full border-0 text-[#FFFFFF] cursor-pointer shrink-0 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none shadow-sm touch-manipulation ${
                      inCall
                        ? "bg-[#EF4444] animate-pulse"
                        : "bg-[#4CAF50] hover:brightness-105"
                    }`}
                  >
                    <Phone className="w-5 h-5 shrink-0" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label={t.send}
                  className="w-btn-primary inline-flex items-center justify-center gap-1.5 rounded-full active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none font-bold text-sm sm:text-base min-h-[44px] px-4 sm:px-5 cursor-pointer whitespace-nowrap transition-all shrink-0 shadow-sm"
                >
                  <span>{t.send}</span>
                  <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        </form>

        {showHomepageBanners && (
          <>
            <ArticleAdsterraNativeBanner
              postSlug="homepage"
              className="mx-auto mt-3 mb-1 w-full max-w-3xl overflow-x-hidden relative z-0 clear-both"
            />
            <div
              dir="ltr"
              className="relative z-0 mx-auto mt-2 w-full max-w-3xl flex flex-col gap-2.5"
            >
            <a
              href="https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] px-4 py-2.5 flex flex-col items-center justify-center gap-2 text-center shadow-sm transition-colors no-underline"
            >
              <span dir="auto" className="text-xs sm:text-sm font-bold tracking-tight leading-snug">
                {t.aliOffersBannerText}
              </span>
              <span className="inline-flex items-center justify-center rounded-lg bg-[#FFFFFF] text-[#5B21B6] font-bold text-xs px-4 py-1.5 shadow-xs">
                {t.checkOffersNow}
              </span>
            </a>

            <div className="w-full grid grid-cols-2 gap-2.5">
              <a
                href="https://temu.to/k/efbdtum2x"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] px-2.5 sm:px-3 py-2.5 flex items-center justify-center text-center text-xs sm:text-sm font-bold tracking-tight leading-snug shadow-sm transition-colors no-underline"
              >
                <span dir="auto" className="break-words">{t.temuOffersBtn}</span>
              </a>
              <a
                href="https://s.noon.com/6hqcwsuWAmk"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] px-2.5 sm:px-3 py-2.5 flex items-center justify-center text-center text-xs sm:text-sm font-bold tracking-tight leading-snug shadow-sm transition-colors no-underline"
              >
                <span dir="auto" className="break-words">{t.noonOffersBtn}</span>
              </a>
            </div>
            </div>
          </>
        )}

        {galleryModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.viewAllImages}
            onClick={() => setGalleryModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-card w-full max-w-md rounded-3xl border p-4 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                  {t.imagesCountLabel(attachedImages.length)}
                </span>
                <button
                  type="button"
                  onClick={() => setGalleryModalOpen(false)}
                  aria-label={t.closePreview}
                  className="w-surface flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto grid grid-cols-4 sm:grid-cols-5 gap-2 p-1">
                {attachedImages.map((img, idx) => (
                  <div
                    key={`modal_${idx}_${img.dataUrl.slice(0, 16)}`}
                    className="w-surface relative aspect-square rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] overflow-hidden"
                  >
                    <img
                      src={img.dataUrl}
                      alt={`${t.imageReadyTitle} ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveAttachedImage(idx)}
                      aria-label={t.removeImage}
                      className="absolute top-1 end-1 flex items-center justify-center h-5 w-5 rounded-full bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {cameraOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.cameraModalTitle}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 p-4"
          >
            <div className="w-card w-full max-w-md rounded-3xl border p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF]" />
                  <span>{t.cameraModalTitle}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCameraOpen(false)}
                  aria-label={t.closeCamera}
                  className="w-surface flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[#000000] aspect-[4/3] flex items-center justify-center">
                <video
                  ref={videoRef}
                  data-vexsa-camera="true"
                  autoPlay
                  playsInline
                  muted
                  disablePictureInPicture
                  controlsList="nodownload noplaybackrate"
                  className="w-full h-full object-cover"
                />
                {!cameraReady && (
                  <span className="absolute text-xs text-[#FFFFFF]">
                    {t.startingCamera}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCameraFacing((prev) =>
                      prev === "environment" ? "user" : "environment"
                    )
                  }
                  className="w-surface rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] text-[#000000] dark:text-[#FFFFFF] text-xs font-semibold min-h-[44px] px-3 cursor-pointer"
                >
                  {t.flipCamera}
                </button>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  disabled={!cameraReady}
                  className="w-btn-primary rounded-full disabled:opacity-40 text-xs sm:text-sm font-bold min-h-[44px] px-3 cursor-pointer"
                >
                  {t.capturePhoto}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }
);
