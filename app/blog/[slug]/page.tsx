import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AUTHOR_NOTE,
  BLOG_AUTHOR,
  IMAGE_HEIGHT,
  IMAGE_WIDTH,
  MEDICAL_NOTE,
  SITE_NAME,
  SITE_URL,
  categoryName,
  formatDate,
  getAllPosts,
  getPost,
  getRelatedPosts,
} from "@/lib/blog";
import { AssessmentCta } from "../_components/assessment-cta";
import { JsonLd } from "../_components/json-ld";
import { SHARE_IMAGE } from "../_components/meta";
import { PostCard } from "../_components/post-card";
import { TocNav } from "../_components/toc-nav";

type Props = { params: { slug: string } };

// Only the posts on disk exist; any other address answers 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

// A post is shared with its own picture and as an article, with its dates.
export function generateMetadata({ params }: Props): Metadata {
  const post = getPost(params.slug);
  if (!post) return {};
  const title = `${post.seoTitle ?? post.title} | ${SITE_NAME}`;
  const url = `${SITE_URL}/blog/${post.slug}`;
  const image = post.hero?.src
    ? { url: `${SITE_URL}${post.hero.src}`, width: IMAGE_WIDTH, height: IMAGE_HEIGHT, alt: post.hero.alt }
    : SHARE_IMAGE;
  return {
    title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_US",
      url,
      title,
      description: post.description,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      section: categoryName(post.category),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description: post.description, images: [image] },
  };
}

export default function BlogPostPage({ params }: Props) {
  const post = getPost(params.slug);
  if (!post) notFound();

  const url = `${SITE_URL}/blog/${post.slug}`;
  const category = categoryName(post.category);
  const categoryPath = `/blog/category/${post.category}`;
  const related = getRelatedPosts(post);
  const changed = post.updated && post.updated !== post.date ? post.updated : undefined;
  // Sections of the article, then the questions and the sources, for both tables of contents.
  const toc = [
    ...post.toc,
    ...(post.faq.length > 0 ? [{ id: "faq", text: "Questions women ask" }] : []),
    ...(post.sources.length > 0 ? [{ id: "sources", text: "Sources" }] : []),
  ];

  // The author is the company: there is no named writer and no clinician to credit.
  const organization = { "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/` };
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    image: post.hero?.src ? [`${SITE_URL}${post.hero.src}`] : undefined,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    articleSection: category,
    keywords: post.keyword || undefined,
    inLanguage: "en-US",
    citation:
      post.sources.length > 0
        ? post.sources.map((s) => ({
            "@type": "CreativeWork",
            name: s.title,
            url: s.url,
            publisher: s.publisher ? { "@type": "Organization", name: s.publisher } : undefined,
          }))
        : undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: organization,
    publisher: { ...organization, logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon.svg` } },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
      { "@type": "ListItem", position: 3, name: category, item: `${SITE_URL}${categoryPath}` },
      { "@type": "ListItem", position: 4, name: post.title, item: url },
    ],
  };
  const faqSchema =
    post.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }
      : null;

  return (
    <article className="blog-article">
      <JsonLd data={articleSchema} />
      <JsonLd data={breadcrumbSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}

      <header className="blog-top blog-top-post">
        <div className="frame">
          <div className="blog-post-header">
            <nav className="blog-breadcrumb" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">›</span>
              <Link href="/blog">Blog</Link>
              <span aria-hidden="true">›</span>
              <Link href={categoryPath}>{category}</Link>
            </nav>
            <h1 className="blog-title">{post.title}</h1>
            <p className="blog-post-dek">{post.description}</p>
            <p className="blog-post-meta">
              By {BLOG_AUTHOR} · {changed ? "Updated " : ""}
              <time dateTime={changed ?? post.date}>{formatDate(changed ?? post.date)}</time> · {post.readingMinutes} min
              read
            </p>
          </div>
        </div>
      </header>

      <div className="frame blog-post-layout">
        <aside className="blog-post-side">{toc.length >= 2 && <TocNav items={toc} />}</aside>

        <div className="blog-post-main">
          {post.hero?.src && (
            <div className="blog-hero">
              <Image
                src={post.hero.src}
                alt={post.hero.alt}
                width={IMAGE_WIDTH}
                height={IMAGE_HEIGHT}
                priority
                sizes="(max-width: 820px) 100vw, 760px"
              />
            </div>
          )}

          {post.htmlIntro && (
            <div className="blog-body blog-intro" dangerouslySetInnerHTML={{ __html: post.htmlIntro }} />
          )}

          {post.summary.length > 0 && (
            <section className="blog-summary" aria-label="In short">
              <p className="blog-kicker">In short</p>
              <ul>
                {post.summary.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
          )}

          {post.toc.length >= 3 && (
            <nav className="blog-toc" aria-label="On this page">
              <p className="blog-kicker">On this page</p>
              <ol>
                {toc.map((t) => (
                  <li key={t.id}>
                    <a href={`#${t.id}`}>{t.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <div className="blog-body" dangerouslySetInnerHTML={{ __html: post.htmlBody }} />

          {post.faq.length > 0 && (
            <section className="blog-faq" aria-labelledby="faq">
              <h2 id="faq">Questions women ask</h2>
              {post.faq.map((f, i) => (
                <details key={i}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </section>
          )}

          <AssessmentCta />

          <section className="blog-sources" aria-labelledby="sources">
            {/* The two standing lines of every post: lib/blog.ts holds their words. */}
            <div className="blog-note" role="note">
              <p className="blog-kicker">About this article</p>
              <p>{MEDICAL_NOTE}</p>
              <p>{AUTHOR_NOTE}</p>
            </div>
            {post.sources.length > 0 && (
              <>
                <h2 id="sources">Sources</h2>
                <ol>
                  {post.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener">
                        {s.title}
                      </a>
                      {s.publisher && <span>, {s.publisher}</span>}
                      {s.note && <span>. {s.note}</span>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <section className="blog-related tint" aria-labelledby="keep-reading">
          <div className="frame">
            <h2 id="keep-reading">Keep reading</h2>
            <div className="blog-grid">
              {related.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
