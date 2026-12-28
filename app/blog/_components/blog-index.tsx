import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Bloom, Drawing } from "@/components/illustrations";
import { ASSESSMENT_PATH, SITE_URL, getAllPosts, getCategories, paginate, type BlogCategory } from "@/lib/blog";
import { JsonLd } from "./json-ld";
import { PostList } from "./post-list";

/** /blog, /blog/page/n, /blog/category/x and /blog/category/x/page/n */
export function BlogIndex({ page, category }: { page: number; category?: BlogCategory }) {
  const all = getAllPosts().filter((p) => !category || p.category === category.slug);
  const { items, pageCount } = paginate(all, page);
  if (page > pageCount) notFound();

  const basePath = category ? `/blog/category/${category.slug}` : "/blog";
  // Only topics that have a post are offered, plus the one being looked at.
  const topics = getCategories().filter((c) => c.count > 0 || c.slug === category?.slug);

  const crumbs = [
    { name: "Home", item: `${SITE_URL}/` },
    { name: "Blog", item: `${SITE_URL}/blog` },
    ...(category ? [{ name: category.name, item: `${SITE_URL}${basePath}` }] : []),
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })),
        }}
      />

      <header className="blog-top">
        <Bloom />
        <div className="frame">
          <nav className="blog-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">›</span>
            {category ? (
              <>
                <Link href="/blog">Blog</Link>
                <span aria-hidden="true">›</span>
                {category.name}
              </>
            ) : (
              "Blog"
            )}
          </nav>
          <p className="eyebrow">{category ? "Topic" : "The Bloomia blog"}</p>
          <h1 className="blog-title">
            {category ? (
              category.name
            ) : (
              <>
                What is happening to you, <em>in plain words.</em>
              </>
            )}
          </h1>
          <p className="blog-lead">
            {category
              ? category.blurb
              : "Perimenopause and menopause, one question at a time: how it feels, what is known about why, and what you can do this week. Every article lists its sources."}
          </p>
        </div>
      </header>

      <div className="frame blog-list">
        {(topics.length > 1 || category) && (
          <nav className="blog-topics chips" aria-label="Topics">
            <Link href="/blog" className={`chip${category ? "" : " on"}`} aria-current={category ? undefined : "page"}>
              All
            </Link>
            {topics.map((c) => (
              <Link
                key={c.slug}
                href={`/blog/category/${c.slug}`}
                className={`chip${category?.slug === c.slug ? " on" : ""}`}
                aria-current={category?.slug === c.slug ? "page" : undefined}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}

        {items.length > 0 ? (
          <PostList posts={items} page={page} pageCount={pageCount} basePath={basePath} />
        ) : category ? (
          <div className="blog-empty panel">
            <p className="blog-empty-title">Nothing on this topic yet.</p>
            <p className="blog-empty-text">The first article in {category.name} has not been published.</p>
            <Link href="/blog" className="ghost">
              See every article
            </Link>
          </div>
        ) : (
          <div className="blog-empty panel tint-3">
            <Drawing i={5} />
            <p className="blog-empty-title">The first articles are being written.</p>
            <p className="blog-empty-text">
              Sleep, mood, your cycle and your options, in plain words and with every source listed. Until they are
              here, the free check is a good place to start: about 2 minutes, built around what you are living with.
            </p>
            <a href={ASSESSMENT_PATH} className="main">
              Find my starting point <Icon name="arrow" />
            </a>
          </div>
        )}
      </div>
    </>
  );
}
