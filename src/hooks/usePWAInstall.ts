import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function isApkRoute(): boolean {
  if (typeof window === "undefined") return false;
  return (window.location.pathname.replace(/\/+$/, "") || "/") === "/apk";
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(evt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== "undefined") {
  window.addEventListener(
    "beforeinstallprompt",
    (e: Event) => {
      e.preventDefault();
      if (isApkRoute()) {
        cachedDeferredPrompt = null;
        promptListeners.forEach((listener) => listener(null));
        return;
      }
      cachedDeferredPrompt = e as BeforeInstallPromptEvent;
      promptListeners.forEach((listener) => listener(cachedDeferredPrompt));
    },
    true
  );

  window.addEventListener("appinstalled", () => {
    cachedDeferredPrompt = null;
    promptListeners.forEach((listener) => listener(null));
  });
}

export function usePWAInstall() {
  const onApkPage = isApkRoute();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(() =>
      onApkPage ? null : cachedDeferredPrompt
    );
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsInstalled(checkStandalone());

    if (cachedDeferredPrompt) {
      setDeferredPrompt(cachedDeferredPrompt);
    }

    const onPromptChange = (evt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(evt);
    };
    promptListeners.add(onPromptChange);

    const handleAppInstalled = () => {
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayChange = () => setIsInstalled(checkStandalone());

    window.addEventListener("appinstalled", handleAppInstalled);
    mediaQuery.addEventListener?.("change", handleDisplayChange);

    return () => {
      promptListeners.delete(onPromptChange);
      window.removeEventListener("appinstalled", handleAppInstalled);
      mediaQuery.removeEventListener?.("change", handleDisplayChange);
    };
  }, []);

  const install = async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    const promptEvent = deferredPrompt ?? cachedDeferredPrompt;
    if (!promptEvent) return "unavailable";
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      if (outcome === "accepted") {
        setIsInstalled(true);
        return "accepted";
      }
      return "dismissed";
    } catch {
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      return "unavailable";
    }
  };

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isIOS =
    typeof navigator !== "undefined" &&
    (/iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  const isAndroid = /Android/i.test(ua);
  const isSamsungBrowser = /SamsungBrowser/i.test(ua);
  const isXiaomiBrowser = /MiuiBrowser|XiaoMi|Mint Browser/i.test(ua);
  const isInAppBrowser =
    /FBAN|FBAV|Instagram|Line\/|Telegram|WhatsApp|TikTok|Snapchat|BytedanceWebview|;\s*wv\)/i.test(
      ua
    );

  return {
    isInstallable: !onApkPage && Boolean(deferredPrompt ?? cachedDeferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isSamsungBrowser,
    isXiaomiBrowser,
    isInAppBrowser,
    install,
  };
}
