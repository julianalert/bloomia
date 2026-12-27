// The blog: Markdown posts in content/blog/posts/<slug>.md, pictures in public/blog/<slug>/.
// Everything here is read from disk with synchronous calls and never looks at the clock,
// so every page under /blog is built ahead of time and served as a file.
// How a post is written and published: content/blog/README.md.

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { Marked, type Tokens } from "marked";

const POSTS_DIR = path.join(process.cwd(), "content/blog/posts");

/** The address every canonical link, feed and structured data is written with. */
export const SITE_URL = "https://www.getbloomia.com";
export const SITE_NAME = "Bloomia";

/** Where the one call to action of a post leads: the free assessment. */
export const ASSESSMENT_PATH = "/assessment";

/** Every generated picture is landscape 3:2, written at this size (scripts/blog/generate-images.ts). */
export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 800;

const WORDS_PER_MINUTE = 230;

/** Cards on one page of /blog and of a category. */
export const POSTS_PER_PAGE = 12;

/** Who signs every post. There is no named author and no clinician on the team: never invent one. */
export const BLOG_AUTHOR = "Bloomia";

/**
 * The two standing lines of every post. The page prints them above the sources, so no
 * post can go out without them and no post needs to repeat them.
 */
export const MEDICAL_NOTE =
  "This article is general information, not medical advice. It cannot tell you what is causing your symptoms, and it is not a reason to start, stop or change a treatment. For that, talk to a doctor or another qualified clinician who knows your history.";
export const AUTHOR_NOTE =
  "It was written by Bloomia from the sources listed below. It was not written or reviewed by a clinician.";

// ── Categories ────────────────────────────────────────────────────────────

export interface BlogCategory {
  /** Used in the front matter (`category: sleep`) and in the address /blog/category/<slug>. */
  slug: string;
  name: string;
  /** One line shown at the top of the category page and used as its description. */
  blurb: string;
}

/** The topics of the blog, in the order they are shown. To add one, add a line here. */
export const CATEGORIES: BlogCategory[] = [
  {
    slug: "is-it-perimenopause",
    name: "Is it perimenopause?",
    blurb: "The questions that come first: your age, your periods, your tests, and what the word means.",
  },
  {
    slug: "mood-and-mind",
    name: "Mood and mind",
    blurb: "The short fuse, the new anxiety, the low days and the word that will not come.",
  },
  {
    slug: "sleep",
    name: "Sleep",
    blurb: "Waking at 3am, night sweats and tired days, and what you can try tonight.",
  },
  {
    slug: "body",
    name: "Body changes",
    blurb: "Hot flashes, periods that change, a racing heart, aching joints and a waist that moved.",
  },
  {
    slug: "options",
    name: "Your options",
    blurb: "Hormone therapy, other treatments and everyday changes, with what the guidelines say about each.",
  },
  {
    slug: "your-doctor",
    name: "With your doctor",
    blurb: "How to prepare for an appointment, what to ask, and how to be heard in ten minutes.",
  },
  {
    slug: "glossary",
    name: "Glossary",
    blurb: "The words you keep meeting, each explained once and plainly.",
  },
];

const FALLBACK_CATEGORY = "is-it-perimenopause";

export function getCategory(slug: string): BlogCategory | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

/** "Sleep" for `sleep`; the slug itself if the category is unknown. */
export function categoryName(slug: string): string {
  return getCategory(slug)?.name ?? slug;
}

// ── Types ─────────────────────────────────────────────────────────────────

/** The five post templates of content/blog/STYLE-GUIDE.md. */
export const FORMATS = ["symptom", "question", "how-to", "comparison", "glossary"] as const;
export type BlogFormat = (typeof FORMATS)[number];
/** The template of a post that names none. */
export const DEFAULT_FORMAT: BlogFormat = "symptom";

/** The house styles a picture can be generated in (scripts/blog/generate-images.ts). */
export const IMAGE_STYLES = ["scene", "still-life"] as const;
export type ImageStyle = (typeof IMAGE_STYLES)[number];

export interface BlogImage {
  src: string;
  alt: string;
  /** What the image model was asked for; kept so a picture can be redone. */
  prompt?: string;
  /** Which house style the prompt is completed with: `scene` or `still-life`. */
  style?: string;
}

export interface BlogFaq {
  q: string;
  a: string;
}

/** A page the post relies on, listed under "Sources". */
export interface BlogSource {
  /** The page's own title. */
  title: string;
  url: string;
  /** Who publishes it, e.g. "The Menopause Society" or "National Institute on Aging". */
  publisher: string;
  /** Optional: what the post takes from it. */
  note?: string;
}

export interface BlogPostMeta {
  slug: string;
  title: string;
  /** <title> when it should differ from the H1. */
  seoTitle?: string;
  /** Meta description, also the card excerpt. */
  description: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  updated?: string;
  /** A slug from CATEGORIES. */
  category: string;
  format: BlogFormat;
  /** Primary keyword the post targets. */
  keyword: string;
  hero?: BlogImage;
  images: BlogImage[];
  /** "In short" bullets under the opening. */
  summary: string[];
  faq: BlogFaq[];
  sources: BlogSource[];
  readingMinutes: number;
}

export interface TocItem {
  id: string;
  text: string;
}

export interface BlogPost extends BlogPostMeta {
  /** Rendered article body: the opening (before the first H2), then the sections. */
  htmlIntro: string;
  htmlBody: string;
  /** The `##` headings, for the table of contents. */
  toc: TocItem[];
}

// ── Reading files ─────────────────────────────────────────────────────────

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function postFiles(): string[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".md") && SLUG.test(f.slice(0, -3)))
    .sort();
}

function toIsoDate(value: unknown): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x) => typeof x === "string" && x.trim()).map(String) : [];
}

function image(value: unknown): BlogImage | undefined {
  const v = value as Partial<BlogImage> | undefined;
  if (!v || typeof v.src !== "string" || !v.src.startsWith("/")) return undefined;
  return {
    src: v.src,
    alt: String(v.alt ?? ""),
    prompt: v.prompt ? String(v.prompt) : undefined,
    style: v.style ? String(v.style) : undefined,
  };
}

/** Only https pages are shown as sources: the check refuses the rest before a post is pushed. */
function isHttps(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

interface ParsedFile {
  meta: BlogPostMeta;
  content: string;
}

// A file is parsed again only when it changes on disk: a page asks for the whole list
// several times, and a year of posts makes hundreds of pages.
const parsed = new Map<string, { stamp: string; value: ParsedFile }>();

function readPost(file: string): ParsedFile {
  const full = path.join(POSTS_DIR, file);
  const stat = fs.statSync(full);
  const stamp = `${stat.mtimeMs}:${stat.size}`;
  const hit = parsed.get(file);
  if (hit && hit.stamp === stamp) return hit.value;

  const { data, content } = matter(fs.readFileSync(full, "utf8"));
  const slug = file.replace(/\.md$/, "");
  const words = content.split(/\s+/).filter(Boolean).length;
  const category = String(data.category ?? "");

  const meta: BlogPostMeta = {
    slug,
    title: String(data.title ?? slug),
    seoTitle: data.seoTitle ? String(data.seoTitle) : undefined,
    description: String(data.description ?? ""),
    date: toIsoDate(data.date) ?? "1970-01-01",
    updated: toIsoDate(data.updated),
    category: getCategory(category) ? category : FALLBACK_CATEGORY,
    format: (FORMATS as readonly string[]).includes(data.format) ? (data.format as BlogFormat) : DEFAULT_FORMAT,
    keyword: String(data.keyword ?? ""),
    hero: image(data.hero),
    images: (Array.isArray(data.images) ? data.images : []).map(image).filter((x): x is BlogImage => Boolean(x)),
    summary: strings(data.summary),
    faq: (Array.isArray(data.faq) ? (data.faq as Partial<BlogFaq>[]) : [])
      .filter((x) => x?.q && x?.a)
      .map((x) => ({ q: String(x.q), a: String(x.a) })),
    sources: (Array.isArray(data.sources) ? (data.sources as Partial<BlogSource>[]) : [])
      .filter((x) => x?.url && x?.title && isHttps(String(x.url)))
      .map((x) => ({
        title: String(x.title),
        url: String(x.url),
        publisher: String(x.publisher ?? ""),
        note: x.note ? String(x.note) : undefined,
      })),
    readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  };
  const value = { meta, content };
  parsed.set(file, { stamp, value });
  return value;
}

/**
 * Every post, newest first. A post is live as soon as its file is on `main`: there is no
 * scheduling by date, because a page built ahead of time cannot look at the clock. The
 * check (scripts/blog/check.ts) refuses a date in the future.
 */
export function getAllPosts(): BlogPostMeta[] {
  return postFiles()
    .map((f) => readPost(f).meta)
    .sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : b.date.localeCompare(a.date)));
}

export function getPost(slug: string): BlogPost | null {
  if (!SLUG.test(slug)) return null;
  const file = `${slug}.md`;
  if (!postFiles().includes(file)) return null;
  const { meta, content } = readPost(file);
  return { ...meta, ...renderBody(content) };
}

export function getPostsByCategory(slug: string): BlogPostMeta[] {
  return getAllPosts().filter((p) => p.category === slug);
}

/** Every category with the number of posts in it, in the order of CATEGORIES. */
export function getCategories(): (BlogCategory & { count: number })[] {
  const counts = new Map<string, number>();
  for (const p of getAllPosts()) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return CATEGORIES.map((c) => ({ ...c, count: counts.get(c.slug) ?? 0 }));
}

export function paginate<T>(items: T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / POSTS_PER_PAGE));
  return { pageCount, items: items.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE) };
}

/** Same category first, then the most recent. */
export function getRelatedPosts(post: BlogPostMeta, limit = 3): BlogPostMeta[] {
  const others = getAllPosts().filter((p) => p.slug !== post.slug);
  const same = others.filter((p) => p.category === post.category);
  const rest = others.filter((p) => p.category !== post.category);
  return [...same, ...rest].slice(0, limit);
}

/** "March 14, 2027" from an ISO date, with no Date object and so no timezone drift. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return months[m - 1] ? `${months[m - 1]} ${d}, ${y}` : iso;
}

// ── Markdown ──────────────────────────────────────────────────────────────

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#?[a-z0-9]+;/gi, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Turns the entities marked emits ("won&#39;t") back into text, for the table of contents. */
function decodeEntities(value: string) {
  return value
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function figure(src: string, alt: string, caption?: string | null) {
  const local = src.startsWith("/blog/");
  const size = local ? ` width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}"` : "";
  return (
    `<figure class="blog-figure"><img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${size} loading="lazy" decoding="async" />` +
    (caption ? `<figcaption>${caption}</figcaption>` : "") +
    `</figure>`
  );
}

/** Where the opening ends: just before the first H2. */
const TOC_MARK = "<!--blog-toc-->";

function renderBody(markdown: string) {
  const toc: TocItem[] = [];
  const usedIds = new Set<string>();
  // The page has sections of its own with these ids.
  for (const id of ["faq", "sources", "keep-reading"]) usedIds.add(id);
  let h2Count = 0;

  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const text = this.parser.parseInline(tokens);
        let id = slugify(text) || `section-${usedIds.size + 1}`;
        while (usedIds.has(id)) id += "-2";
        usedIds.add(id);
        if (depth === 2) {
          h2Count++;
          toc.push({ id, text: decodeEntities(text.replace(/<[^>]+>/g, "")) });
        }
        // The page has the only <h1>; a stray "# " in a post becomes an <h2>.
        const level = Math.max(2, depth);
        const mark = depth === 2 && h2Count === 1 ? TOC_MARK : "";
        return `${mark}<h${level} id="${id}">${text}</h${level}>\n`;
      },
      paragraph({ tokens }: Tokens.Paragraph) {
        // An image on its own line becomes a figure (a <figure> cannot sit in a <p>).
        const meaningful = tokens.filter((t) => !(t.type === "text" && !t.raw.trim()));
        if (meaningful.length === 1 && meaningful[0].type === "image") {
          const img = meaningful[0] as Tokens.Image;
          return figure(img.href, img.text, img.title) + "\n";
        }
        return `<p>${this.parser.parseInline(tokens)}</p>\n`;
      },
      image({ href, title, text }: Tokens.Image) {
        return figure(href, text, title);
      },
      link({ href, title, tokens }: Tokens.Link) {
        const text = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href) && !/^https?:\/\/(www\.)?getbloomia\.com(\/|$)/.test(href);
        const t = title ? ` title="${escapeAttr(title)}"` : "";
        const rel = external ? ' target="_blank" rel="noopener"' : "";
        return `<a href="${escapeAttr(href)}"${t}${rel}>${text}</a>`;
      },
      table(token: Tokens.Table) {
        const head = token.header.map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`).join("");
        const body = token.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join("")}</tr>`)
          .join("\n");
        return `<div class="blog-table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
      },
      blockquote({ tokens }: Tokens.Blockquote) {
        return `<aside class="blog-callout">${this.parser.parse(tokens)}</aside>\n`;
      },
    },
  });

  const html = md.parse(markdown, { async: false }) as string;
  const [htmlIntro, htmlBody = ""] = html.includes(TOC_MARK) ? html.split(TOC_MARK) : ["", html];
  return { htmlIntro, htmlBody, toc };
}
