import React, { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Send } from "lucide-react";
import { Theme } from "../hooks/useTheme";

interface ContactUsViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
  defaultName?: string;
  defaultPhone?: string;
}

export const ContactUsView: React.FC<ContactUsViewProps> = ({
  onBackHome,
  defaultName = "",
  defaultPhone = "",
}) => {
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (!trimmedPhone) {
      setError("Please enter your phone number.");
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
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
          phone: trimmedPhone,
          email: trimmedEmail,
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
      setPhone("");
      setEmail("");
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

      {/* Main Contact Content */}
      <main className="flex-1 w-full">
        <div className="mx-auto max-w-2xl px-5 sm:px-8 py-12 sm:py-16 space-y-8">
          <div className="space-y-5">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.12]">
              Contact Us
            </h1>

            <p className="text-lg sm:text-xl font-semibold text-[#000000] dark:text-[#FFFFFF] leading-snug">
              We would love to hear from you!
            </p>

            <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
              If you have any questions, suggestions, or problems with Vexsa AI, please contact us. We will try to reply within 48 hours.
            </p>

            <div className="w-card rounded-2xl border p-4 sm:p-5">
              <p className="text-base sm:text-[17px] font-semibold text-[#000000] dark:text-[#FFFFFF]">
                Email:{" "}
                <a
                  href="mailto:ra882169@gmail.com"
                  className="underline underline-offset-4 break-all"
                >
                  ra882169@gmail.com
                </a>
              </p>
            </div>

            <p className="text-base sm:text-[17px] text-[#000000] dark:text-[#FFFFFF] leading-[1.8]">
              You can also use the form below to send us a message directly.
            </p>
          </div>

          {/* Simple Contact Form Below */}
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
                  Thank you for reaching out. We received your message and will
                  try to reply within 48 hours.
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
                    htmlFor="contact-phone"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Phone Number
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
                    required
                    className="w-surface w-full min-h-[48px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                  >
                    Email (Optional)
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
                    placeholder="Write your message here..."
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
            <p className="text-base sm:text-[17px] font-semibold text-[#000000] dark:text-[#FFFFFF]">
              Thank you for using Vexsa AI.
            </p>

            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-secondary inline-flex items-center justify-center gap-2 rounded-2xl font-semibold text-sm sm:text-base px-6 py-3 min-h-[48px] cursor-pointer whitespace-nowrap self-start sm:self-auto"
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
