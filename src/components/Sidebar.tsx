import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Globe,
  Info,
  LogOut,
  Mail,
  MessageSquare,
  Mic,
  Monitor,
  Moon,
  Plus,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { ChatMode, Conversation, Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { BLOG_POSTS } from "../data/blogPosts";
import { ThemePreference } from "../hooks/useTheme";
import { loadVexsaMemory } from "../lib/vexsaMemory";
import {
  DEFAULT_GEMINI_VOICE,
  GEMINI_VOICE_OPTIONS,
  SpeechLanguagePref,
} from "../lib/voiceCall";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  activeMode: ChatMode;
  language: Language;
  userName?: string;
  isOpen: boolean;
  topOffset?: number;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: (mode?: ChatMode) => void;
  onSelectSuggestion?: (prompt: string) => void;
  onDeleteConversation: (id: string, e: React.MouseEvent) => void;
  onLogout?: () => void;
  onOpenAbout?: () => void;
  onOpenPrivacy?: () => void;
  onOpenDisclaimer?: () => void;
  onOpenTermsOfUse?: () => void;
  onOpenContact?: () => void;
  onOpenBlog?: () => void;
  onOpenBlogPost?: (slug: string) => void;
  themePreference?: ThemePreference;
  onSelectThemePreference?: (pref: ThemePreference) => void;
  selectedVoice?: string;
  onSelectVoice?: (voice: string) => void;
  speechLangPref?: SpeechLanguagePref;
  onSelectSpeechLangPref?: (lang: SpeechLanguagePref) => void;
  alwaysOn?: boolean;
  onToggleAlwaysOn?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(({
  conversations,
  activeId,
  activeMode,
  language,
  userName,
  isOpen,
  topOffset = 0,
  onClose,
  onSelectConversation,
  onNewChat,
  onSelectSuggestion,
  onDeleteConversation,
  onLogout,
  onOpenAbout,
  onOpenPrivacy,
  onOpenDisclaimer,
  onOpenTermsOfUse,
  onOpenContact,
  onOpenBlog,
  onOpenBlogPost,
  themePreference = "auto",
  onSelectThemePreference,
  selectedVoice = DEFAULT_GEMINI_VOICE,
  onSelectVoice,
  speechLangPref = "auto",
  onSelectSpeechLangPref,
  alwaysOn = false,
  onToggleAlwaysOn,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const [searchQuery, setSearchQuery] = useState("");
  const [blogMenuOpen, setBlogMenuOpen] = useState(false);
  const [alwaysOnInfoOpen, setAlwaysOnInfoOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [settingsHighlight, setSettingsHighlight] = useState(false);

  const settingsSectionRef = useRef<HTMLDivElement | null>(null);

  const resolvedUserName = useMemo(() => {
    const raw = (userName || "").trim() || (loadVexsaMemory().userName || "").trim();
    if (raw) return raw;
    return t.guestUserLabel;
  }, [userName, t.guestUserLabel]);

  const avatarInitial = useMemo(() => {
    const first = Array.from(resolvedUserName.trim())[0];
    return first ? first.toUpperCase() : "V";
  }, [resolvedUserName]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      if (conv.title.toLowerCase().includes(q)) return true;
      return conv.messages.some((m) => m.text.toLowerCase().includes(q));
    });
  }, [conversations, searchQuery]);

  useEffect(() => {
    if (!isOpen) {
      setLogoutConfirmOpen(false);
      setSettingsHighlight(false);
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

  const handleFocusSettings = () => {
    settingsSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    setSettingsHighlight(true);
    window.setTimeout(() => setSettingsHighlight(false), 1200);
  };

  const handleChipClick = (chipText: string) => {
    onClose();
    if (onSelectSuggestion) {
      onSelectSuggestion(chipText);
    } else {
      onNewChat(activeMode);
    }
  };

  if (typeof document === "undefined") {
    return null;
  }

  const RowArrow = isRtl ? ChevronLeft : ChevronRight;
  const suggestionChips = t.suggestionChips;
  const searchPlaceholder = t.searchChatsPlaceholder;
  const recentChatsTitle = t.previousChats;
  const emptyHeading = t.emptySidebar;
  const noSearchResultsText = t.noSearchResults;
  const logoutLabel = t.logoutBtn;
  const themeLabelText = t.themeLabel;

  const siteLinks = [
    onOpenAbout && {
      key: "about",
      label: t.aboutUs,
      Icon: Info,
      onClick: () => {
        onClose();
        onOpenAbout();
      },
    },
    onOpenPrivacy && {
      key: "privacy",
      label: t.privacyPolicy,
      Icon: ShieldCheck,
      onClick: () => {
        onClose();
        onOpenPrivacy();
      },
    },
    onOpenDisclaimer && {
      key: "disclaimer",
      label: t.disclaimer,
      Icon: ShieldAlert,
      onClick: () => {
        onClose();
        onOpenDisclaimer();
      },
    },
    onOpenTermsOfUse && {
      key: "terms",
      label: t.termsOfUse,
      Icon: ScrollText,
      onClick: () => {
        onClose();
        onOpenTermsOfUse();
      },
    },
    onOpenContact && {
      key: "contact",
      label: t.contactUs,
      Icon: Mail,
      onClick: () => {
        onClose();
        onOpenContact();
      },
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }>;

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
        className={`fixed inset-x-0 bottom-0 z-[9990] flex touch-manipulation select-none transition-opacity duration-200 ease-out ${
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
          className={`absolute inset-0 z-0 w-full h-full bg-black/55 dark:bg-black/75 backdrop-blur-[2px] cursor-pointer touch-manipulation transition-opacity duration-200 ease-out ${
            isOpen ? "pointer-events-auto" : "pointer-events-none"
          }`}
        />

        <aside
          role="dialog"
          aria-modal={isOpen}
          aria-label={t.openMenu}
          onClick={(e) => e.stopPropagation()}
          className={`relative z-10 w-[312px] max-w-[88vw] h-full bg-[#FFFFFF] dark:bg-[#0C0C0F] text-[#111111] dark:text-[#F5F5F7] border-e border-[#E5E5EA] dark:border-[#22222A] touch-manipulation overscroll-contain transition-transform duration-200 ease-out will-change-transform ${
            isOpen
              ? "translate-x-0 pointer-events-auto"
              : isRtl
                ? "translate-x-full pointer-events-none"
                : "-translate-x-full pointer-events-none"
          }`}
        >
          <div className="flex h-full flex-col pb-safe touch-manipulation shadow-2xl">
            {/* TOP SECTION — USER PROFILE CARD */}
            <div className="shrink-0 px-3.5 pt-3.5 pb-3 border-b border-[#EFEFF4] dark:border-[#1E1E26]">
              <div className="rounded-2xl border border-purple-500/15 dark:border-purple-400/20 bg-gradient-to-br from-violet-500/[0.09] via-fuchsia-500/[0.06] to-indigo-500/[0.05] dark:from-violet-500/[0.18] dark:via-fuchsia-500/[0.10] dark:to-white/[0.03] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-display font-extrabold text-base text-white bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 shadow-sm"
                    >
                      {avatarInitial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-[#111111] dark:text-[#FFFFFF] leading-snug">
                        {resolvedUserName}
                      </div>
                      <div className="truncate text-[11px] font-medium text-[#6B7280] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                        Free Plan - VexsaAI
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={handleFocusSettings}
                      aria-label={t.settingsHeading}
                      title={t.settingsHeading}
                      className="flex items-center justify-center w-9 h-9 rounded-xl text-[#4B5563] dark:text-[#D4D4D8] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onClose();
                      }}
                      aria-label={t.closeMenu}
                      className="flex items-center justify-center w-9 h-9 rounded-xl text-[#4B5563] dark:text-[#D4D4D8] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SCROLLABLE MIDDLE + SETTINGS */}
            <div className="flex-1 overflow-y-auto sidebar-touch-scroll px-3.5 py-3.5 space-y-4">
              {/* MIDDLE SECTION — CHATS */}
              <div className="space-y-3">
                {/* Purple Gradient New Chat Button */}
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => {
                    onNewChat(activeMode);
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#A855F7] hover:from-[#6D28D9] hover:to-[#9333EA] text-white font-bold text-sm px-4 py-3 min-h-[46px] shadow-md shadow-purple-500/20 cursor-pointer transition-all active:scale-[0.99] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{t.newChat}</span>
                </button>

                {/* Search Chats Input */}
                <div className="relative flex items-center rounded-2xl bg-[#F4F4F7] dark:bg-[#17171D] border border-[#E5E5EA] dark:border-[#262630] focus-within:border-purple-500/60 transition-colors">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] ms-3 shrink-0 pointer-events-none"
                  />
                  <input
                    type="search"
                    tabIndex={isOpen ? 0 : -1}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="w-full bg-transparent px-2.5 py-2.5 text-xs font-medium text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] focus:outline-none min-h-[42px]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label={t.clearSearch}
                      className="me-2 flex items-center justify-center w-7 h-7 rounded-lg text-[#6B7280] hover:text-[#111111] dark:hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Section Title */}
                <div className="flex items-center justify-between px-1 pt-0.5">
                  <h2 className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF]">
                    {recentChatsTitle}
                  </h2>
                  {conversations.length > 0 && (
                    <span className="text-[11px] font-medium text-[#9CA3AF] dark:text-[#71717A] tabular-nums">
                      {filteredConversations.length}
                    </span>
                  )}
                </div>

                {/* Empty State vs Search Empty vs Chat List */}
                {conversations.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] p-4 text-center space-y-3.5">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500/15 to-fuchsia-500/15 dark:from-violet-500/25 dark:to-fuchsia-500/20 border border-purple-500/20 flex items-center justify-center text-xl shadow-xs">
                        <img src="/pwa-192x192.png" alt="Vexsa AI" className="w-5 h-5 rounded-full object-cover" />
                      </div>
                      <span className="font-display text-xs font-extrabold tracking-wide text-[#4B5563] dark:text-[#D4D4D8]">
                        Vexsa AI
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13px] font-bold text-[#111111] dark:text-[#FFFFFF] leading-relaxed">
                      {emptyHeading}
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                      {suggestionChips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => handleChipClick(chip)}
                          className="inline-flex items-center gap-1 rounded-2xl border border-purple-500/20 dark:border-purple-400/25 bg-[#FFFFFF] dark:bg-[#1B1B23] hover:border-purple-500/50 hover:bg-purple-500/[0.06] dark:hover:bg-purple-500/[0.14] px-3 py-1.5 text-[11px] font-semibold text-[#111111] dark:text-[#F5F5F7] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>{chip}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] px-3.5 py-5 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                      {noSearchResultsText}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                    >
                      {t.showAllChats}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {filteredConversations.map((conv) => {
                      const isActive = conv.id === activeId;
                      return (
                        <div
                          key={conv.id}
                          className={`group relative flex items-center gap-1.5 rounded-2xl border transition-colors ${
                            isActive
                              ? "bg-purple-500/[0.10] dark:bg-purple-500/[0.18] border-purple-500/35 text-[#111111] dark:text-[#FFFFFF]"
                              : "bg-[#F8F8FA] dark:bg-[#141419] border-[#E5E5EA] dark:border-[#23232B] hover:bg-[#F1F1F5] dark:hover:bg-[#1B1B22] text-[#111111] dark:text-[#F5F5F7]"
                          }`}
                        >
                          <button
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onClose();
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 text-start min-h-[44px] cursor-pointer"
                          >
                            <MessageSquare
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? "text-purple-600 dark:text-purple-400"
                                  : "text-[#6B7280] dark:text-[#9CA3AF]"
                              }`}
                            />
                            <span className="truncate text-xs sm:text-sm font-semibold">
                              {conv.title}
                            </span>
                          </button>

                          <button
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={(e) => onDeleteConversation(conv.id, e)}
                            aria-label={t.deleteChat}
                            className="me-1.5 flex items-center justify-center w-8 h-8 rounded-xl text-[#6B7280] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer shrink-0 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* BOTTOM SECTION — SETTINGS & PAGES */}
              <div
                ref={settingsSectionRef}
                className={`pt-3 border-t border-[#EFEFF4] dark:border-[#1E1E26] space-y-3 transition-all rounded-2xl ${
                  settingsHighlight
                    ? "ring-2 ring-purple-500/45 bg-purple-500/[0.04] p-2 -mx-2"
                    : ""
                }`}
              >
                <div className="px-1 flex items-center gap-1.5 text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF]">
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.settingsHeading}</span>
                </div>

                {/* Keep Vexsa Always On Card */}
                {onToggleAlwaysOn && (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] p-3 space-y-2">
                    <button
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      aria-pressed={alwaysOn}
                      onClick={onToggleAlwaysOn}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-bold min-h-[42px] cursor-pointer transition-colors border ${
                        alwaysOn
                          ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                          : "bg-[#FFFFFF] dark:bg-[#1C1C24] text-[#111111] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#2C2C36] hover:border-purple-500/50"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Mic className={`w-4 h-4 shrink-0 ${alwaysOn ? "animate-pulse" : "text-purple-600 dark:text-purple-400"}`} />
                        <span className="truncate">{t.keepAlwaysOnBtn}</span>
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                          alwaysOn
                            ? "bg-white/20 text-white"
                            : "bg-[#EFEFF4] dark:bg-[#262630] text-[#6B7280] dark:text-[#A1A1AA]"
                        }`}
                      >
                        {alwaysOn ? "ON" : "OFF"}
                      </span>
                    </button>

                    <p className="text-[11px] leading-relaxed text-[#6B7280] dark:text-[#A1A1AA] px-0.5">
                      {alwaysOn ? t.alwaysOnListeningBadge : t.alwaysOnOffHint}
                    </p>

                    <button
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => setAlwaysOnInfoOpen((prev) => !prev)}
                      aria-expanded={alwaysOnInfoOpen}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer px-0.5"
                    >
                      <Info className="w-3 h-3 shrink-0" />
                      <span>{t.alwaysOnAndroidInfoTitle}</span>
                    </button>

                    {alwaysOnInfoOpen && (
                      <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#1C1C24] border border-[#E5E5EA] dark:border-[#2C2C36] p-2.5 text-[11px] leading-relaxed text-[#4B5563] dark:text-[#D4D4D8]">
                        {t.alwaysOnAndroidInfoBody}
                      </div>
                    )}
                  </div>
                )}

                {/* Voice & Language Card */}
                {(onSelectVoice || onSelectSpeechLangPref) && (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] p-3 space-y-3">
                    {onSelectVoice && (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#111111] dark:text-[#F5F5F7]">
                          <Volume2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>{t.voiceSettingLabel}</span>
                        </div>
                        <div className="flex flex-col gap-1 rounded-xl bg-[#EFEFF4] dark:bg-[#1B1B23] p-1">
                          {GEMINI_VOICE_OPTIONS.map((v) => {
                            const active = selectedVoice === v.id;
                            const isDefault = v.id === DEFAULT_GEMINI_VOICE;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                tabIndex={isOpen ? 0 : -1}
                                aria-pressed={active}
                                onClick={() => onSelectVoice(v.id)}
                                className={`inline-flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-bold min-h-[34px] cursor-pointer transition-all ${
                                  active
                                    ? "bg-[#FFFFFF] dark:bg-[#2C2C38] text-[#111111] dark:text-[#FFFFFF] shadow-xs"
                                    : "text-[#6B7280] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-white"
                                }`}
                              >
                                <span className="truncate">{v.label}</span>
                                {isDefault && (
                                  <span className="text-[10px] font-semibold opacity-75 shrink-0">
                                    {t.voiceDefaultBadge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {onSelectSpeechLangPref && (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#111111] dark:text-[#F5F5F7]">
                          <Globe className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>{t.voiceLanguageLabel}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFEFF4] dark:bg-[#1B1B23] p-1">
                          {(
                            [
                              { id: "auto" as const, label: t.langAutoOption },
                              { id: "ar-EG" as const, label: t.langArabicOption },
                              { id: "en-US" as const, label: t.langEnglishOption },
                              { id: "fr-FR" as const, label: t.langFrenchOption },
                            ] as const
                          ).map(({ id, label }) => {
                            const active = speechLangPref === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                tabIndex={isOpen ? 0 : -1}
                                aria-pressed={active}
                                onClick={() => onSelectSpeechLangPref(id)}
                                className={`inline-flex items-center justify-center rounded-lg px-2 py-1.5 text-[11px] font-bold min-h-[34px] cursor-pointer transition-all whitespace-nowrap ${
                                  active
                                    ? "bg-[#FFFFFF] dark:bg-[#2C2C38] text-[#111111] dark:text-[#FFFFFF] shadow-xs"
                                    : "text-[#6B7280] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-white"
                                }`}
                              >
                                <span className="truncate">{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Theme Card */}
                {onSelectThemePreference && (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] p-3 space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#111111] dark:text-[#F5F5F7]">
                        <Monitor className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                        <span>{themeLabelText}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EFEFF4] dark:bg-[#1B1B23] p-1">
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
                              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold min-h-[34px] cursor-pointer transition-all whitespace-nowrap ${
                                active
                                  ? "bg-[#FFFFFF] dark:bg-[#2C2C38] text-[#111111] dark:text-[#FFFFFF] shadow-xs"
                                  : "text-[#6B7280] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-white"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Clean Navigation Rows */}
                {(siteLinks.length > 0 || onOpenBlog) && (
                  <div className="rounded-2xl border border-[#E5E5EA] dark:border-[#23232B] bg-[#F8F8FA] dark:bg-[#141419] divide-y divide-[#E5E5EA] dark:divide-[#23232B] overflow-hidden">
                    {siteLinks.slice(0, 1).map(({ key, label, Icon, onClick }) => (
                      <button
                        key={key}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={onClick}
                        className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#111111] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer min-h-[42px] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                          <span className="truncate">{label}</span>
                        </span>
                        <RowArrow className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </button>
                    ))}

                    {onOpenBlog && (
                      <div>
                        <div className="flex items-center">
                          <button
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => {
                              onClose();
                              onOpenBlog();
                            }}
                            className="flex-1 flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#111111] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer min-h-[42px] transition-colors"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <FileText className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                              <span className="truncate">{t.blog}</span>
                            </span>
                            {!onOpenBlogPost && (
                              <RowArrow className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                            )}
                          </button>

                          {onOpenBlogPost && (
                            <button
                              type="button"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={() => setBlogMenuOpen((prev) => !prev)}
                              aria-label={t.toggleBlogMenu}
                              aria-expanded={blogMenuOpen}
                              className="px-3 min-h-[42px] flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer transition-colors"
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
                          <div className="border-t border-[#E5E5EA] dark:border-[#23232B] bg-[#FFFFFF] dark:bg-[#101014] px-2 py-1.5 space-y-0.5 max-h-44 overflow-y-auto">
                            {BLOG_POSTS.map((post) => (
                              <button
                                key={post.slug}
                                type="button"
                                tabIndex={isOpen ? 0 : -1}
                                onClick={() => {
                                  onClose();
                                  onOpenBlogPost(post.slug);
                                }}
                                className="w-full text-start flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[#374151] dark:text-[#D4D4D8] hover:bg-[#F4F4F7] dark:hover:bg-[#1B1B23] cursor-pointer"
                              >
                                <span className="tabular-nums font-bold text-purple-600 dark:text-purple-400 shrink-0">
                                  {post.number}.
                                </span>
                                <span className="truncate">{post.title}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {siteLinks.slice(1).map(({ key, label, Icon, onClick }) => (
                      <button
                        key={key}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={onClick}
                        className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#111111] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer min-h-[42px] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                          <span className="truncate">{label}</span>
                        </span>
                        <RowArrow className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* VERY BOTTOM — LOG OUT */}
            {onLogout && (
              <div className="shrink-0 p-3.5 border-t border-[#EFEFF4] dark:border-[#1E1E26] bg-[#FFFFFF] dark:bg-[#0C0C0F]">
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLogoutConfirmOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-500/10 hover:bg-red-500/18 text-red-600 dark:text-red-400 border border-red-500/20 font-bold text-sm px-4 py-2.5 min-h-[44px] cursor-pointer transition-colors touch-manipulation whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{logoutLabel}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* LOGOUT CONFIRMATION DIALOG */}
      {logoutConfirmOpen && onLogout && (
        <div
          data-wameed-sidebar="true"
          dir={isRtl ? "rtl" : "ltr"}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="wameed-logout-confirm-title"
          onClick={() => setLogoutConfirmOpen(false)}
          className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/75 backdrop-blur-[2px] px-4 touch-manipulation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E5E5EA] dark:border-[#272730] bg-[#FFFFFF] dark:bg-[#141419] text-[#111111] dark:text-[#FFFFFF] p-6 text-center space-y-5 shadow-2xl"
          >
            <div className="mx-auto w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center pointer-events-none">
              <LogOut className="w-7 h-7" />
            </div>

            <p
              id="wameed-logout-confirm-title"
              className="text-base sm:text-lg font-bold leading-relaxed"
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
                className="rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm sm:text-base py-3 min-h-[46px] cursor-pointer touch-manipulation"
              >
                {t.confirmYes}
              </button>

              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="rounded-2xl border border-[#E5E5EA] dark:border-[#272730] bg-[#F4F4F7] dark:bg-[#1C1C24] font-bold text-sm sm:text-base py-3 min-h-[46px] cursor-pointer touch-manipulation"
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
