import Link from "next/link";
import type { BlogPostMeta } from "@/lib/blog";
import { PostCard } from "./post-card";

/** A page of post cards with older/newer links. Page 1 of `basePath` is the base itself. */
export function PostList({
  posts,
  page,
  pageCount,
  basePath,
}: {
  posts: BlogPostMeta[];
  page: number;
  pageCount: number;
  basePath: string;
}) {
  const href = (n: number) => (n <= 1 ? basePath : `${basePath}/page/${n}`);
  return (
    <>
      <div className="blog-grid">
        {posts.map((post, i) => (
          <PostCard key={post.slug} post={post} eager={page === 1 && i < 2} />
        ))}
      </div>
      {pageCount > 1 && (
        <nav className="blog-pagination" aria-label="Pages">
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev">
              ← Newer articles
            </Link>
          ) : (
            <span />
          )}
          <span className="blog-pagination-count">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={href(page + 1)} rel="next">
              Older articles →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
