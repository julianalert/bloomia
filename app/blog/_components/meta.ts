import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/blog";

export const BLOG_TITLE = "Perimenopause and menopause, in plain words";
export const BLOG_DESCRIPTION =
  "Plain answers about perimenopause and menopause: how it feels, what is known about why, and what you can do this week. Every article lists its sources.";
export const RSS_PATH = "/blog/rss.xml";
export const RSS_TITLE = "Bloomia blog";

/** The picture a list page is shared with (a post is shared with its own hero). */
export const SHARE_IMAGE = { url: `${SITE_URL}/bloomia.webp`, width: 1536, height: 1024, alt: "A woman smiling in the morning light" };

/** Metadata for a list page of the blog: title, canonical address, sharing tags and the link to the feed. */
export function listMetadata(args: { title: string; description: string; path: string; index?: boolean }): Metadata {
  const url = `${SITE_URL}${args.path}`;
  const shared = `${args.title} | ${SITE_NAME}`;
  return {
    title: shared,
    description: args.description,
    alternates: {
      canonical: url,
      types: { "application/rss+xml": [{ url: `${SITE_URL}${RSS_PATH}`, title: RSS_TITLE }] },
    },
    robots: args.index === false ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url,
      title: shared,
      description: args.description,
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title: shared, description: args.description, images: [SHARE_IMAGE] },
  };
}

/** The page number in an address: a whole number from 2 to the last page, written plainly ("2", not "02"). */
export function pageNumber(raw: string, pageCount: number): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 2 && n <= pageCount && String(n) === raw ? n : null;
}
