import type { MetadataRoute } from "next";
import { SITE_URL, getAllPosts, getCategories } from "@/lib/blog";

// The public pages, and only those. A buyer's pages (/protocol, /program, /extras), the
// order and confirmation pages, the previews and the endpoints are private or steps in a
// flow: they are never listed here, and robots.ts keeps crawlers out of them.
// Dates come from the posts, never from the clock, so this file is built with the site.
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const latest = posts.reduce<string | undefined>((max, p) => {
    const d = p.updated ?? p.date;
    return !max || d > max ? d : max;
  }, undefined);

  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/assessment`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/blog`, lastModified: latest, changeFrequency: "daily", priority: 0.8 },
    // A topic is listed once it has a post.
    ...getCategories()
      .filter((c) => c.count > 0)
      .map((c) => ({
        url: `${SITE_URL}/blog/category/${c.slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ...posts.map((p) => ({
      url: `${SITE_URL}/blog/${p.slug}`,
      lastModified: p.updated ?? p.date,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
