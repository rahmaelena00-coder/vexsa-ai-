import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Globe, ShieldAlert } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { Language } from "../types";

interface DisclaimerViewProps {
  language?: Language;
  onChangeLanguage?: (lang: Language) => void;
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

const DISCLAIMER_COPY = {
  en: {
    title: "Disclaimer",
    subtitle: "Important information about using Vexsa AI",
    content:
      "Vexsa AI is an AI companion for entertainment and emotional support only. It is NOT a therapist, doctor, psychologist, or medical professional. The content is for informational purposes only, do not use it for medical or mental health diagnosis. If you are in crisis, please contact a professional or emergency services in your country.",
    backHome: "Back to Home",
    switchLangLabel: "العربية",
    switchLangTarget: "ar" as Language,
  },
  ar: {
    title: "إخلاء المسؤولية",
    subtitle: "معلومات مهمة حول استخدام Vexsa AI",
    content:
      "Vexsa AI هو رفيق ذكاء اصطناعي للترفيه والدعم العاطفي فقط. إنه ليس معالجًا نفسيًا أو طبيبًا أو أخصائيًا نفسيًا أو متخصصًا طبيًا. المحتوى مخصص للأغراض المعلوماتية فقط، ولا تستخدمه للتشخيص الطبي أو النفسي. إذا كنت تمر بأزمة، يرجى التواصل مع مختص أو خدمات الطوارئ في بلدك.",
    backHome: "العودة للرئيسية",
    switchLangLabel: "English",
    switchLangTarget: "en" as Language,
  },
};

export const DisclaimerView: React.FC<DisclaimerViewProps> = ({
  language = "en",
  onChangeLanguage,
  onBackHome,
}) => {
  const [viewLang, setViewLang] = useState<"ar" | "en">(
    language === "ar" ? "ar" : "en"
  );

  useEffect(() => {
    setViewLang(language === "ar" ? "ar" : "en");
  }, [language]);

  const isAr = viewLang === "ar";
  const copy = isAr ? DISCLAIMER_COPY.ar : DISCLAIMER_COPY.en;

  const handleToggleLang = () => {
    const next: "ar" | "en" = isAr ? "en" : "ar";
    setViewLang(next);
    onChangeLanguage?.(next);
  };

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="w-surface min-h-[100dvh] w-full flex flex-col pt-safe pb-safe"
    >
      {/* Top Minimal Brand Bar */}
      <header dir="ltr" className="w-header w-full border-b">
        <div className="mx-auto max-w-4xl px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLang}
              className="w-btn-secondary inline-flex items-center gap-1.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[40px] px-3.5"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>{copy.switchLangLabel}</span>
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-secondary rounded-full text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] px-4"
            >
              {copy.backHome}
            </button>
          </div>
        </div>
      </header>

      {/* Main Disclaimer Document */}
      <main className="flex-1 w-full">
        <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16 md:py-20">
          <header className="space-y-4">
            <div className="w-card w-12 h-12 rounded-2xl border flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-[#000000] dark:text-[#FFFFFF]" />
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
              {copy.title}
            </h1>

            <p className="w-muted text-lg sm:text-xl font-medium leading-relaxed">
              {copy.subtitle}
            </p>
          </header>

          <hr className="w-divider my-9" />

          <section className="w-card rounded-2xl border p-6 sm:p-8">
            <p className="text-base sm:text-lg text-[#000000] dark:text-[#FFFFFF] leading-[1.9] max-w-[65ch]">
              {copy.content}
            </p>
          </section>

          <div className="mt-10 pt-2">
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-primary inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold text-base px-7 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
            >
              {isAr ? (
                <ArrowRight className="w-5 h-5 shrink-0" />
              ) : (
                <ArrowLeft className="w-5 h-5 shrink-0" />
              )}
              <span>{copy.backHome}</span>
            </button>
          </div>
        </article>
      </main>
    </div>
  );
};
