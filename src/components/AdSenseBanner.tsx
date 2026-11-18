import React, { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSenseBannerProps {
  label?: string;
}

export const AdSenseBanner: React.FC<AdSenseBannerProps> = ({ label = "Advertisement" }) => {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense initialization errors (e.g. ad blockers or local preview)
    }
  }, []);

  return (
    <div
      aria-label={label}
      className="w-card mx-auto max-w-3xl w-full mt-2 rounded-xl border px-2 py-1 overflow-hidden"
    >
      <ins
        className="adsbygoogle block w-full min-h-[50px] max-h-[90px]"
        data-ad-client="ca-pub-5219542712493546"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
};
