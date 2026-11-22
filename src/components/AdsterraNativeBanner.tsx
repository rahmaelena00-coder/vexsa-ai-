import React, { useEffect, useRef } from "react";

const NATIVE_BANNER_SRC = "https://bicea.org/21/f3faec6e8986a37a596907651da3df16";
const NATIVE_BANNER_CONTAINER_ID = "container-f3faec6e8986a37a596907651da3df16";

export const AdsterraNativeBanner: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof document === "undefined") return;

    const existingScripts = document.querySelectorAll(
      `script[data-adsterra-native="${NATIVE_BANNER_CONTAINER_ID}"]`
    );
    existingScripts.forEach((node) => node.remove());

    const script = document.createElement("script");
    script.async = true;
    script.setAttribute("data-cfasync", "false");
    script.setAttribute("data-adsterra-native", NATIVE_BANNER_CONTAINER_ID);
    script.src = NATIVE_BANNER_SRC;
    wrapper.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full max-w-2xl mx-auto flex justify-center items-center px-4 my-4 shrink-0"
    >
      <div id={NATIVE_BANNER_CONTAINER_ID} />
    </div>
  );
};
