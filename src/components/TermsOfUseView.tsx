import React from "react";
import { ArrowLeft } from "lucide-react";
import { Theme } from "../hooks/useTheme";

interface TermsOfUseViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

export const TermsOfUseView: React.FC<TermsOfUseViewProps> = ({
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

      {/* Main Terms of Use Document */}
      <main className="flex-1 w-full">
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16 md:py-20">
          <header className="space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
              Terms of Use - Vexsa AI
            </h1>

            <p className="w-muted text-sm sm:text-base font-medium">
              Last updated: November 17, 2026
            </p>
          </header>

          <hr className="w-divider my-9" />

          <div className="space-y-4">
            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                1. Welcome to Vexsa AI
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                By using Vexsa AI website, you agree to these Terms. If you do not agree, please do not use the website.
              </p>
            </section>

            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                2. What is Vexsa AI?
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Vexsa AI is an AI assistant that helps you with writing, translation, answering questions, and generating images and ideas. The responses are for help and information only.
              </p>
            </section>

            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                3. Who can use Vexsa AI?
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                You must be 13 years or older. If you are under 18, you must use the website with permission from a parent or guardian.
              </p>
            </section>

            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                4. Your Use of the Website
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                You agree not to use Vexsa AI for:
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                <li>Any illegal, abusive, or violent content</li>
                <li>Impersonating others or spreading false information</li>
                <li>Trying to hack or disrupt the website</li>
                <li>Copying and selling the website content without permission</li>
              </ul>
            </section>

            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                5. Accuracy of Information
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We do our best to provide correct information, but AI responses may contain errors. Do not rely on Vexsa AI for important medical, legal, or financial decisions. Always consult a professional.
              </p>
            </section>

            <section className="w-card rounded-2xl border p-5 space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                6. Intellectual Property
              </h2>
              <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                All rights of Vexsa AI website, its name, logo, and design, are reserved to the website owner. You can
              </p>
            </section>
          </div>

          <div className="mt-10 pt-2">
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
