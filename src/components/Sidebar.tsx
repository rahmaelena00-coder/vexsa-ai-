import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  Info,
  LogOut,
  Mail,
  MessageCircleHeart,
  Monitor,
  Moon,
  Plus,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { ChatMode, Conversation, Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { BLOG_POSTS } from "../data/blogPosts";
import { ThemePreference } from "../hooks/useTheme";
import {
  loadSpeechLanguagePreference,
  saveSpeechLanguagePreference,
  VOICE_LANG_CHANGED_EVENT,
  WORLD_SPEECH_LANGUAGES,
} from "../lib/voiceCall";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  activeMode: ChatMode;
  language: Language;
  isOpen: boolean;
  topOffset?: number;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: (mode?: ChatMode) => void;
  onDeleteConversation: (id: string, e: React.MouseEvent) => void;
  onLogout?: () => void;
  onOpenAbout?: () => void;
  onOpenPrivacy?: () => void;
  onOpenDisclaimer?: () => void;
  onOpenTermsOfUse?: () => void;
  onOpenContact?: () => void;
  onOpenBlog?: () => void;
  onOpenBlogPost?: (slug: string) => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  themePreference?: ThemePreference;
  onSelectThemePreference?: (pref: ThemePreference) => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(({
  conversations,
  activeId,
  activeMode,
  language,
  isOpen,
  topOffset = 0,
  onClose,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onLogout,
  onOpenAbout,
  onOpenPrivacy,
  onOpenDisclaimer,
  onOpenTermsOfUse,
  onOpenContact,
  onOpenBlog,
  onOpenBlogPost,
  isAdmin = false,
  onOpenAdmin,
  themePreference = "auto",
  onSelectThemePreference,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const [blogMenuOpen, setBlogMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [speechLang, setSpeechLang] = useState<string>(() =>
    loadSpeechLanguagePreference()
  );

  useEffect(() => {
    const syncSpeechLang = () => {
      setSpeechLang(loadSpeechLanguagePreference());
    };
    window.addEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    return () => {
      window.removeEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setLogoutConfirmOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen && !logoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (logoutConfirmOpen) {
          setLogoutConfirmOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, logoutConfirmOpen, onClose]);

  if (typeof document === "undefined") {
    return null;
  }

  const drawerContent = (
    <>
      <div
        data-wameed-sidebar="true"
        dir={isRtl ? "rtl" : "ltr"}
        aria-hidden={!isOpen}
        onClick={() => {
          if (isOpen) onClose();
        }}
        style={{ top: `${Math.max(0, topOffset)}px` }}
        className={`fixed inset-x-0 bottom-0 z-[9990] flex touch-manipulation select-none transition-opacity duration-300 ease-out ${
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          aria-label={t.closeMenu}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) onClose();
          }}
          style={{ backgroundColor: "var(--w-overlay)" }}
          className={`absolute inset-0 z-0 w-full h-full opacity-70 cursor-pointer touch-manipulation transition-opacity duration-300 ease-out ${
            isOpen ? "pointer-events-auto" : "pointer-events-none"
          }`}
        />
        <aside
          role="dialog"
          aria-modal={isOpen}
          aria-label={t.openMenu}
          onClick={(e) => e.stopPropagation()}
          className={`w-sidebar relative z-10 w-[290px] max-w-[85vw] h-full touch-manipulation overscroll-contain transition-transform duration-300 ease-out will-change-transform ${
            isOpen
              ? "translate-x-0 pointer-events-auto"
              : isRtl
                ? "translate-x-full pointer-events-none"
                : "-translate-x-full pointer-events-none"
          }`}
        >
          <div className="w-sidebar flex h-full flex-col border-e pb-safe touch-manipulation shadow-2xl">
            <div className="w-header flex items-center justify-between px-4 py-3 border-b">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
                  {t.brandName} <span aria-hidden="true">🔮</span>
                </span>
              </div>
              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
                aria-label={t.closeMenu}
                className="w-btn-secondary relative z-20 flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full cursor-pointer touch-manipulation transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-surface flex-1 overflow-y-auto sidebar-touch-scroll px-3 py-3 space-y-4">
              <div className="w-divider pb-3 border-b space-y-2">
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => {
                    onNewChat(activeMode);
                    onClose();
                  }}
                  className="w-btn-primary w-full flex items-center justify-center gap-2 rounded-full font-bold text-sm px-4 py-3 min-h-[46px] cursor-pointer transition-colors"
                >
                  <Plus className="w-5 h-5 shrink-0" />
                  <span>{t.newChat}</span>
                </button>

                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="w-btn-secondary w-full flex items-center justify-center gap-2 rounded-full font-bold text-sm px-4 py-2.5 min-h-[44px] cursor-pointer transition-colors"
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span>{t.adminDashboard}</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="w-muted px-2 py-1 text-xs font-bold">
                  {t.previousChats}
                </div>

                {conversations.length === 0 ? (
                  <div className="w-card rounded-2xl border px-3 py-4 text-center text-xs leading-relaxed">
                    {t.emptySidebar}
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const isActive = conv.id === activeId;
                    return (
                      <div
                        key={conv.id}
                        className={`group relative flex items-center gap-2 rounded-2xl border transition-colors ${
                          isActive
                            ? "bg-[#000000] text-[#FFFFFF] border-[#000000] dark:bg-[#FFFFFF] dark:text-[#000000] dark:border-[#FFFFFF]"
                            : "w-card"
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onClose();
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 text-start min-h-[48px] cursor-pointer"
                        >
                          <span className="shrink-0">
                            <MessageCircleHeart className="w-4 h-4 shrink-0" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold">
                              {conv.title}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={(e) => onDeleteConversation(conv.id, e)}
                          aria-label={t.deleteChat}
                          className="w-btn-secondary me-1 flex items-center justify-center min-h-[40px] min-w-[40px] rounded-full opacity-100 lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer shrink-0 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="w-divider pt-3 border-t space-y-2">
                <div className="w-muted px-2 py-0.5 text-xs font-bold">
                  {t.settingsHeading}
                </div>
                <div className="w-card rounded-2xl border px-3 py-2.5 space-y-1.5">
                  <label
                    htmlFor="vexsa-sidebar-speech-lang"
                    className="flex items-center gap-2 text-xs font-bold text-[#000000] dark:text-[#FFFFFF]"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.voiceLanguageLabel}</span>
                  </label>
                  <select
                    id="vexsa-sidebar-speech-lang"
                    tabIndex={isOpen ? 0 : -1}
                    value={speechLang}
                    onChange={(e) => {
                      saveSpeechLanguagePreference(e.target.value);
                      setSpeechLang(e.target.value);
                    }}
                    className="w-surface w-full rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-2.5 py-2 text-xs font-semibold text-[#000000] dark:text-[#FFFFFF] min-h-[38px] cursor-pointer focus:outline-none"
                  >
                    {WORLD_SPEECH_LANGUAGES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.code === "auto" ? t.autoDetectLangLabel : item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {onSelectThemePreference && (
                  <div className="w-card rounded-2xl border px-3 py-2.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#000000] dark:text-[#FFFFFF]">
                      <Monitor className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.themeLabel}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "auto" as const, label: t.themeAuto, Icon: Monitor },
                          { id: "light" as const, label: t.themeLight, Icon: Sun },
                          { id: "dark" as const, label: t.themeDark, Icon: Moon },
                        ] as const
                      ).map(({ id, label, Icon }) => {
                        const active = themePreference === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            aria-pressed={active}
                            onClick={() => onSelectThemePreference(id)}
                            className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-bold min-h-[36px] cursor-pointer transition-colors ${
                              active ? "w-btn-primary" : "w-btn-secondary"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="w-divider pt-3 border-t space-y-1.5">
                {onOpenAbout && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenAbout();
                    }}
                    className="w-btn-secondary w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                  >
                    <Info className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                    <span>{t.aboutUs}</span>
                  </button>
                )}

                {onOpenBlog && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => {
                          onClose();
                          onOpenBlog();
                        }}
                        className="w-btn-secondary flex-1 flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                      >
                        <FileText className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                        <span>{t.blog}</span>
                      </button>
                      {onOpenBlogPost && (
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => setBlogMenuOpen((prev) => !prev)}
                          aria-label={t.toggleBlogMenu}
                          aria-expanded={blogMenuOpen}
                          className="w-btn-secondary flex items-center justify-center rounded-full cursor-pointer min-h-[42px] min-w-[42px] transition-colors"
                        >
                          {blogMenuOpen ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>

                    {blogMenuOpen && onOpenBlogPost && (
                      <div className="w-card rounded-2xl border p-2 space-y-1 max-h-40 overflow-y-auto">
                        {BLOG_POSTS.map((post) => (
                          <button
                            key={post.slug}
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => {
                              onClose();
                              onOpenBlogPost(post.slug);
                            }}
                            className="w-btn-secondary w-full text-start flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-xs cursor-pointer"
                          >
                            <span className="tabular-nums font-bold text-[#000000] dark:text-[#FFFFFF] shrink-0">
                              {post.number}.
                            </span>
                            <span className="line-clamp-1">{post.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {onOpenPrivacy && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenPrivacy();
                    }}
                    className="w-btn-secondary w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                    <span>{t.privacyPolicy}</span>
                  </button>
                )}

                {onOpenDisclaimer && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenDisclaimer();
                    }}
                    className="w-btn-secondary w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                  >
                    <ShieldAlert className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                    <span>{t.disclaimer}</span>
                  </button>
                )}

                {onOpenTermsOfUse && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenTermsOfUse();
                    }}
                    className="w-btn-secondary w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                  >
                    <ScrollText className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                    <span>{t.termsOfUse}</span>
                  </button>
                )}

                {onOpenContact && (
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      onClose();
                      onOpenContact();
                    }}
                    className="w-btn-secondary w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold cursor-pointer min-h-[42px] transition-colors"
                  >
                    <Mail className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                    <span>{t.contactUs}</span>
                  </button>
                )}
              </div>
            </div>

            {onLogout && (
              <div className="w-sidebar shrink-0 p-3 border-t">
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLogoutConfirmOpen(true);
                  }}
                  className="w-danger-btn w-full flex items-center justify-center gap-2 rounded-full font-bold text-sm px-4 py-3 min-h-[46px] cursor-pointer transition-colors touch-manipulation"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t.logoutBtn}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {logoutConfirmOpen && onLogout && (
        <div
          data-wameed-sidebar="true"
          dir={isRtl ? "rtl" : "ltr"}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="wameed-logout-confirm-title"
          onClick={() => setLogoutConfirmOpen(false)}
          className="fixed inset-0 z-[10010] flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 px-4 touch-manipulation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-card w-full max-w-sm rounded-3xl border p-6 text-center space-y-5 shadow-2xl"
          >
            <div className="w-surface mx-auto w-14 h-14 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center pointer-events-none">
              <LogOut className="w-7 h-7" />
            </div>

            <p
              id="wameed-logout-confirm-title"
              className="text-base sm:text-lg font-bold text-[#000000] dark:text-[#FFFFFF] leading-relaxed"
            >
              {t.logoutConfirmTitle}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  onClose();
                  onLogout();
                }}
                className="w-btn-primary rounded-full font-bold text-sm sm:text-base py-3 min-h-[48px] cursor-pointer touch-manipulation"
              >
                {t.confirmYes}
              </button>

              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="w-btn-secondary rounded-full font-bold text-sm sm:text-base py-3 min-h-[48px] cursor-pointer touch-manipulation"
              >
                {t.confirmNo}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return createPortal(drawerContent, document.body);
});
