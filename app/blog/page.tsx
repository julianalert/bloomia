import { BlogIndex } from "./_components/blog-index";
import { BLOG_DESCRIPTION, BLOG_TITLE, listMetadata } from "./_components/meta";

export const metadata = listMetadata({ title: BLOG_TITLE, description: BLOG_DESCRIPTION, path: "/blog" });

export default function BlogPage() {
  return <BlogIndex page={1} />;
}
