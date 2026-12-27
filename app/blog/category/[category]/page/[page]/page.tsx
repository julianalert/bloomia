import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategory, getPostsByCategory, paginate } from "@/lib/blog";
import { BlogIndex } from "../../../../_components/blog-index";
import { listMetadata, pageNumber } from "../../../../_components/meta";

type Props = { params: { category: string; page: string } };

// Only the pages listed below exist; any other address answers 404.
export const dynamicParams = false;

// Page 1 is the topic page itself, so the list is empty until a topic needs a second page.
export function generateStaticParams() {
  return CATEGORIES.flatMap((c) => {
    const { pageCount } = paginate(getPostsByCategory(c.slug), 1);
    return Array.from({ length: pageCount - 1 }, (_, i) => ({ category: c.slug, page: String(i + 2) }));
  });
}

function resolve(category: string, page: string) {
  const c = getCategory(category);
  if (!c) return null;
  const n = pageNumber(page, paginate(getPostsByCategory(c.slug), 1).pageCount);
  return n ? { c, n } : null;
}

export function generateMetadata({ params }: Props): Metadata {
  const found = resolve(params.category, params.page);
  if (!found) return {};
  const { c, n } = found;
  return listMetadata({
    title: `${c.name}: perimenopause and menopause articles, page ${n}`,
    description: `Page ${n} of the Bloomia articles on this topic. ${c.blurb}`,
    path: `/blog/category/${c.slug}/page/${n}`,
  });
}

export default function BlogCategoryPagedPage({ params }: Props) {
  const found = resolve(params.category, params.page);
  if (!found) notFound();
  return <BlogIndex page={found.n} category={found.c} />;
}
