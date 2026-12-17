import { useEffect, useState } from "react";

export interface VisualViewportState {
  top: number;
  bottom: number;
  availableHeight: number | null;
  isKeyboardOpen: boolean;
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return ![
      "checkbox",
      "radio",
      "button",
      "submit",
      "reset",
      "file",
      "hidden",
      "range",
      "color",
    ].includes(type);
  }
  return false;
}

/**
 * Keeps the fixed chat shell pinned from top:0 to bottom:0 of the visible viewport.
 * On iOS Safari (where layout height does not shrink when the software keyboard opens),
 * shifts `bottom` above the keyboard while keeping desktop, Android Chrome, and
 * preview iframes anchored directly at top:0 / bottom:0 with zero clipping.
 */
export function useVisualViewport(active: boolean): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>({
    top: 0,
    bottom: 0,
    availableHeight: null,
    isKeyboardOpen: false,
  });

  useEffect(() => {
    if (typeof window === "undefined" || !active) {
      setState({
        top: 0,
        bottom: 0,
        availableHeight: null,
        isKeyboardOpen: false,
      });
      return;
    }

    const vv = window.visualViewport;
    let focusTimers: number[] = [];

    const update = () => {
      const focusedEditable = isEditableElement(document.activeElement);
      const isMobile = window.innerWidth <= 1024;
      const winH = window.innerHeight;

      if (!vv) {
        const isKb = isMobile && focusedEditable && winH < 560;
        setState((prev) =>
          prev.top === 0 &&
          prev.bottom === 0 &&
          prev.availableHeight === winH &&
          prev.isKeyboardOpen === isKb
            ? prev
            : {
                top: 0,
                bottom: 0,
                availableHeight: winH,
                isKeyboardOpen: isKb,
              }
        );
        return;
      }

      const vvHeight = Math.round(vv.height);
      const vvOffsetTop = Math.max(0, Math.round(vv.offsetTop));
      const rawBottom = Math.round(winH - (vv.height + vv.offsetTop));
      const unzoomed = vv.scale <= 1.02;

      const iosKeyboardShrunk =
        isMobile &&
        unzoomed &&
        focusedEditable &&
        rawBottom > 80 &&
        rawBottom < winH * 0.65;

      const nextTop = iosKeyboardShrunk ? vvOffsetTop : 0;
      const nextBottom = iosKeyboardShrunk ? rawBottom : 0;
      const nextAvailableHeight = iosKeyboardShrunk ? vvHeight : winH;
      const androidKeyboardShrunk =
        isMobile && focusedEditable && vvHeight < Math.min(540, window.screen.height * 0.72);
      const nextKeyboardOpen = iosKeyboardShrunk || androidKeyboardShrunk;

      if (iosKeyboardShrunk && (window.scrollY !== 0 || window.scrollX !== 0)) {
        window.scrollTo(0, 0);
      }

      setState((prev) => {
        if (
          prev.top === nextTop &&
          prev.bottom === nextBottom &&
          prev.availableHeight === nextAvailableHeight &&
          prev.isKeyboardOpen === nextKeyboardOpen
        ) {
          return prev;
        }
        return {
          top: nextTop,
          bottom: nextBottom,
          availableHeight: nextAvailableHeight,
          isKeyboardOpen: nextKeyboardOpen,
        };
      });
    };

    const scheduleSyncBurst = () => {
      update();
      focusTimers.forEach((id) => window.clearTimeout(id));
      focusTimers = [
        window.setTimeout(update, 60),
        window.setTimeout(update, 180),
        window.setTimeout(update, 360),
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
  }, [active]);

  return state;
}
