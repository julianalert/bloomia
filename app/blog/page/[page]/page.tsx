import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllPosts, paginate } from "@/lib/blog";
import { BlogIndex } from "../../_components/blog-index";
import { BLOG_DESCRIPTION, BLOG_TITLE, listMetadata, pageNumber } from "../../_components/meta";

type Props = { params: { page: string } };

// Only the pages listed below exist; any other number answers 404.
export const dynamicParams = false;

// Page 1 is /blog itself, so the list starts at 2 and is empty while the blog fits on one page.
export function generateStaticParams() {
  const { pageCount } = paginate(getAllPosts(), 1);
  return Array.from({ length: pageCount - 1 }, (_, i) => ({ page: String(i + 2) }));
}

export function generateMetadata({ params }: Props): Metadata {
  const n = pageNumber(params.page, paginate(getAllPosts(), 1).pageCount);
  if (!n) return {};
  return listMetadata({
    title: `${BLOG_TITLE}, page ${n}`,
    description: `Page ${n} of the Bloomia blog. ${BLOG_DESCRIPTION}`,
    path: `/blog/page/${n}`,
  });
}

export default function BlogPagedPage({ params }: Props) {
  const n = pageNumber(params.page, paginate(getAllPosts(), 1).pageCount);
  if (!n) notFound();
  return <BlogIndex page={n} />;
}
