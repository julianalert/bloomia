import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategory, getPostsByCategory } from "@/lib/blog";
import { BlogIndex } from "../../_components/blog-index";
import { listMetadata } from "../../_components/meta";

type Props = { params: { category: string } };

// Only the topics of lib/blog.ts exist; any other address answers 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export function generateMetadata({ params }: Props): Metadata {
  const c = getCategory(params.category);
  if (!c) return {};
  return listMetadata({
    title: `${c.name}: perimenopause and menopause articles`,
    description: `${c.blurb} Every Bloomia article on the topic, in plain words and with its sources.`,
    path: `/blog/category/${c.slug}`,
    // A topic with no post yet exists, so links to it work, but stays out of search results.
    index: getPostsByCategory(c.slug).length > 0,
  });
}

export default function BlogCategoryPage({ params }: Props) {
  const c = getCategory(params.category);
  if (!c) notFound();
  return <BlogIndex page={1} category={c} />;
}
