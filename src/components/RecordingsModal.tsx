import React, { useEffect, useMemo } from "react";
import { ListMusic, Trash2, X } from "lucide-react";
import { UiStrings } from "../i18n";
import { formatTimerSeconds, SavedRecording } from "../lib/recordingsStore";

interface RecordingsModalProps {
  open: boolean;
  recordings: SavedRecording[];
  isRtl: boolean;
  t: UiStrings;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export const RecordingsModal: React.FC<RecordingsModalProps> = ({
  open,
  recordings,
  isRtl,
  t,
  onClose,
  onDelete,
}) => {
  const audioUrls = useMemo(() => {
    const map = new Map<string, string>();
    if (!open) return map;
    for (const rec of recordings) {
      map.set(rec.id, URL.createObjectURL(rec.blob));
    }
    return map;
  }, [open, recordings]);

  useEffect(() => {
    return () => {
      for (const url of audioUrls.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [audioUrls]);

  if (!open) return null;

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-label={t.recordingsListTitle}
      onClick={onClose}
      className="fixed inset-0 z-[10030] flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 p-4 pt-safe pb-safe touch-manipulation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-card w-full max-w-md rounded-3xl border p-5 space-y-4 shadow-2xl max-h-[82dvh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ListMusic className="w-5 h-5 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
            <h3 className="text-base sm:text-lg font-extrabold text-[#000000] dark:text-[#FFFFFF] truncate">
              {t.recordingsListTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closePreview}
            className="w-btn-secondary flex items-center justify-center min-h-[38px] min-w-[38px] rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pe-1">
          {recordings.length === 0 ? (
            <div className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-6 text-center text-sm w-muted">
              {t.noRecordingsYet}
            </div>
          ) : (
            recordings.map((rec, index) => {
              const url = audioUrls.get(rec.id);
              const dateLabel = new Date(rec.createdAt).toLocaleString();
              return (
                <div
                  key={rec.id}
                  className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#000000] dark:text-[#FFFFFF] truncate">
                        #{recordings.length - index} • {formatTimerSeconds(rec.durationSec)}
                      </p>
                      <p className="text-[11px] w-muted truncate">{dateLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(rec.id)}
                      aria-label={t.deleteRecording}
                      title={t.deleteRecording}
                      className="w-danger-btn flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {url && (
                    <audio
                      controls
                      playsInline
                      preload="metadata"
                      src={url}
                      className="w-full h-10"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
