import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { BLOG_POSTS } from "../src/data/blogPosts.ts";
import {
  build404PageHtml,
  buildAboutPageHtml,
  buildBlogIndexHtml,
  buildBlogPostHtml,
  buildRobotsTxt,
  buildSitemapXml,
} from "../src/seo/prerenderPages.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

function writeFileEnsuringDir(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function main(): void {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`Expected Vite build output at ${DIST_DIR}, but directory does not exist.`);
  }

  writeFileEnsuringDir(path.join(DIST_DIR, "about", "index.html"), buildAboutPageHtml());
  writeFileEnsuringDir(path.join(DIST_DIR, "blog", "index.html"), buildBlogIndexHtml());

  for (const post of BLOG_POSTS) {
    writeFileEnsuringDir(
      path.join(DIST_DIR, "blog", post.slug, "index.html"),
      buildBlogPostHtml(post)
    );
  }

  writeFileEnsuringDir(path.join(DIST_DIR, "404.html"), build404PageHtml());

  const sitemapXml = buildSitemapXml();
  writeFileEnsuringDir(path.join(PUBLIC_DIR, "sitemap.xml"), sitemapXml);
  writeFileEnsuringDir(path.join(DIST_DIR, "sitemap.xml"), sitemapXml);

  const robotsTxt = buildRobotsTxt();
  writeFileEnsuringDir(path.join(PUBLIC_DIR, "robots.txt"), robotsTxt);
  writeFileEnsuringDir(path.join(DIST_DIR, "robots.txt"), robotsTxt);

  console.log(
    `[seo-prerender] Generated /about, /blog, ${BLOG_POSTS.length} blog post HTML pages, 404.html, sitemap.xml, and robots.txt.`
  );
}

main();
