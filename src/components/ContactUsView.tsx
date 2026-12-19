import React, { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Send } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { ThemeToggleButton } from "./ThemeToggleButton";

interface ContactUsViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
  defaultName?: string;
  defaultPhone?: string;
}

export const ContactUsView: React.FC<ContactUsViewProps> = ({
  theme = "dark",
  onToggleTheme,
  onBackHome,
  defaultName = "",
  defaultPhone = "",
}) => {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(defaultPhone);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!trimmedMessage) {
      setError("Please write your message.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          message: trimmedMessage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not send message. Please try again.");
      }
      setSubmitted(true);
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send message. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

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

      {/* Main Contact Content */}
      <main className="flex-1 w-full">
        <div className="mx-auto max-w-2xl px-5 sm:px-8 py-12 sm:py-16 space-y-8">
          <header className="space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.12]">
              Contact Us - VexsaAI
            </h1>

            <p className="text-lg sm:text-xl font-semibold text-[#000000] dark:text-[#FFFFFF] leading-snug">
              We would love to hear from you!
            </p>

            <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
              If you have a question, a suggestion, a correction, or you want to
              report a problem on our website, please contact us. We read every
              message and we will try to reply as soon as possible, usually
              within 2 to 3 working days.
            </p>
          </header>

          {/* How to Contact Us */}
          <section className="w-card rounded-2xl border p-6 space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
              How to Contact Us:
            </h2>
            <div className="space-y-2 text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
              <p>
                <span className="font-semibold">Email:</span>{" "}
                <a
                  href="mailto:ra882169@gmail.com"
                  className="underline underline-offset-4 font-semibold break-all"
                >
                  ra882169@gmail.com
                </a>
              </p>
              <p>
                <span className="font-semibold">Website:</span>{" "}
                <a
                  href="https://www.vexsaai.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 font-semibold"
                >
                  www.vexsaai.com
                </a>
              </p>
              <p>
                <span className="font-semibold">Contact Form:</span> Please use
                the contact form below this page to send us your message
                directly.
              </p>
            </div>
          </section>

          {/* What Can You Contact Us About? */}
          <section className="w-card rounded-2xl border p-6 space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
              What Can You Contact Us About?
            </h2>
            <ul className="list-disc ps-5 space-y-1.5 text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
              <li>Questions about our articles</li>
              <li>Suggestions for new topics you want us to write about</li>
              <li>Reporting a broken link or a mistake in an article</li>
              <li>Advertising and partnership inquiries</li>
              <li>Privacy or content removal requests</li>
              <li>General feedback about VexsaAI</li>
            </ul>
          </section>

          {/* Before You Send Your Message */}
          <section className="w-card rounded-2xl border p-6 space-y-2.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
              Before You Send Your Message:
            </h2>
            <p className="text-base text-[#000000] dark:text-[#FFFFFF] leading-[1.8] max-w-[65ch]">
              Please write your name, your email address, and your message
              clearly so we can help you faster. Please do not send sensitive
              information like passwords, bank card numbers, or photos of
              official documents. We will never ask you for your password.
            </p>
          </section>

          {/* Direct Contact Form */}
          <div className="w-card rounded-3xl border p-6 sm:p-8">
            {submitted ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-surface w-14 h-14 mx-auto rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] text-[#000000] dark:text-[#FFFFFF] flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#000000] dark:text-[#FFFFFF]">
                  Message Sent
                </h2>
                <p className="w-muted text-sm sm:text-base max-w-sm mx-auto leading-relaxed">
                  Thank you for contacting VexsaAI. We received your message and
                  will reply as soon as possible, usually within 2 to 3 working
                  days.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="w-btn-secondary rounded-xl font-semibold text-sm px-5 py-2.5 min-h-[44px] cursor-pointer whitespace-nowrap"
                  >
                    Send Another Message
                  </button>
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="w-btn-primary inline-flex items-center gap-2 rounded-xl font-bold text-sm px-5 py-2.5 min-h-[44px] cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>Back to Home</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                    className="w-surface w-full min-h-[48px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="w-surface w-full min-h-[48px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-phone"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="+20 100 000 0000"
                    autoComplete="tel"
                    className="w-surface w-full min-h-[48px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Write your message clearly..."
                    required
                    className="w-surface w-full rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none resize-y min-h-[130px] leading-relaxed"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="w-danger-btn rounded-xl px-3.5 py-2.5 text-xs font-medium"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-btn-primary w-full min-h-[50px] rounded-2xl disabled:opacity-60 font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 shrink-0" />
                  )}
                  <span>Send</span>
                </button>
              </form>
            )}
          </div>

          <div className="w-divider pt-6 border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-base sm:text-[17px] font-semibold text-[#000000] dark:text-[#FFFFFF]">
                Thank you for contacting VexsaAI. Your feedback helps us make
                our website better for everyone.
              </p>
              <p className="w-muted text-sm sm:text-base">
                We appreciate your visit and your trust.
              </p>
            </div>

            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-secondary inline-flex items-center justify-center gap-2 rounded-2xl font-semibold text-sm sm:text-base px-6 py-3 min-h-[48px] cursor-pointer whitespace-nowrap self-start sm:self-auto shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
