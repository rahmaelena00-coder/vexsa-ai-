import React, { useEffect, useRef, useState } from "react";

// Only allow explicit Banner zone key via VITE_ADSTERRA_BANNER_KEY (never Social Bar, Popunder, or Direct Link).
const ADSTERRA_BANNER_KEY = (import.meta.env.VITE_ADSTERRA_BANNER_KEY || "").trim();
const ADSTERRA_BANNER_DOMAIN = (
  import.meta.env.VITE_ADSTERRA_BANNER_DOMAIN || "www.highperformanceformat.com"
).trim();

// Automatically block any Social Bar, Popunder, Direct Link, Adult, Dating, Gambling, or APK overlay
const BLOCKED_AD_PATTERN =
  /(ukrain|ukrainian|russian\s*girls?|hot\s*girls?|meet\s*(?:girls?|women|singles)|dating|hookup|flirt|lonely|singles?|bride|marry\s*me|mature\s*women|milf|camgirl|onlyfans|porn|xxx|nsfw|erotic|escort|nude|adult|18\+|casino|betting|1xbet|melbet|bet365|mostbet|slots|jackpot|roulette|poker|gambl|sportsbook|spin\s*to\s*win|virus\s*detected|phone\s*is\s*infected|download\s*apk|\.apk\b|cleaner\s*pro|زواج|بنات|فتيات|أوكرانيا|اوكرانيا|روسيات|تعارف|مواعدة|دردشة\s*بنات|للكبار|كازينو|مراهنات|قمار|رهان)/i;

const ARTICLE_NATIVE_BANNER_SRC = "https://bicea.org/21/f3faec6e8986a37a596907651da3df16";
const ARTICLE_BANNER_300X250_SRC = "https://bicea.org/22/6c950a61c618cb0f3dcd4afa0f1957b9";
const ARTICLE_NATIVE_BANNER_CONTAINER_ID = "container-f3faec6e8986a37a596907651da3df16";

const BLOCKED_SCRIPT_HOSTS = /(social[-_]?bar|popunder)/i;

function isInsideApprovedArticleAd(el: Element | null): boolean {
  if (!el) return false;
  return Boolean(
    el.closest('[data-vexsa-article-ad="true"]') ||
      el.closest(`#${ARTICLE_NATIVE_BANNER_CONTAINER_ID}`)
  );
}

let globalBodyGuardInstalled = false;

function installAntiSocialBarGuard(): void {
  if (globalBodyGuardInstalled || typeof document === "undefined") return;
  globalBodyGuardInstalled = true;

  const cleanRogueElements = () => {
    if (document.pictureInPictureElement && document.exitPictureInPicture) {
      void document.exitPictureInPicture().catch(() => {});
    }

    // Strip any Social Bar / Popunder scripts if injected dynamically or cached (never touch approved article ads)
    document.querySelectorAll("script").forEach((s) => {
      if (isInsideApprovedArticleAd(s)) return;
      const src = s.getAttribute("src") || "";
      if (
        src === ARTICLE_NATIVE_BANNER_SRC ||
        src.startsWith(`${ARTICLE_NATIVE_BANNER_SRC}?`) ||
        src === ARTICLE_BANNER_300X250_SRC ||
        src.startsWith(`${ARTICLE_BANNER_300X250_SRC}?`) ||
        /bicea\.org/i.test(src)
      ) {
        return;
      }
      if (BLOCKED_SCRIPT_HOSTS.test(src) || /1d14dcf1eeb8d4f9a8e8a3c6d4cae6cf/i.test(src)) {
        s.remove();
      }
    });

    // Remove any injected video/PiP floating players anywhere outside our camera modal or approved article ads
    document
      .querySelectorAll<HTMLElement>(
        'video:not([data-vexsa-camera="true"]), [class*="pip" i], [id*="pip" i], [class*="floating-video" i], [id*="floating-video" i]'
      )
      .forEach((el) => {
        if (
          el.closest('[role="dialog"]') ||
          el.closest('[role="alertdialog"]') ||
          isInsideApprovedArticleAd(el)
        ) {
          return;
        }
        try {
          if (el instanceof HTMLVideoElement) {
            el.pause();
            el.srcObject = null;
          }
        } catch {
          // ignore
        }
        el.remove();
      });

    const bodyChildren = Array.from(document.body.children);
    for (const child of bodyChildren) {
      if (!(child instanceof HTMLElement)) continue;
      if (
        child.id === "root" ||
        child.id === ARTICLE_NATIVE_BANNER_CONTAINER_ID ||
        child.hasAttribute("data-vexsa-article-ad") ||
        child.tagName === "A" ||
        child.tagName === "STYLE" ||
        child.tagName === "LINK" ||
        child.tagName === "SCRIPT" ||
        child.hasAttribute("data-wameed-sidebar") ||
        child.getAttribute("role") === "dialog" ||
        child.getAttribute("role") === "alertdialog"
      ) {
        continue;
      }
      if (
        child.querySelector(
          `[role="dialog"], [role="alertdialog"], [data-wameed-sidebar], [data-vexsa-article-ad="true"], #${ARTICLE_NATIVE_BANNER_CONTAINER_ID}`
        )
      ) {
        continue;
      }

      const style = window.getComputedStyle(child);
      const isOverlayOrFixed =
        style.position === "fixed" ||
        style.position === "sticky" ||
        Number.parseInt(style.zIndex || "0", 10) >= 1000;
      const textAndAttrs = `${child.innerText || ""} ${child.innerHTML || ""}`.slice(0, 4000);

      if (
        isOverlayOrFixed ||
        child.tagName === "VIDEO" ||
        child.querySelector("video") !== null ||
        BLOCKED_AD_PATTERN.test(textAndAttrs) ||
        BLOCKED_SCRIPT_HOSTS.test(textAndAttrs) ||
        child.id.includes("social") ||
        child.className.toString().toLowerCase().includes("social") ||
        child.className.toString().toLowerCase().includes("pop") ||
        child.className.toString().toLowerCase().includes("pip") ||
        child.className.toString().toLowerCase().includes("video")
      ) {
        child.remove();
      }
    }
  };

  cleanRogueElements();
  const onEnterPip = () => {
    if (document.pictureInPictureElement && document.exitPictureInPicture) {
      void document.exitPictureInPicture().catch(() => {});
    }
  };
  document.addEventListener("enterpictureinpicture", onEnterPip, true);
  const bodyObserver = new MutationObserver(() => {
    cleanRogueElements();
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });
}

function inspectAndSanitizeBanner(container: HTMLElement): boolean {
  if (container.querySelector("video")) {
    return false;
  }

  const rawContent = [
    container.innerText || "",
    container.textContent || "",
    ...Array.from(container.querySelectorAll("a, img, iframe, div, span, p")).map((el) =>
      [
        el.getAttribute("href") || "",
        el.getAttribute("src") || "",
        el.getAttribute("alt") || "",
        el.getAttribute("title") || "",
        el.getAttribute("aria-label") || "",
      ].join(" ")
    ),
  ].join(" ");

  if (BLOCKED_AD_PATTERN.test(rawContent) || BLOCKED_SCRIPT_HOSTS.test(rawContent)) {
    return false;
  }

  const links = container.querySelectorAll("a");
  links.forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (BLOCKED_AD_PATTERN.test(href) || /^javascript:/i.test(href)) {
      a.remove();
      return;
    }
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer nofollow");
  });

  const iframes = container.querySelectorAll("iframe");
  iframes.forEach((iframe) => {
    const src = iframe.getAttribute("src") || "";
    if (BLOCKED_AD_PATTERN.test(src) || BLOCKED_SCRIPT_HOSTS.test(src)) {
      iframe.remove();
      return;
    }
    iframe.setAttribute(
      "sandbox",
      "allow-scripts allow-popups allow-popups-to-escape-sandbox"
    );
    iframe.setAttribute("allow", "fullscreen 'none'; picture-in-picture 'none'");
    iframe.style.maxHeight = "90px";
    iframe.style.maxWidth = "100%";
    iframe.style.position = "static";
  });

  const children = container.querySelectorAll<HTMLElement>("*");
  for (const el of children) {
    const computed = window.getComputedStyle(el);
    if (computed.position === "fixed" || computed.position === "sticky") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    if (rect.height > 120) {
      return false;
    }
  }

  return true;
}

export const AdsterraNativeBanner: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hiddenForSafety, setHiddenForSafety] = useState(false);

  useEffect(() => {
    installAntiSocialBarGuard();
  }, []);

  useEffect(() => {
    if (!ADSTERRA_BANNER_KEY || hiddenForSafety) return;
    const wrapper = wrapperRef.current;
    const container = containerRef.current;
    if (!wrapper || !container || typeof document === "undefined") return;

    const runSafetyCheck = () => {
      if (!inspectAndSanitizeBanner(container)) {
        container.innerHTML = "";
        setHiddenForSafety(true);
      }
    };

    const observer = new MutationObserver(() => {
      runSafetyCheck();
    });
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });

    (window as unknown as { atOptions?: Record<string, unknown> }).atOptions = {
      key: ADSTERRA_BANNER_KEY,
      format: "iframe",
      height: 50,
      width: 320,
      params: {},
    };

    const script = document.createElement("script");
    script.async = true;
    script.type = "text/javascript";
    script.src = `https://${ADSTERRA_BANNER_DOMAIN}/${encodeURIComponent(ADSTERRA_BANNER_KEY)}/invoke.js`;
    script.onerror = () => {
      setHiddenForSafety(true);
    };
    container.appendChild(script);

    const checkTimer = window.setInterval(runSafetyCheck, 1200);

    return () => {
      observer.disconnect();
      window.clearInterval(checkTimer);
      script.remove();
    };
  }, [hiddenForSafety]);

  // Never load Social Bar or any unverified ad script when no clean Banner key is configured
  if (!ADSTERRA_BANNER_KEY || hiddenForSafety) {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      style={{ contain: "layout style paint" }}
      className="relative w-full max-w-[340px] sm:max-w-[728px] max-h-[100px] overflow-hidden mx-auto flex justify-center items-center px-3 my-2 shrink-0 rounded-xl"
    >
      <div
        ref={containerRef}
        id={`adsterra-banner-${ADSTERRA_BANNER_KEY}`}
        className="w-full max-h-[95px] overflow-hidden flex justify-center"
      />
    </div>
  );
};

export const ArticleAdsterraNativeBanner: React.FC<{
  postSlug: string;
  className?: string;
}> = ({
  postSlug,
  className = "my-6 w-full max-w-full overflow-x-hidden relative z-0 clear-both",
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const loadedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof document === "undefined") return;
    if (loadedSlugRef.current === postSlug) return;
    loadedSlugRef.current = postSlug;

    wrapper.innerHTML = "";

    const script = document.createElement("script");
    script.async = true;
    script.setAttribute("fetchpriority", "high");
    script.setAttribute("data-cfasync", "false");
    script.src = ARTICLE_NATIVE_BANNER_SRC;

    const container = document.createElement("div");
    container.id = ARTICLE_NATIVE_BANNER_CONTAINER_ID;

    wrapper.appendChild(script);
    wrapper.appendChild(container);

    return () => {
      loadedSlugRef.current = null;
      wrapper.innerHTML = "";
    };
  }, [postSlug]);

  return (
    <div
      ref={wrapperRef}
      data-vexsa-article-ad="true"
      className={className}
    />
  );
};

export const ArticleAdsterraBanner300x250: React.FC<{ postSlug: string }> = ({
  postSlug,
}) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const loadedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot || typeof document === "undefined") return;
    if (loadedSlugRef.current === postSlug) return;
    loadedSlugRef.current = postSlug;

    slot.innerHTML = "";

    (window as unknown as { atOptions?: Record<string, unknown> }).atOptions = {
      key: "6c950a61c618cb0f3dcd4afa0f1957b9",
      format: "iframe",
      height: 250,
      width: 300,
      params: {},
    };

    const script = document.createElement("script");
    script.setAttribute("data-cfasync", "false");
    script.src = ARTICLE_BANNER_300X250_SRC;

    slot.appendChild(script);

    return () => {
      loadedSlugRef.current = null;
      slot.innerHTML = "";
    };
  }, [postSlug]);

  return (
    <div
      data-vexsa-article-ad="true"
      className="mt-8 w-full max-w-full flex justify-center overflow-x-hidden relative z-0 clear-both"
    >
      <div
        ref={slotRef}
        className="w-full max-w-[300px] min-h-[250px] flex justify-center items-center overflow-hidden"
      />
    </div>
  );
};
