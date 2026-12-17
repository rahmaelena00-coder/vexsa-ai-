import React, { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export type AdPlacement = "header" | "in-article" | "footer";

interface AdSenseBannerProps {
  placement?: AdPlacement;
  label?: string;
  className?: string;
}

export const AdSenseBanner: React.FC<AdSenseBannerProps> = ({
  placement = "header",
  label = "Advertisement",
  className = "",
}) => {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (pushedRef.current || typeof window === "undefined") return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense initialization errors (e.g. ad blockers or local preview)
    }
  }, []);

  const isInArticle = placement === "in-article";

  return (
    <aside
      aria-label={label}
      data-ad-placement={placement}
      className={`w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E5E5E5] dark:border-[#24242A] bg-[#FAFAFB] dark:bg-[#111115] px-2.5 py-2 sm:px-3.5 ${className}`}
    >
      <div className="text-[10px] font-medium uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] text-center mb-1 select-none">
        {label}
      </div>
      <ins
        className={`adsbygoogle block w-full max-w-full overflow-hidden ${
          isInArticle ? "text-center" : ""
        }`}
        data-ad-client="ca-pub-5219542712493546"
        data-ad-layout={isInArticle ? "in-article" : undefined}
        data-ad-format={isInArticle ? "fluid" : "auto"}
        data-full-width-responsive="true"
      />
    </aside>
  );
};
