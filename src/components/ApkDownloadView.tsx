import React, { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { VEXSA_COVER_IMAGE_URL } from "./SplashCoverView";

export const VEXSA_APK_VERSION = "1.0.10";
export const VEXSA_APK_DOWNLOAD_URL =
  `https://github.com/rahmaelena00-coder/vexsa-ai-/releases/download/v${VEXSA_APK_VERSION}/vexsa-ai-v${VEXSA_APK_VERSION}.apk`;
const VEXSA_APK_LATEST_FALLBACK_URL =
  `https://github.com/rahmaelena00-coder/vexsa-ai-/releases/latest/download/vexsa-ai.apk?v=${VEXSA_APK_VERSION}`;

export const ApkDownloadView: React.FC = () => {
  const [downloadUrl, setDownloadUrl] = useState<string>(VEXSA_APK_DOWNLOAD_URL);
  const [versionLabel, setVersionLabel] = useState<string>(`v${VEXSA_APK_VERSION}`);

  useEffect(() => {
    document
      .querySelectorAll('link[rel="manifest"]')
      .forEach((el) => el.parentNode?.removeChild(el));

    const blockInstallPrompt = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("beforeinstallprompt", blockInstallPrompt, true);

    let cancelled = false;
    const resolveAndDownload = async () => {
      let targetUrl = VEXSA_APK_DOWNLOAD_URL;
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 2000);
        const res = await fetch("/api/apk/latest", {
          cache: "no-store",
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (res.ok) {
          const data = (await res.json()) as { url?: string; version?: string };
          if (!cancelled && typeof data?.url === "string" && data.url.startsWith("https://")) {
            targetUrl = data.url;
            setDownloadUrl(targetUrl);
          }
          if (!cancelled && typeof data?.version === "string" && data.version.trim()) {
            setVersionLabel(data.version.trim());
          }
        }
      } catch {
        targetUrl = VEXSA_APK_LATEST_FALLBACK_URL;
        if (!cancelled) {
          setDownloadUrl(targetUrl);
        }
      }

      if (!cancelled) {
        window.location.href = targetUrl;
      }
    };

    void resolveAndDownload();

    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", blockInstallPrompt, true);
    };
  }, []);

  return (
    <main
      dir="rtl"
      className="min-h-[100dvh] w-full bg-[#000000] text-[#FFFFFF] flex flex-col items-center justify-center px-5 py-10 pt-safe pb-safe overflow-x-hidden"
    >
      <div className="w-full max-w-sm flex flex-col items-center text-center gap-7">
        {/* Centered Vexsa AI Logo */}
        <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.3)_0%,transparent_70%)] pointer-events-none"
          />
          <img
            src={VEXSA_COVER_IMAGE_URL}
            alt="Vexsa AI"
            decoding="async"
            fetchPriority="high"
            className="relative w-full h-full rounded-[2rem] object-cover select-none ring-1 ring-purple-500/25 shadow-[0_0_48px_rgba(168,85,247,0.32)]"
          />
        </div>

        {/* Arabic Downloading Status */}
        <div className="inline-flex items-center justify-center gap-2.5">
          <Loader2
            aria-hidden="true"
            className="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-[#c084fc] shrink-0"
          />
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
            جارٍ تحميل التطبيق ({versionLabel})...
          </h1>
        </div>

        {/* Direct APK Fallback Button */}
        <a
          href={downloadUrl}
          download={`vexsa-ai-${versionLabel}.apk`}
          className="w-full min-h-[58px] rounded-2xl bg-[#FFFFFF] hover:bg-[#E5E5E5] active:scale-[0.99] text-[#000000] font-bold text-base sm:text-lg px-5 py-4 flex items-center justify-center gap-2.5 transition-all shadow-[0_0_32px_rgba(168,85,247,0.22)]"
        >
          <Download className="w-5 h-5 shrink-0" />
          <span>اضغط هنا لو لم يبدأ التحميل ({versionLabel})</span>
        </a>
      </div>
    </main>
  );
};
