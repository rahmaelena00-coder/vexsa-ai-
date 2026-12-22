import { BLOG_POSTS, type BlogPost } from "../data/blogPosts.ts";

export const SITE_ORIGIN = "https://www.vexsaai.com";
export const SITE_NAME = "Vexsa AI";
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/vexsa-icon.png`;
export const SITEMAP_LASTMOD = "2026-12-22";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildMetaDescription(rawText: string, fallback: string): string {
  const cleaned = rawText
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 156) return cleaned;
  const sliced = cleaned.slice(0, 155);
  const lastSpace = sliced.lastIndexOf(" ");
  const trimmed = lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[.,;:!?-]+$/, "")}...`;
}

function renderInlineBold(text: string): string {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts
    .map((part) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }
      return escapeHtml(part).replace(/\n/g, "<br />");
    })
    .join("");
}

export function renderArticleContentHtml(content: string): string {
  const blocks = content.split(/\n\n+/);
  return blocks
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return "";
      if (
        trimmed.startsWith("**") &&
        trimmed.endsWith("**") &&
        trimmed.length > 4 &&
        !trimmed.slice(2, -2).includes("**") &&
        !trimmed.includes("\n")
      ) {
        return `<h2>${escapeHtml(trimmed.slice(2, -2))}</h2>`;
      }
      return `<p>${renderInlineBold(trimmed)}</p>`;
    })
    .filter(Boolean)
    .join("\n          ");
}

export function getRelatedBlogPosts(currentIndex: number): [BlogPost, BlogPost] {
  const total = BLOG_POSTS.length;
  const first = BLOG_POSTS[(currentIndex + 1) % total];
  const second = BLOG_POSTS[(currentIndex + 2) % total];
  return [first, second];
}

interface PageShellOptions {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType?: "website" | "article";
  robots?: string;
  jsonLd?: unknown;
  activeNav?: "blog" | "about" | "none";
  bodyHtml: string;
}

function renderPageShell({
  title,
  description,
  canonicalUrl,
  ogType = "website",
  robots = "index, follow",
  jsonLd,
  activeNav = "none",
  bodyHtml,
}: PageShellOptions): string {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeRobots = escapeHtml(robots);

  return `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta name="mitgo-verification" content="d06f5ebb-ae48-441b-a598-5829429f62dc" />
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="robots" content="${safeRobots}" />
    <meta name="google-adsense-account" content="ca-pub-5219542712493546" />
    <script
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5219542712493546"
      crossorigin="anonymous"
    ></script>
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="canonical" href="${safeCanonical}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta property="og:image" content="${DEFAULT_OG_IMAGE}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${DEFAULT_OG_IMAGE}" />
    <meta name="theme-color" content="#000000" />
    <script>
      (function () {
        try {
          var pref = localStorage.getItem("vexsa_theme_preference_v1") || "auto";
          var isDark =
            pref === "dark" ||
            (pref !== "light" &&
              typeof window.matchMedia === "function" &&
              window.matchMedia("(prefers-color-scheme: dark)").matches);
          var root = document.documentElement;
          root.classList.toggle("dark", isDark);
          root.classList.toggle("light", !isDark);
          root.style.colorScheme = isDark ? "dark" : "light";
          var meta = document.querySelector('meta[name="theme-color"]');
          if (meta) meta.setAttribute("content", isDark ? "#000000" : "#FFFFFF");
        } catch (e) {}
      })();
    </script>
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
    <link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512.png" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="icon" href="/favicon.ico" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />${
      jsonLd
        ? `\n    <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`
        : ""
    }
    <style>
      :root {
        --font-display: 'Cairo', system-ui, -apple-system, sans-serif;
        --font-body: 'IBM Plex Sans Arabic', 'Cairo', system-ui, -apple-system, sans-serif;
        color-scheme: dark;
        --bg: #000000;
        --text: #FFFFFF;
        --muted: #A3A3A3;
        --card: #141414;
        --card-alt: #222222;
        --border: #2A2A2A;
        --btn-bg: #FFFFFF;
        --btn-hover: #E5E5E5;
        --btn-text: #000000;
      }
      :root.light {
        color-scheme: light;
        --bg: #FFFFFF;
        --text: #000000;
        --muted: #525252;
        --card: #F5F5F5;
        --card-alt: #EBEBEB;
        --border: #E5E5E5;
        --btn-bg: #000000;
        --btn-hover: #262626;
        --btn-text: #FFFFFF;
      }
      @media (prefers-color-scheme: light) {
        :root:not(.dark) {
          color-scheme: light;
          --bg: #FFFFFF;
          --text: #000000;
          --muted: #525252;
          --card: #F5F5F5;
          --card-alt: #EBEBEB;
          --border: #E5E5E5;
          --btn-bg: #000000;
          --btn-hover: #262626;
          --btn-text: #FFFFFF;
        }
      }
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background-color: var(--bg);
        color: var(--text);
        font-family: var(--font-body);
        line-height: 1.6;
        -webkit-font-smoothing: antialiased;
      }
      a { color: inherit; }
      .page-wrap {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }
      .site-header {
        background-color: var(--bg);
        border-bottom: 1px solid var(--border);
      }
      .header-inner {
        max-width: 72rem;
        margin: 0 auto;
        padding: 0 1.25rem;
        height: 4rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .brand-link {
        display: inline-flex;
        align-items: center;
        gap: 0.625rem;
        text-decoration: none;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .brand-avatar {
        width: 2.25rem;
        height: 2.25rem;
        border-radius: 9999px;
        overflow: hidden;
        background: #000000;
        border: 1px solid rgba(168, 85, 247, 0.35);
        display: inline-flex;
        flex-shrink: 0;
      }
      .brand-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .brand-name {
        font-family: var(--font-display);
        font-size: 1.2rem;
        font-weight: 800;
        letter-spacing: 0.01em;
      }
      .nav-links {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .nav-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.35rem;
        padding: 0 0.95rem;
        border-radius: 9999px;
        font-size: 0.875rem;
        font-weight: 600;
        text-decoration: none;
        background-color: var(--card);
        border: 1px solid var(--border);
        white-space: nowrap;
        transition: background-color 150ms ease, border-color 150ms ease;
      }
      .nav-pill:hover { background-color: var(--card-alt); }
      .nav-pill.active {
        background-color: var(--btn-bg);
        color: var(--btn-text);
        border-color: var(--btn-bg);
      }
      .btn-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-height: 3.1rem;
        padding: 0.75rem 1.5rem;
        border-radius: 1rem;
        background-color: var(--btn-bg);
        color: var(--btn-text);
        border: 1px solid var(--btn-bg);
        font-weight: 700;
        font-size: 0.95rem;
        text-decoration: none;
      }
      .btn-primary:hover { background-color: var(--btn-hover); border-color: var(--btn-hover); }
      .btn-secondary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-height: 3.1rem;
        padding: 0.75rem 1.35rem;
        border-radius: 1rem;
        background-color: var(--card);
        color: var(--text);
        border: 1px solid var(--border);
        font-weight: 600;
        font-size: 0.95rem;
        text-decoration: none;
      }
      .btn-secondary:hover { background-color: var(--card-alt); }
      main.site-main {
        flex: 1;
        width: 100%;
      }
      .container {
        max-width: 72rem;
        margin: 0 auto;
        padding: 2.5rem 1.25rem 3.5rem;
      }
      .container-narrow {
        max-width: 52rem;
        margin: 0 auto;
        padding: 2.5rem 1.25rem 3.5rem;
      }
      .muted { color: var(--muted); }
      .eyebrow {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--muted);
        margin: 0 0 0.5rem;
      }
      h1 {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3.25rem);
        font-weight: 800;
        line-height: 1.15;
        letter-spacing: -0.02em;
        margin: 0 0 1rem;
      }
      .lead {
        font-size: 1.1rem;
        color: var(--muted);
        max-width: 65ch;
        margin: 0;
        line-height: 1.75;
      }
      hr.divider {
        border: 0;
        border-top: 1px solid var(--border);
        margin: 2rem 0;
      }
      .cards-grid {
        display: grid;
        grid-template-columns: repeat(1, minmax(0, 1fr));
        gap: 1.25rem;
        margin-top: 2rem;
      }
      @media (min-width: 768px) {
        .cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (min-width: 1024px) {
        .cards-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      .related-grid {
        display: grid;
        grid-template-columns: repeat(1, minmax(0, 1fr));
        gap: 1rem;
        margin-top: 1rem;
      }
      @media (min-width: 640px) {
        .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .card {
        background-color: var(--card);
        border: 1px solid var(--border);
        border-radius: 1.25rem;
        padding: 1.35rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 1rem;
        transition: border-color 150ms ease;
      }
      .card:hover { border-color: var(--text); }
      .card-meta {
        font-size: 0.78rem;
        color: var(--muted);
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin-bottom: 0.5rem;
      }
      .card-meta strong { color: var(--text); }
      .card h2, .card h3 {
        font-family: var(--font-display);
        font-size: 1.2rem;
        font-weight: 700;
        line-height: 1.35;
        margin: 0 0 0.65rem;
      }
      .card h2 a, .card h3 a { text-decoration: none; }
      .card h2 a:hover, .card h3 a:hover { text-decoration: underline; }
      .card-excerpt {
        color: var(--muted);
        font-size: 0.92rem;
        line-height: 1.65;
        margin: 0;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .read-more {
        font-size: 0.9rem;
        font-weight: 700;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        width: fit-content;
      }
      .read-more:hover { text-decoration: underline; }
      .article-layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 2.5rem;
        align-items: start;
      }
      @media (min-width: 1024px) {
        .article-layout { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
      }
      .prose {
        max-width: 65ch;
        font-size: 1.07rem;
        line-height: 1.85;
      }
      .prose h2 {
        font-family: var(--font-display);
        font-size: 1.45rem;
        font-weight: 700;
        line-height: 1.35;
        margin: 1.85rem 0 0.75rem;
      }
      .prose p { margin: 0 0 1.25rem; }
      .sidebar-card {
        background-color: var(--card);
        border: 1px solid var(--border);
        border-radius: 1.25rem;
        padding: 1.25rem;
      }
      .sidebar-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 0.75rem;
        margin-bottom: 0.75rem;
        border-bottom: 1px solid var(--border);
      }
      .sidebar-head h2 {
        font-family: var(--font-display);
        font-size: 1rem;
        margin: 0;
      }
      .sidebar-list {
        list-style: none;
        margin: 0;
        padding: 0;
        max-height: 60vh;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .sidebar-list a {
        display: flex;
        gap: 0.5rem;
        padding: 0.5rem 0.65rem;
        border-radius: 0.65rem;
        font-size: 0.82rem;
        line-height: 1.4;
        text-decoration: none;
      }
      .sidebar-list a:hover { background-color: var(--card-alt); }
      .sidebar-list a.current {
        background-color: var(--btn-bg);
        color: var(--btn-text);
        font-weight: 700;
      }
      .cta-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-top: 2rem;
      }
      .capabilities-list {
        list-style: none;
        margin: 1.25rem 0 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }
      .capabilities-list li {
        background-color: var(--card);
        border: 1px solid var(--border);
        border-radius: 1rem;
        padding: 1rem 1.25rem;
        display: flex;
        gap: 1rem;
        align-items: flex-start;
      }
      .cap-num {
        font-weight: 800;
        font-size: 0.9rem;
        flex-shrink: 0;
      }
      .site-footer {
        border-top: 1px solid var(--border);
        padding: 1.5rem 1.25rem;
        font-size: 0.8rem;
        color: var(--muted);
      }
      .footer-inner {
        max-width: 72rem;
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .footer-links {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
      }
      .footer-links a {
        text-decoration: none;
        font-weight: 600;
      }
      .footer-links a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <div class="page-wrap">
      <header class="site-header">
        <div class="header-inner">
          <a href="/" class="brand-link">
            <span class="brand-avatar">
              <img src="/pwa-192x192.png" alt="Vexsa AI" />
            </span>
            <span class="brand-name">Vexsa AI</span>
          </a>
          <nav class="nav-links" aria-label="Primary navigation">
            <a href="/" class="nav-pill">Home</a>
            <a href="/blog" class="nav-pill${activeNav === "blog" ? " active" : ""}">Blog</a>
            <a href="/about" class="nav-pill${activeNav === "about" ? " active" : ""}">About</a>
          </nav>
        </div>
      </header>
      <main class="site-main">
${bodyHtml}
      </main>
      <footer class="site-footer">
        <div class="footer-inner">
          <span>Vexsa AI — Helpful Guides &amp; Smart Assistant</span>
          <div class="footer-links">
            <a href="/">Home</a>
            <a href="/blog">Blog</a>
            <a href="/about">About Us</a>
          </div>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

export function buildAboutPageHtml(): string {
  const canonicalUrl = `${SITE_ORIGIN}/about`;
  const title = "About Vexsa AI — Your Smart Friend & AI Assistant";
  const description =
    "Learn about Vexsa AI, your smart friend app and 24/7 AI assistant for studying, brainstorming ideas, writing, and friendly everyday conversations.";
  const capabilities = [
    "Studying and explaining lessons in an easy way",
    "If you are confused about a decision, Vexsa AI will think with you",
    "If you are bored, Vexsa AI will joke with you and tell you stories",
    "If you need an idea for a project, a post, or a video, Vexsa AI will give you ideas",
  ];

  const bodyHtml = `        <article class="container-narrow">
          <p class="eyebrow">Welcome to Vexsa AI</p>
          <h1>About Us</h1>
          <p class="lead" style="color: var(--text); font-weight: 600;">
            Welcome to Vexsa AI. Vexsa AI is your smart friend app.
          </p>
          <p class="lead" style="margin-top: 1rem;">
            Inside Vexsa AI, you get an AI assistant who talks to you in a friendly and simple way, and understands you without judging you.
          </p>

          <hr class="divider" />

          <section aria-labelledby="vexsa-help-heading">
            <h2 id="vexsa-help-heading" style="font-family: var(--font-display); font-size: 1.75rem; font-weight: 700; margin: 0;">
              What can Vexsa AI help you with?
            </h2>
            <ul class="capabilities-list">
              ${capabilities
                .map(
                  (item, idx) => `<li>
                <span class="cap-num">0${idx + 1}</span>
                <span>${escapeHtml(item)}</span>
              </li>`
                )
                .join("\n              ")}
            </ul>
          </section>

          <hr class="divider" />

          <section class="prose">
            <p class="muted">
              Vexsa AI is available 24 hours a day, never sleeps, and never gets bored of your questions.
            </p>
            <p style="font-family: var(--font-display); font-size: 1.35rem; font-weight: 700;">
              Welcome to Vexsa AI.
            </p>
          </section>

          <div class="cta-row">
            <a href="/" class="btn-primary">Chat with Vexsa AI Now &rarr;</a>
            <a href="/blog" class="btn-secondary">Read the Vexsa AI Blog</a>
          </div>
        </article>`;

  return renderPageShell({
    title,
    description,
    canonicalUrl,
    ogType: "website",
    activeNav: "about",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: title,
      description,
      url: canonicalUrl,
      isPartOf: {
        "@type": "WebSite",
        name: SITE_NAME,
        url: SITE_ORIGIN,
      },
    },
    bodyHtml,
  });
}

export function buildBlogIndexHtml(): string {
  const canonicalUrl = `${SITE_ORIGIN}/blog`;
  const title = "Vexsa AI Blog — 30 Practical Guides on English, Study & AI";
  const description = `Explore all ${BLOG_POSTS.length} step-by-step guides on Vexsa AI Blog covering English, study plans, job interviews, career, AI prompts, and daily habits.`;

  const cardsHtml = BLOG_POSTS.map((post) => {
    const postUrl = `/blog/${encodeURIComponent(post.slug)}`;
    const excerpt = buildMetaDescription(post.content, post.title);
    const num = String(post.number).padStart(2, "0");
    return `            <article class="card">
              <div>
                <div class="card-meta">
                  <strong>Post ${num}</strong>
                  <span aria-hidden="true">&middot;</span>
                  <span>${escapeHtml(post.readTime)}</span>
                </div>
                <h2><a href="${postUrl}">${escapeHtml(post.title)}</a></h2>
                <p class="card-excerpt">${escapeHtml(excerpt)}</p>
              </div>
              <a href="${postUrl}" class="read-more">Read full post &rarr;</a>
            </article>`;
  }).join("\n");

  const bodyHtml = `        <div class="container">
          <header>
            <p class="eyebrow">Welcome to Vexsa AI</p>
            <h1>Vexsa AI Blog</h1>
            <p class="lead">
              Ask Vexsa AI anything. Explore all ${BLOG_POSTS.length} step-by-step guides on English, study skills, career &amp; money, AI prompts, healthy habits, and everyday life.
            </p>
          </header>

          <section aria-label="All blog articles" class="cards-grid">
${cardsHtml}
          </section>

          <div class="cta-row">
            <a href="/" class="btn-primary">Chat with Vexsa AI Now &rarr;</a>
            <a href="/about" class="btn-secondary">About Vexsa AI</a>
          </div>
        </div>`;

  return renderPageShell({
    title,
    description,
    canonicalUrl,
    ogType: "website",
    activeNav: "blog",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Vexsa AI Blog",
      description,
      url: canonicalUrl,
      blogPost: BLOG_POSTS.map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: `${SITE_ORIGIN}/blog/${encodeURIComponent(post.slug)}`,
      })),
    },
    bodyHtml,
  });
}

export function buildBlogPostHtml(post: BlogPost): string {
  const index = BLOG_POSTS.findIndex((p) => p.slug === post.slug);
  const safeIdx = index >= 0 ? index : 0;
  const canonicalUrl = `${SITE_ORIGIN}/blog/${encodeURIComponent(post.slug)}`;
  const title = `${post.title} — Vexsa AI Blog`;
  const description = buildMetaDescription(
    post.content,
    `Read "${post.title}" step-by-step guide on Vexsa AI Blog.`
  );
  const related = getRelatedBlogPosts(safeIdx);
  const articleBodyHtml = renderArticleContentHtml(post.content);

  const sidebarItemsHtml = BLOG_POSTS.map((item) => {
    const isCurrent = item.slug === post.slug;
    const itemUrl = `/blog/${encodeURIComponent(item.slug)}`;
    return `                <li>
                  <a href="${itemUrl}"${isCurrent ? ' class="current" aria-current="page"' : ""}>
                    <span>${String(item.number).padStart(2, "0")}.</span>
                    <span>${escapeHtml(item.title)}</span>
                  </a>
                </li>`;
  }).join("\n");

  const relatedCardsHtml = related
    .map((rel) => {
      const relUrl = `/blog/${encodeURIComponent(rel.slug)}`;
      const relExcerpt = buildMetaDescription(rel.content, rel.title);
      return `                <article class="card">
                  <div>
                    <div class="card-meta">
                      <strong>Post ${String(rel.number).padStart(2, "0")}</strong>
                      <span aria-hidden="true">&middot;</span>
                      <span>${escapeHtml(rel.readTime)}</span>
                    </div>
                    <h3><a href="${relUrl}">${escapeHtml(rel.title)}</a></h3>
                    <p class="card-excerpt">${escapeHtml(relExcerpt)}</p>
                  </div>
                  <a href="${relUrl}" class="read-more">Read article &rarr;</a>
                </article>`;
    })
    .join("\n");

  const bodyHtml = `        <div class="container">
          <div style="margin-bottom: 1.5rem;">
            <a href="/blog" class="nav-pill">&larr; All ${BLOG_POSTS.length} Blog Posts</a>
          </div>

          <div class="article-layout">
            <article>
              <header>
                <div class="card-meta" style="font-size: 0.85rem;">
                  <strong>Post ${String(post.number).padStart(2, "0")} of ${BLOG_POSTS.length}</strong>
                  <span aria-hidden="true">&middot;</span>
                  <span>${escapeHtml(post.readTime)}</span>
                </div>
                <h1>${escapeHtml(post.title)}</h1>
              </header>

              <hr class="divider" />

              <div class="prose">
          ${articleBodyHtml}
              </div>

              <hr class="divider" />

              <section aria-labelledby="related-articles-heading">
                <h2 id="related-articles-heading" style="font-family: var(--font-display); font-size: 1.45rem; font-weight: 800; margin: 0;">
                  Related Articles
                </h2>
                <div class="related-grid">
${relatedCardsHtml}
                </div>
              </section>

              <div class="cta-row">
                <a href="/" class="btn-primary">Chat with Vexsa AI Now &rarr;</a>
                <a href="/blog" class="btn-secondary">Browse All ${BLOG_POSTS.length} Posts</a>
              </div>
            </article>

            <aside aria-label="Blog menu">
              <nav class="sidebar-card" aria-label="All blog articles">
                <div class="sidebar-head">
                  <h2>Blog Menu</h2>
                  <span class="muted" style="font-size: 0.78rem;">${BLOG_POSTS.length} Posts</span>
                </div>
                <ul class="sidebar-list">
${sidebarItemsHtml}
                </ul>
              </nav>
            </aside>
          </div>
        </div>`;

  return renderPageShell({
    title,
    description,
    canonicalUrl,
    ogType: "article",
    activeNav: "blog",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description,
      url: canonicalUrl,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl,
      },
      image: post.image || DEFAULT_OG_IMAGE,
      author: {
        "@type": "Organization",
        name: SITE_NAME,
        url: SITE_ORIGIN,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        logo: {
          "@type": "ImageObject",
          url: DEFAULT_OG_IMAGE,
        },
      },
    },
    bodyHtml,
  });
}

export function build404PageHtml(): string {
  const bodyHtml = `        <section class="container-narrow" style="text-align: center; padding-top: 5rem; padding-bottom: 5rem;">
          <h1 style="font-size: clamp(3rem, 8vw, 4.5rem); margin-bottom: 0.75rem;">404</h1>
          <p class="lead" style="margin: 0 auto 2rem;">
            The page you requested could not be found.
          </p>
          <div class="cta-row" style="justify-content: center;">
            <a href="/" class="btn-primary">Go to Vexsa AI</a>
            <a href="/blog" class="btn-secondary">Visit Blog</a>
          </div>
        </section>`;

  return renderPageShell({
    title: "404 - Page Not Found | Vexsa AI",
    description: "The requested page could not be found on Vexsa AI.",
    canonicalUrl: `${SITE_ORIGIN}/404`,
    robots: "noindex, nofollow",
    activeNav: "none",
    bodyHtml,
  });
}

export function buildSitemapXml(): string {
  const urls: Array<{ loc: string; priority: string; changefreq: string }> = [
    { loc: `${SITE_ORIGIN}/`, priority: "1.0", changefreq: "weekly" },
    { loc: `${SITE_ORIGIN}/about`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_ORIGIN}/blog`, priority: "0.9", changefreq: "weekly" },
    ...BLOG_POSTS.map((post) => ({
      loc: `${SITE_ORIGIN}/blog/${encodeURIComponent(post.slug)}`,
      priority: "0.8",
      changefreq: "weekly",
    })),
  ];

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export function buildRobotsTxt(): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin-haya
Disallow: /api/

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
}
