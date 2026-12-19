import React from "react";
import { ArrowLeft } from "lucide-react";
import { Theme } from "../hooks/useTheme";

interface TermsViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

const TERMS_ITEMS = [
  "1. Service: Vexsa AI provides AI services, including AI assistant and content creation.",
  "2. Accounts: Keep your account credentials private and do not misuse the service.",
  "3. It is forbidden to use the service for illegal content. We can suspend account in case of misuse.",
];

export const TermsView: React.FC<TermsViewProps> = ({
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
            <span className="w-9 h-9 rounded-full overflow-hidden bg-[#000000] ring-1 ring-purple-500/25 flex items-center justify-center">
              <img src="/pwa-192x192.png" alt="Vexsa AI" className="w-full h-full object-cover" />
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

      {/* Main Terms Document */}
      <main className="flex-1 w-full">
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16 md:py-20 space-y-10">
          <section id="terms" className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
              Terms and Conditions - Vexsa AI
            </h1>

            <p className="w-muted text-base sm:text-lg font-medium leading-relaxed">
              Welcome to Vexsa AI. By using our website, you agree to the
              following terms:
            </p>

            <div className="space-y-3 text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
              {TERMS_ITEMS.map((item) => (
                <p key={item} className="w-card rounded-2xl border p-4">{item}</p>
              ))}
            </div>
          </section>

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
