import React from "react";
import { ArrowLeft } from "lucide-react";
import { Theme } from "../hooks/useTheme";

interface PrivacyPolicyViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

const SECTIONS = [
  {
    title: "1. Information We Collect:",
    body: "We only store the account details you provide when signing in (such as name and email address) to keep your account and chats working securely.",
  },
  {
    title: "2. Cookies:",
    body: "Our website uses cookies to improve user experience and to show ads. Google AdSense uses cookies to show ads that match your interests. You can disable cookies from your browser settings.",
  },
  {
    title: "3. Ads:",
    body: "We show ads through Google AdSense. Google may use information about your visits to this website to show you relevant ads.",
  },
  {
    title: "4. Contact Us:",
    body: "If you have any question about this Privacy Policy, you can contact us from the Contact Us page.",
  },
];

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  onBackHome,
}) => {
  return (
    <div
      dir="ltr"
      className="w-surface min-h-[100dvh] w-full flex flex-col pt-safe pb-safe"
    >
      {/* Top Minimal Brand Bar */}
      <header className="w-header w-full border-b">
        <div className="mx-auto max-w-4xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2 text-left cursor-pointer group whitespace-nowrap shrink-0"
          >
            <span className="w-card w-9 h-9 rounded-full border flex items-center justify-center">
              <span aria-hidden="true" className="text-base leading-none select-none">🔮</span>
            </span>
            <span className="font-display text-xl font-extrabold tracking-wide text-[#000000] dark:text-[#FFFFFF]">
              Vexsa AI
            </span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="w-btn-secondary rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] px-4"
          >
            Back to Home
          </button>
        </div>
      </header>

      {/* Main Privacy Policy Document */}
      <main className="flex-1 w-full">
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16 md:py-20">
          <header className="space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
              Privacy Policy for Vexsa AI
            </h1>

            <p className="w-muted text-lg sm:text-xl font-medium leading-relaxed">
              We at Vexsa AI respect your privacy.
            </p>
          </header>

          <hr className="w-divider my-9" />

          <div className="space-y-4">
            {SECTIONS.map((section) => (
              <section key={section.title} className="w-card rounded-2xl border p-5 space-y-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                  {section.title}
                </h2>
                <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <hr className="w-divider my-9" />

          <p className="w-muted text-sm">
            Last updated: November 14, 2026
          </p>

          <div className="mt-8 pt-2">
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-primary inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold text-base px-7 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-5 h-5 shrink-0" />
              <span>Back to Home</span>
            </button>
          </div>
        </article>
      </main>
    </div>
  );
};
