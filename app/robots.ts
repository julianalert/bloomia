import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/blog";

// Everything public may be read. Kept out: a buyer's own pages (their address carries her
// private link), the order and confirmation steps, the previews and the endpoints.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/plan/", "/protocol/", "/program/", "/extras/", "/preview/", "/order", "/success", "/result"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
