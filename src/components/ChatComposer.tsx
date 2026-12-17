import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  Images,
  Mic,
  Phone,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { MessageImage } from "../types";
import { UiStrings } from "../i18n";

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

    useEffect(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
    }, [input]);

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
          className="w-full max-w-none space-y-1.5"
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
            <div className="w-danger-btn flex items-center justify-between gap-2 rounded-2xl px-3 py-1.5 text-xs font-semibold">
              <span>{attachError}</span>
              <button
                type="button"
                onClick={onDismissAttachError}
                aria-label={t.dismissError}
                className="flex items-center justify-center min-h-[32px] min-w-[32px] text-current cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {(hasAttached || isProcessingImage) && (
            <div className="w-card w-full rounded-2xl border px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--w-text)] tabular-nums">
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
                      className="w-btn-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <span>{t.enhancePhotoBtn}</span>
                    </button>
                  )}
                  {hiddenThumbCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setGalleryModalOpen(true)}
                      className="text-xs font-bold text-[var(--w-text)] hover:underline cursor-pointer"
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

          {/* Compact WhatsApp-style single-row composer */}
          <div className="flex items-end gap-1 min-[375px]:gap-1.5 w-full">
            <div
              className={`w-card flex-1 min-w-0 flex items-end gap-0.5 min-[375px]:gap-1 rounded-[24px] border px-1 min-[375px]:px-1.5 py-1 transition-colors shadow-sm ${
                isDraggingOver
                  ? "w-card-alt border-[#000000] dark:border-[#FFFFFF]"
                  : "focus-within:border-[#000000] dark:focus-within:border-[#FFFFFF]"
              }`}
            >
              <button
                type="button"
                onClick={handleGalleryClick}
                disabled={!canAttach}
                aria-label={t.fromGallery}
                title={t.fromGallery}
                className="inline-flex items-center justify-center w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 rounded-full hover:bg-[#EBEBEB] dark:hover:bg-[#262626] disabled:opacity-40 disabled:pointer-events-none text-[var(--w-text)] cursor-pointer shrink-0 transition-colors touch-manipulation"
              >
                <Images className="w-[17px] h-[17px] min-[375px]:w-[18px] min-[375px]:h-[18px] shrink-0" />
              </button>

              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={placeholder}
                disabled={isMessageQuotaReached}
                rows={1}
                dir="auto"
                aria-label={t.messageAria}
                className="w-input flex-1 min-w-0 resize-none border-0 bg-transparent px-1 min-[375px]:px-1.5 py-1.5 text-[15px] disabled:opacity-50 focus:outline-none min-h-[36px] max-h-24 overflow-y-auto leading-snug"
              />

              <button
                type="button"
                onClick={handleCameraClick}
                disabled={!canAttach}
                aria-label={t.takePhotoCamera}
                title={t.takePhotoCamera}
                className="inline-flex items-center justify-center w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 rounded-full hover:bg-[#EBEBEB] dark:hover:bg-[#262626] disabled:opacity-40 disabled:pointer-events-none text-[var(--w-text)] cursor-pointer shrink-0 transition-colors touch-manipulation"
              >
                <Camera className="w-[17px] h-[17px] min-[375px]:w-[18px] min-[375px]:h-[18px] shrink-0" />
              </button>
            </div>

            {onToggleRecording && (
              <button
                id="record-btn"
                type="button"
                onClick={onToggleRecording}
                aria-label={isRecording ? t.stopRecording : t.startRecording}
                title={isRecording ? t.stopRecording : t.startRecording}
                className={`w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-sm touch-manipulation ${
                  isRecording
                    ? "bg-[#DC2626] text-[#FFFFFF] border-0 ring-4 ring-[#EF4444]/35 animate-pulse"
                    : "w-btn-secondary text-[var(--w-text)]"
                }`}
              >
                {isRecording ? (
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                ) : (
                  <Mic className="w-[17px] h-[17px] min-[375px]:w-[18px] min-[375px]:h-[18px] shrink-0" />
                )}
              </button>
            )}

            {onToggleCall && (
              <button
                id="call-btn"
                type="button"
                onClick={onToggleCall}
                aria-label={inCall ? t.endCall : t.startCall}
                title={inCall ? t.endCall : t.startCall}
                className={`w-10 h-10 min-[375px]:w-11 min-[375px]:h-11 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-all active:scale-95 touch-manipulation ${
                  inCall
                    ? "bg-[#EF4444] text-[#FFFFFF] ring-4 ring-[#F472B6]/45 shadow-[0_0_20px_rgba(239,68,68,0.65)]"
                    : "bg-gradient-to-br from-[#10B981] via-[#22C55E] to-[#EC4899] text-[#FFFFFF] ring-2 ring-[#F472B6]/50 shadow-[0_0_16px_rgba(16,185,129,0.5),0_0_22px_rgba(236,72,153,0.45)] hover:scale-105 hover:brightness-110"
                }`}
              >
                <Phone className="w-4 h-4 min-[375px]:w-5 min-[375px]:h-5 shrink-0 drop-shadow-sm" />
              </button>
            )}

            <button
              type="submit"
              disabled={!canSend}
              aria-label={t.send}
              title={t.send}
              className="w-btn-primary inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-full active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-all shrink-0 shadow-sm touch-manipulation"
            >
              <ArrowUp className="w-4 h-4 min-[375px]:w-5 min-[375px]:h-5 stroke-[2.5]" />
            </button>
          </div>
        </form>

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
                <span className="text-sm font-bold text-[var(--w-text)] tabular-nums">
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
                <h3 className="text-sm font-bold text-[var(--w-text)] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[var(--w-text)]" />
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
                  className="w-surface rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] text-[var(--w-text)] text-xs font-semibold min-h-[44px] px-3 cursor-pointer"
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
