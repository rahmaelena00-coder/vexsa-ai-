import React from "react";
import { ArrowLeft } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { ThemeToggleButton } from "./ThemeToggleButton";

interface PrivacyPolicyViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
  onOpenContact?: () => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  theme = "dark",
  onToggleTheme,
  onBackHome,
  onOpenContact,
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

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <ThemeToggleButton
                theme={theme}
                onToggle={onToggleTheme}
                language="en"
              />
            )}
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-secondary rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] px-4"
            >
              Back to Home
            </button>
          </div>
        </div>
      </header>

      {/* Main Privacy Policy Document */}
      <main className="flex-1 w-full">
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16 md:py-20">
          <header className="space-y-4">
            <p className="w-muted text-sm font-medium tabular-nums">
              Last Updated: December 14, 2026
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
              Privacy Policy for VexsaAI
            </h1>

            <p className="w-muted text-base sm:text-lg leading-relaxed max-w-[65ch]">
              At VexsaAI - vexsaai.com, we respect your privacy. This Privacy
              Policy explains what information we collect, how we use it, and
              how we protect it. By using our website, you agree to this policy.
            </p>
          </header>

          <hr className="w-divider my-9" />

          <div className="space-y-6">
            {/* 1. Information We Collect */}
            <section className="w-card rounded-2xl border p-6 space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                1. Information We Collect
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We only collect basic information to make our website work better:
              </p>

              <div className="space-y-2 max-w-[65ch]">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
                  a) Information You Provide:
                </h3>
                <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
                  When you contact us through our Contact Us page or by email, we
                  may receive your name, email address, and the message you send
                  us. We only use this information to reply to you.
                </p>
                <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
                  We do not ask you for passwords, bank card numbers, or photos
                  of official documents. Please never send this type of
                  sensitive information to us.
                </p>
              </div>

              <div className="space-y-2 max-w-[65ch]">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
                  b) Automatic Information:
                </h3>
                <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
                  When you visit our website, we may automatically collect
                  non-personal information such as your browser type, device
                  type, pages you visit, and time spent on our website. This
                  helps us understand which articles are helpful and improve our
                  website.
                </p>
                <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
                  We do not collect your exact location or your personal
                  identity from this data.
                </p>
              </div>
            </section>

            {/* 2. How We Use Your Information */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                2. How We Use Your Information
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We use the information we collect to:
              </p>
              <ul className="list-disc ps-5 space-y-1.5 text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                <li>Reply to your messages and questions.</li>
                <li>Improve our website content and user experience.</li>
                <li>Fix technical problems and keep our website secure.</li>
                <li>Show relevant content and advertisements.</li>
              </ul>
              <p className="text-base font-semibold text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We will never sell your personal information to anyone.
              </p>
            </section>

            {/* 3. Cookies */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                3. Cookies
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Our website uses cookies to improve user experience and to show
                ads.
              </p>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Cookies are small files saved on your device that help websites
                remember your preferences and understand how visitors use the
                site.
              </p>

              <h3 className="font-display text-base sm:text-lg font-bold text-[#000000] dark:text-[#FFFFFF] pt-2">
                Google AdSense and Cookies:
              </h3>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We use Google AdSense to show advertisements on our website.
                Google AdSense uses cookies to show ads that match your
                interests, based on your previous visits to our website and other
                websites.
              </p>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Google may use the DoubleClick cookie to show ads. You can learn
                more about how Google uses your data by visiting:{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold break-all"
                >
                  https://policies.google.com/technologies/ads
                </a>
              </p>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                You can turn off personalized ads by visiting:{" "}
                <a
                  href="https://www.google.com/settings/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold break-all"
                >
                  https://www.google.com/settings/ads
                </a>
              </p>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                You can also disable cookies from your browser settings. If you
                disable cookies, some parts of our website may not work
                perfectly, but you can still read our articles.
              </p>
            </section>

            {/* 4. Third-Party Links and Ads */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                4. Third-Party Links and Ads
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Our website may contain links to third-party websites and
                advertisements. Those websites have their own privacy policies.
                We are not responsible for their content or privacy practices.
                When you click on a third-party link, please read their privacy
                policy.
              </p>
            </section>

            {/* 5. How We Protect Your Information */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                5. How We Protect Your Information
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We take reasonable steps to protect your information from
                unauthorized access, loss, or misuse. However, no method of
                transmission over the internet is 100% secure. Please be careful
                about what information you share online.
              </p>
            </section>

            {/* 6. Children's Privacy */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                6. Children&apos;s Privacy
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                Our website is not directed at children under 13 years old. We
                do not knowingly collect personal information from children
                under 13. If you are a parent and you believe your child has
                sent us personal information, please contact us and we will
                delete it.
              </p>
            </section>

            {/* 7. Your Rights */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                7. Your Rights
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                You have the right to:
              </p>
              <ul className="list-disc ps-5 space-y-1.5 text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                <li>Ask what personal information we have about you.</li>
                <li>Ask us to correct or delete your information.</li>
                <li>Ask us to stop using your information.</li>
              </ul>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                To do this, please contact us at the email below.
              </p>
            </section>

            {/* 8. Changes to This Privacy Policy */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                8. Changes to This Privacy Policy
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                We may update this Privacy Policy from time to time. Any changes
                will be posted on this page with a new updated date. Please
                check this page regularly.
              </p>
            </section>

            {/* 9. Contact Us */}
            <section className="w-card rounded-2xl border p-6 space-y-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                9. Contact Us
              </h2>
              <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
                If you have any questions about this Privacy Policy, please
                contact us:
              </p>
              <div className="space-y-1.5 text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
                <p>
                  Email:{" "}
                  <a
                    href="mailto:ra882169@gmail.com"
                    className="underline font-semibold"
                  >
                    ra882169@gmail.com
                  </a>
                </p>
                <p>
                  Website:{" "}
                  <a
                    href="https://www.vexsaai.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold"
                  >
                    www.vexsaai.com
                  </a>
                </p>
                <p>
                  Contact Page:{" "}
                  {onOpenContact ? (
                    <button
                      type="button"
                      onClick={onOpenContact}
                      className="underline font-semibold cursor-pointer"
                    >
                      vexsaai.com/contact-us
                    </button>
                  ) : (
                    <a
                      href="/contact-us"
                      className="underline font-semibold"
                    >
                      vexsaai.com/contact-us
                    </a>
                  )}
                </p>
              </div>
              <p className="text-base font-medium text-[#000000] dark:text-[#FFFFFF] pt-2">
                Thank you for trusting VexsaAI.
              </p>
            </section>
          </div>

          <hr className="w-divider my-9" />

          <div className="pt-2">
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
