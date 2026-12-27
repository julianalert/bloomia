import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import "./blog.css";

// Every page of the blog is built ahead of time from the Markdown files and served as a
// file: nothing under /blog reads the request or the clock. Each dynamic page lists its
// addresses and turns `dynamicParams` off, so an unknown post or a page number past the
// last one answers with a real 404.
export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="blog">{children}</main>
      <SiteFooter />
    </>
  );
}
