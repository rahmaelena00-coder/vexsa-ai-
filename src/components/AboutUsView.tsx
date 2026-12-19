import React from "react";
import { ArrowRight } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { AdSenseBanner } from "./AdSenseBanner";

interface AboutUsViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

const CAPABILITIES = [
  "Studying and explaining lessons in an easy way",
  "If you are confused about a decision, Vexsa AI will think with you",
  "If you are bored, Vexsa AI will joke with you and tell you stories",
  "If you need an idea for a project, a post, or a video, Vexsa AI will give you ideas",
];

export const AboutUsView: React.FC<AboutUsViewProps> = ({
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

      {/* Main Editorial Article */}
      <main className="flex-1 w-full">
        <div className="mx-auto max-w-3xl px-5 sm:px-8 pt-6">
          <AdSenseBanner placement="header" />
        </div>
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-10 sm:py-14 md:py-16">
          <header className="space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.12]">
              About Us
            </h1>

            <div className="space-y-4 text-lg sm:text-xl text-[#000000] dark:text-[#FFFFFF] font-semibold leading-relaxed">
              <p>Welcome to Vexsa AI.</p>
              <p>Vexsa AI is your smart friend app.</p>
            </div>

            <p className="w-muted text-base sm:text-lg leading-[1.8] max-w-[65ch]">
              Inside Vexsa AI, you get an AI assistant who talks to you in a
              friendly and simple way, and understands you without judging you.
            </p>
          </header>

          <hr className="w-divider my-10" />

          <section aria-labelledby="wameed-help-heading" className="space-y-6">
            <h2
              id="wameed-help-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance"
            >
              What can Vexsa AI help you with?
            </h2>

            <ul className="space-y-3.5">
              {CAPABILITIES.map((item, idx) => (
                <li
                  key={idx}
                  className="w-card flex items-start gap-4 rounded-2xl border px-5 py-4"
                >
                  <span className="font-mono tabular-nums text-sm font-bold text-[#000000] dark:text-[#FFFFFF] pt-0.5 shrink-0">
                    0{idx + 1}
                  </span>
                  <span className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-relaxed">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <hr className="w-divider my-10" />

          <section className="space-y-4 text-base sm:text-lg text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
            <p className="w-muted">
              Vexsa AI is available 24 hours a day, never sleeps, and never gets
              bored of your questions.
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-[#000000] dark:text-[#FFFFFF] pt-1">
              Welcome to Vexsa AI.
            </p>
          </section>

          <div className="mt-10 pt-2">
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-primary inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold text-base px-7 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
            >
              <span>Chat with Vexsa AI Now</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </div>
        </article>

        <div className="mx-auto max-w-3xl px-5 sm:px-8 pb-8">
          <AdSenseBanner placement="footer" />
        </div>
      </main>

      <footer className="w-divider border-t py-6 px-5 sm:px-8">
        <div className="mx-auto max-w-3xl flex items-center justify-between text-xs w-muted">
          <span>Vexsa AI</span>
          <button
            type="button"
            onClick={onBackHome}
            className="hover:underline underline-offset-4 cursor-pointer font-semibold"
          >
            Back to Home
          </button>
        </div>
      </footer>
    </div>
  );
};
