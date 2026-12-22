import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";
import { BLOG_POSTS, BlogPost } from "../data/blogPosts";
import { Theme, ThemePreference } from "../hooks/useTheme";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { AdSenseBanner } from "./AdSenseBanner";

const POSTS_PER_PAGE = 6;
const TOTAL_PAGES = Math.ceil(BLOG_POSTS.length / POSTS_PER_PAGE);

interface LazyBlogCardProps {
  post: BlogPost;
  onSelect: (slug: string) => void;
  eager?: boolean;
}

const LazyBlogCard: React.FC<LazyBlogCardProps> = React.memo(
  ({ post, onSelect, eager = false }) => {
    const cardRef = useRef<HTMLElement | null>(null);
    const [isVisible, setIsVisible] = useState(
      () => eager || typeof IntersectionObserver === "undefined"
    );

    useEffect(() => {
      if (isVisible) return;
      const el = cardRef.current;
      if (!el) return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setIsVisible(true);
            observer.disconnect();
          }
        },
        { rootMargin: "120px" }
      );

      observer.observe(el);
      return () => observer.disconnect();
    }, [isVisible]);

    return (
      <article
        ref={cardRef}
        className="w-card rounded-3xl border hover:border-[#000000] dark:hover:border-[#FFFFFF] p-6 flex flex-col justify-between gap-5 min-h-[220px]"
      >
        {isVisible ? (
          <>
            <div className="space-y-3">
              {post.image && (
                <div className="w-surface overflow-hidden rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A]">
                  <img
                    src={post.image}
                    alt={post.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-40 object-cover block"
                  />
                </div>
              )}

              <div className="w-muted flex items-center gap-2 text-xs tabular-nums">
                <span className="font-semibold text-[#000000] dark:text-[#FFFFFF]">
                  Post {String(post.number).padStart(2, "0")}
                </span>
                <span aria-hidden="true">·</span>
                <span>{post.readTime}</span>
              </div>

              <h2 className="font-display text-xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-snug">
                <a
                  href={`/blog/${encodeURIComponent(post.slug)}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onSelect(post.slug);
                    }
                  }}
                  className="text-left hover:underline cursor-pointer"
                >
                  {post.title}
                </a>
              </h2>

              <p className="w-muted text-sm leading-relaxed line-clamp-3">
                {post.content.replace(/\*\*/g, "")}
              </p>
            </div>

            <a
              href={`/blog/${encodeURIComponent(post.slug)}`}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onSelect(post.slug);
                }
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#000000] dark:text-[#FFFFFF] hover:underline cursor-pointer w-fit py-1"
            >
              <span>Read full post</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
          </>
        ) : (
          <div className="space-y-3" aria-hidden="true">
            <div className="w-surface h-4 w-24 rounded" />
            <div className="w-surface h-6 w-3/4 rounded" />
            <div className="w-surface h-14 w-full rounded" />
          </div>
        )}
      </article>
    );
  }
);

interface BlogViewProps {
  theme?: Theme;
  themePreference?: ThemePreference;
  onToggleTheme?: () => void;
  selectedSlug: string | null;
  onSelectPost: (slug: string | null) => void;
  onBackHome: () => void;
}

export const BlogView: React.FC<BlogViewProps> = ({
  theme = "dark",
  themePreference = "auto",
  onToggleTheme,
  selectedSlug,
  onSelectPost,
  onBackHome,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const selectedPost: BlogPost | null = useMemo(
    () =>
      selectedSlug
        ? BLOG_POSTS.find((p) => p.slug === selectedSlug) ?? null
        : null,
    [selectedSlug]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setMobileMenuOpen(false);
  }, [selectedSlug, currentPage]);

  const currentIdx = selectedPost
    ? BLOG_POSTS.findIndex((p) => p.slug === selectedPost.slug)
    : -1;
  const prevPost = currentIdx > 0 ? BLOG_POSTS[currentIdx - 1] : null;
  const nextPost =
    currentIdx >= 0 && currentIdx < BLOG_POSTS.length - 1
      ? BLOG_POSTS[currentIdx + 1]
      : null;
  const relatedPosts =
    currentIdx >= 0
      ? [
          BLOG_POSTS[(currentIdx + 1) % BLOG_POSTS.length],
          BLOG_POSTS[(currentIdx + 2) % BLOG_POSTS.length],
        ]
      : [];

  const startIndex = (currentPage - 1) * POSTS_PER_PAGE;
  const paginatedPosts = useMemo(
    () => BLOG_POSTS.slice(startIndex, startIndex + POSTS_PER_PAGE),
    [startIndex]
  );
  const endIndex = Math.min(startIndex + POSTS_PER_PAGE, BLOG_POSTS.length);

  return (
    <div
      dir="ltr"
      className="w-surface min-h-[100dvh] w-full flex flex-col pt-safe pb-safe"
    >
      {/* Top Minimal Brand Bar */}
      <header className="w-header w-full border-b">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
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

            {selectedPost && (
              <a
                href="/blog"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onSelectPost(null);
                  }
                }}
                className="w-btn-secondary inline-flex items-center gap-1.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[38px] px-3"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Blog Menu</span>
              </a>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <ThemeToggleButton
                theme={theme}
                preference={themePreference}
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

      <main className="flex-1 w-full">
        {selectedSlug && !selectedPost ? (
          <div className="mx-auto max-w-2xl px-5 sm:px-8 py-20 text-center space-y-5">
            <h1 className="font-display text-5xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              404
            </h1>
            <p className="w-muted text-base leading-relaxed">
              This article does not exist or has been removed.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onSelectPost(null)}
                className="w-btn-secondary rounded-2xl px-5 py-3 text-sm font-semibold cursor-pointer"
              >
                All {BLOG_POSTS.length} Posts
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="w-btn-primary rounded-2xl px-5 py-3 text-sm font-bold cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        ) : selectedPost ? (
          /* Individual Blog Post Page */
          <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-6 pb-10 sm:pb-14">
            <div className="mb-8 max-w-4xl mx-auto">
              <AdSenseBanner
                key={`blog-post-header-${selectedPost.slug}`}
                placement="header"
              />
            </div>

            {/* Mobile Collapsible Blog Menu */}
            <div className="lg:hidden mb-6">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="w-card w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm font-semibold cursor-pointer min-h-[48px]"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                  <span>Blog Menu ({BLOG_POSTS.length} Posts)</span>
                </span>
                {mobileMenuOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF] shrink-0" />
                )}
              </button>

              {mobileMenuOpen && (
                <nav
                  aria-label="Blog menu"
                  className="w-card mt-2 rounded-2xl border p-2 space-y-1 max-h-80 overflow-y-auto"
                >
                  {BLOG_POSTS.map((post) => {
                    const isActive = post.slug === selectedPost.slug;
                    return (
                      <a
                        key={post.slug}
                        href={`/blog/${encodeURIComponent(post.slug)}`}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            onSelectPost(post.slug);
                          }
                        }}
                        className={`w-full text-left flex items-start gap-2.5 rounded-xl px-3 py-2 text-xs cursor-pointer ${
                          isActive
                            ? "w-btn-primary font-semibold"
                            : "w-surface text-[#000000] dark:text-[#FFFFFF]"
                        }`}
                      >
                        <span className="tabular-nums opacity-75 shrink-0">
                          {String(post.number).padStart(2, "0")}.
                        </span>
                        <span className="leading-snug">{post.title}</span>
                      </a>
                    );
                  })}
                </nav>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Article Content */}
              <article className="lg:col-span-8">
                <header className="space-y-4">
                  <div className="w-muted flex items-center gap-2 text-xs sm:text-sm font-medium tabular-nums">
                    <span className="text-[#000000] dark:text-[#FFFFFF] font-semibold">
                      Post {String(selectedPost.number).padStart(2, "0")} of{" "}
                      {BLOG_POSTS.length}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedPost.readTime}</span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.15]">
                    {selectedPost.title}
                  </h1>
                </header>

                {selectedPost.image && (
                  <div className="w-card mt-6 overflow-hidden rounded-2xl border">
                    <img
                      src={selectedPost.image}
                      alt={selectedPost.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-80 object-cover block"
                    />
                  </div>
                )}

                <hr className="w-divider my-8" />

                <div className="max-w-[65ch] space-y-5 text-base sm:text-lg text-[#000000] dark:text-[#FFFFFF] leading-[1.85]">
                  {(() => {
                    const blocks = selectedPost.content.split(/\n\n+/);
                    const midBlockIdx = Math.max(0, Math.floor(blocks.length / 2) - 1);
                    return blocks.map((block, idx) => {
                      const trimmed = block.trim();
                      let renderedNode: React.ReactNode;
                      if (
                        trimmed.startsWith("**") &&
                        trimmed.endsWith("**") &&
                        trimmed.length > 4 &&
                        !trimmed.slice(2, -2).includes("**") &&
                        !trimmed.includes("\n")
                      ) {
                        renderedNode = (
                          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF] pt-3">
                            {trimmed.slice(2, -2)}
                          </h2>
                        );
                      } else {
                        const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
                        renderedNode = (
                          <p className="whitespace-pre-line">
                            {parts.map((part, pIdx) =>
                              part.startsWith("**") &&
                              part.endsWith("**") &&
                              part.length > 4 ? (
                                <strong key={pIdx} className="font-bold">
                                  {part.slice(2, -2)}
                                </strong>
                              ) : (
                                <React.Fragment key={pIdx}>{part}</React.Fragment>
                              )
                            )}
                          </p>
                        );
                      }

                      return (
                        <React.Fragment key={idx}>
                          {renderedNode}
                          {idx === midBlockIdx && (
                            <div className="py-3">
                              <AdSenseBanner
                                key={`blog-mid-${selectedPost.slug}`}
                                placement="in-article"
                              />
                            </div>
                          )}
                        </React.Fragment>
                      );
                    });
                  })()}
                </div>

                <hr className="w-divider my-10" />

                {/* Previous / Next Post Navigation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {prevPost ? (
                    <a
                      href={`/blog/${encodeURIComponent(prevPost.slug)}`}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onSelectPost(prevPost.slug);
                        }
                      }}
                      className="w-card rounded-2xl border hover:border-[#000000] dark:hover:border-[#FFFFFF] p-4 text-left cursor-pointer space-y-1.5 block"
                    >
                      <div className="w-muted inline-flex items-center gap-1.5 text-xs font-medium">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Previous Post</span>
                      </div>
                      <div className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] line-clamp-2">
                        {prevPost.title}
                      </div>
                    </a>
                  ) : (
                    <div />
                  )}

                  {nextPost && (
                    <a
                      href={`/blog/${encodeURIComponent(nextPost.slug)}`}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onSelectPost(nextPost.slug);
                        }
                      }}
                      className="w-card rounded-2xl border hover:border-[#000000] dark:hover:border-[#FFFFFF] p-4 text-left sm:text-right cursor-pointer space-y-1.5 block"
                    >
                      <div className="w-muted inline-flex items-center gap-1.5 text-xs font-medium sm:justify-end w-full">
                        <span>Next Post</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] line-clamp-2">
                        {nextPost.title}
                      </div>
                    </a>
                  )}
                </div>

                {/* Related Articles (2 other articles) */}
                {relatedPosts.length > 0 && (
                  <section aria-labelledby="blog-related-articles-heading" className="mt-8 space-y-4">
                    <h2
                      id="blog-related-articles-heading"
                      className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#FFFFFF]"
                    >
                      Related Articles
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {relatedPosts.map((rel) => (
                        <a
                          key={rel.slug}
                          href={`/blog/${encodeURIComponent(rel.slug)}`}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              onSelectPost(rel.slug);
                            }
                          }}
                          className="w-card rounded-2xl border hover:border-[#000000] dark:hover:border-[#FFFFFF] p-4 text-left cursor-pointer space-y-1.5 block"
                        >
                          <div className="w-muted text-xs font-medium tabular-nums">
                            Post {String(rel.number).padStart(2, "0")} · {rel.readTime}
                          </div>
                          <div className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] line-clamp-2">
                            {rel.title}
                          </div>
                        </a>
                      ))}
                    </div>
                  </section>
                )}

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="/"
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onBackHome();
                      }
                    }}
                    className="w-btn-primary inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold text-base px-7 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
                  >
                    <span>Chat with Vexsa AI Now</span>
                    <ArrowRight className="w-5 h-5 shrink-0" />
                  </a>

                  <a
                    href="/blog"
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onSelectPost(null);
                      }
                    }}
                    className="w-btn-secondary inline-flex items-center justify-center gap-2 rounded-2xl font-semibold text-sm sm:text-base px-6 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
                  >
                    <span>All {BLOG_POSTS.length} Posts</span>
                  </a>
                </div>
              </article>

              {/* Desktop Blog Menu */}
              <aside className="hidden lg:block lg:col-span-4">
                <nav
                  aria-label="Blog menu"
                  className="w-card rounded-3xl border p-5 space-y-3"
                >
                  <div className="w-divider flex items-center justify-between border-b pb-3">
                    <h2 className="font-display text-base font-bold text-[#000000] dark:text-[#FFFFFF]">
                      Blog Menu
                    </h2>
                    <span className="w-muted text-xs tabular-nums">
                      {BLOG_POSTS.length} Posts
                    </span>
                  </div>

                  <div className="space-y-1 max-h-[62vh] overflow-y-auto pr-1">
                    {BLOG_POSTS.map((post) => {
                      const isActive = post.slug === selectedPost.slug;
                      return (
                        <a
                          key={post.slug}
                          href={`/blog/${encodeURIComponent(post.slug)}`}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              onSelectPost(post.slug);
                            }
                          }}
                          className={`w-full text-left flex items-start gap-2.5 rounded-xl px-3 py-2 text-xs cursor-pointer ${
                            isActive
                              ? "w-btn-primary font-semibold"
                              : "w-surface text-[#000000] dark:text-[#FFFFFF]"
                          }`}
                        >
                          <span className="tabular-nums opacity-75 shrink-0">
                            {String(post.number).padStart(2, "0")}.
                          </span>
                          <span className="leading-snug">{post.title}</span>
                        </a>
                      );
                    })}
                  </div>
                </nav>
              </aside>
            </div>
          </div>
        ) : (
          /* Blog Index / Paginated Directory (6 posts per page) */
          <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-6 pb-12 sm:pb-16">
            <div className="mb-8 max-w-4xl mx-auto">
              <AdSenseBanner
                key={`blog-index-header-p${currentPage}`}
                placement="header"
              />
            </div>

            <header className="space-y-3 mb-10 sm:mb-12">
              <p className="w-muted text-sm font-semibold">
                Welcome to Vexsa AI
              </p>
              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] text-balance leading-[1.1]">
                Vexsa AI Blog
              </h1>
              <p className="w-muted text-base sm:text-lg max-w-2xl leading-relaxed">
                Ask Vexsa AI anything. Explore all {BLOG_POSTS.length}{" "}
                step-by-step guides on English, study skills, career &amp; money,
                AI prompts, healthy habits, and everyday life.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginatedPosts.map((post, idx) => (
                <LazyBlogCard
                  key={post.slug}
                  post={post}
                  onSelect={(slug) => onSelectPost(slug)}
                  eager={idx < 3}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            {TOTAL_PAGES > 1 && (
              <nav
                aria-label="Blog pagination"
                className="w-divider mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t pt-6"
              >
                <p className="w-muted text-xs sm:text-sm tabular-nums">
                  Showing {startIndex + 1}–{endIndex} of {BLOG_POSTS.length} posts
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="w-btn-secondary inline-flex items-center gap-1 rounded-xl disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm font-semibold px-3.5 py-2 min-h-[42px] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).map(
                    (pageNum) => {
                      const isCurrent = pageNum === currentPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          aria-label={`Page ${pageNum}`}
                          aria-current={isCurrent ? "page" : undefined}
                          className={`min-w-[42px] min-h-[42px] rounded-xl text-xs sm:text-sm font-bold tabular-nums cursor-pointer ${
                            isCurrent ? "w-btn-primary" : "w-btn-secondary"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    }
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(TOTAL_PAGES, p + 1))
                    }
                    disabled={currentPage === TOTAL_PAGES}
                    aria-label="Next page"
                    className="w-btn-secondary inline-flex items-center gap-1 rounded-xl disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm font-semibold px-3.5 py-2 min-h-[42px] cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </nav>
            )}

            <div className="mt-10 pt-2 flex justify-center sm:justify-start">
              <button
                type="button"
                onClick={onBackHome}
                className="w-btn-primary inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold text-base px-7 py-3.5 min-h-[52px] cursor-pointer whitespace-nowrap"
              >
                <span>Chat with Vexsa AI Now</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            </div>
          </div>
        )}

        {!(selectedSlug && !selectedPost) && (
          <div className="mx-auto max-w-4xl px-5 sm:px-8 pb-8">
            <AdSenseBanner
              key={`blog-footer-${selectedPost?.slug ?? `p${currentPage}`}`}
              placement="footer"
            />
          </div>
        )}
      </main>

      <footer className="w-divider border-t py-6 px-5 sm:px-8">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs w-muted">
          <span>Vexsa AI — Helpful Guides &amp; Smart Assistant</span>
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
