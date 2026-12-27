import Image from "next/image";
import Link from "next/link";
import { categoryName, formatDate, type BlogPostMeta } from "@/lib/blog";

export function PostCard({ post, eager = false }: { post: BlogPostMeta; eager?: boolean }) {
  return (
    <Link href={`/blog/${post.slug}`} className="blog-card">
      <div className="blog-card-image">
        {post.hero?.src && (
          <Image
            src={post.hero.src}
            alt={post.hero.alt}
            fill
            sizes="(max-width: 740px) 100vw, (max-width: 1120px) 50vw, 380px"
            loading={eager ? "eager" : "lazy"}
          />
        )}
      </div>
      <div className="blog-card-body">
        <span className="blog-card-category">{categoryName(post.category)}</span>
        <h2 className="blog-card-title">{post.title}</h2>
        <p className="blog-card-excerpt">{post.description}</p>
        <span className="blog-card-meta">
          {formatDate(post.date)} · {post.readingMinutes} min read
        </span>
      </div>
    </Link>
  );
}
