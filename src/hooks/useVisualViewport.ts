import { useEffect, useRef, useState } from "react";

export interface VisualViewportMetrics {
  height: number | null;
  offsetTop: number;
  isKeyboardOpen: boolean;
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset", "file", "hidden", "range", "color"].includes(type);
  }
  return false;
}

/**
 * Tracks live visualViewport metrics so fixed chat layouts stay pinned right above
 * the mobile on-screen keyboard (iOS Safari, Android Chrome, WebViews) and locks
 * outer document scrolling while the chat view is active.
 */
export function useVisualViewport(locked: boolean): VisualViewportMetrics {
  const baselineHeightRef = useRef<number>(
    typeof window !== "undefined" ? window.visualViewport?.height ?? window.innerHeight : 0
  );

  const [metrics, setMetrics] = useState<VisualViewportMetrics>(() => {
    if (typeof window === "undefined") {
      return { height: null, offsetTop: 0, isKeyboardOpen: false };
    }
    const vv = window.visualViewport;
    return {
      height: vv ? Math.round(vv.height) : window.innerHeight,
      offsetTop: vv ? Math.max(0, Math.round(vv.offsetTop)) : 0,
      isKeyboardOpen: false,
    };
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (locked) {
      root.classList.add("vexsa-chat-locked");
      window.scrollTo(0, 0);
    } else {
      root.classList.remove("vexsa-chat-locked");
    }
    return () => {
      root.classList.remove("vexsa-chat-locked");
    };
  }, [locked]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;

    const update = () => {
      const currentHeight = Math.round(vv ? vv.height : window.innerHeight);
      const currentOffsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      const focusedEditable = isEditableElement(document.activeElement);

      // Update full-screen baseline when keyboard is not actively shrinking viewport
      if (!focusedEditable || currentHeight >= baselineHeightRef.current - 40) {
        if (currentHeight > baselineHeightRef.current || !focusedEditable) {
          baselineHeightRef.current = Math.max(currentHeight, window.innerHeight);
        }
      }

      const referenceHeight = Math.max(baselineHeightRef.current, window.innerHeight);
      const heightShrink = referenceHeight - currentHeight;
      const isMobileViewport = window.innerWidth <= 1024;
      const isKeyboardOpen =
        isMobileViewport &&
        (heightShrink > 110 || (focusedEditable && window.innerHeight - currentHeight > 70));

      if (locked && (!vv || vv.scale <= 1.02)) {
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
      }

      setMetrics((prev) => {
        if (
          prev.height === currentHeight &&
          prev.offsetTop === currentOffsetTop &&
          prev.isKeyboardOpen === isKeyboardOpen
        ) {
          return prev;
        }
        return {
          height: currentHeight,
          offsetTop: currentOffsetTop,
          isKeyboardOpen,
        };
      });
    };

    let focusTimers: number[] = [];
    const scheduleSyncBurst = () => {
      update();
      focusTimers.forEach((id) => window.clearTimeout(id));
      focusTimers = [
        window.setTimeout(update, 60),
        window.setTimeout(update, 180),
        window.setTimeout(update, 350),
      ];
    };

    update();

    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", scheduleSyncBurst);
    document.addEventListener("focusin", scheduleSyncBurst);
    document.addEventListener("focusout", scheduleSyncBurst);

    return () => {
      focusTimers.forEach((id) => window.clearTimeout(id));
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", scheduleSyncBurst);
      document.removeEventListener("focusin", scheduleSyncBurst);
      document.removeEventListener("focusout", scheduleSyncBurst);
    };
  }, [locked]);

  return metrics;
}
