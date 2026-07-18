import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { format } from "date-fns";
import { BlockRenderer, extractHeadings } from "@/components/public/block-renderer";
import { TableOfContents } from "@/components/public/table-of-contents";
import { ReadingProgress } from "@/components/public/reading-progress";
import { ShareButtons } from "@/components/public/share-buttons";
import { RelatedPosts } from "@/components/public/related-posts";
import Link from "next/link";

// ============================================================================
// Single Post Page (Server Component with ISR)
//
// Features:
// - Fetch post by slug (PUBLISHED only)
// - generateStaticParams for SSG pre-building
// - generateMetadata for SEO (title, description, OG tags, JSON-LD)
// - Recursive BlockRenderer for Tiptap JSON content
// - Table of contents sidebar
// - Author bio section
// - Related posts section
// - Comments section
// - Reading progress bar
// - Share buttons
// - 5-minute ISR revalidation
// ============================================================================

export const revalidate = 300; // ISR: revalidate every 5 minutes

/**
 * Pre-build pages for all published posts at build time (SSG).
 */
export async function generateStaticParams() {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return [];

  const posts = await db.post.findMany({
    where: {
      siteId: site.id,
      status: "PUBLISHED",
    },
    select: { slug: true },
  });

  return posts.map((post) => ({
    slug: post.slug,
  }));
}

/**
 * Generate SEO metadata for the post page.
 * Includes OpenGraph tags and JSON-LD structured data.
 */
export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
    include: { seoConfig: true },
  });

  if (!site) return { title: "Post Not Found" };

  const post = await db.post.findFirst({
    where: {
      siteId: site.id,
      slug: params.slug,
      status: "PUBLISHED",
    },
    include: {
      author: { select: { name: true } },
      featuredImage: { select: { url: true, alt: true } },
      postMeta: true,
    },
  });

  if (!post) return { title: "Post Not Found" };

  // Check for custom meta title/description from PostMeta
  const metaTitle =
    post.postMeta?.find((m) => m.key === "metaTitle")?.value || post.title;
  const metaDescription =
    post.postMeta?.find((m) => m.key === "metaDescription")?.value ||
    post.excerpt ||
    site.seoConfig?.defaultDescription ||
    "";
  const ogImage =
    post.postMeta?.find((m) => m.key === "ogImage")?.value ||
    post.featuredImage?.url ||
    site.seoConfig?.defaultOgImage ||
    "";

  // Apply title template
  const titleTemplate = site.seoConfig?.titleTemplate || "%s";
  const title = titleTemplate.replace("%s", metaTitle);

  return {
    title,
    description: metaDescription,
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      type: "article",
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: post.author?.name ? [post.author.name] : [],
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    other: {
      // JSON-LD will be injected via script tag in the page body
    },
  };
}

/**
 * Fetch the post and all related data.
 */
async function getPostData(slug: string) {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return null;

  const post = await db.post.findFirst({
    where: {
      siteId: site.id,
      slug,
      status: "PUBLISHED",
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          bio: true,
        },
      },
      featuredImage: {
        select: { url: true, alt: true },
      },
      postCategories: {
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      },
      postTags: {
        include: {
          tag: { select: { id: true, name: true, slug: true } },
        },
      },
      comments: {
        where: { status: "APPROVED", parentId: null },
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { name: true, avatarUrl: true } },
          children: {
            where: { status: "APPROVED" },
            orderBy: { createdAt: "asc" },
            include: {
              author: { select: { name: true, avatarUrl: true } },
            },
          },
        },
      },
    },
  });

  if (!post) return null;

  // Fetch related posts (all published posts for scoring)
  const allPosts = await db.post.findMany({
    where: {
      siteId: site.id,
      status: "PUBLISHED",
      publishedAt: { not: null },
    },
    include: {
      author: {
        select: { id: true, name: true, avatarUrl: true },
      },
      featuredImage: {
        select: { url: true, alt: true },
      },
      postCategories: {
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      },
      postTags: {
        include: {
          tag: { select: { id: true, name: true, slug: true } },
        },
      },
    },
    orderBy: { publishedAt: "desc" },
    take: 50, // Limit to recent posts for performance
  });

  return { post, allPosts, site };
}

export default async function PostPage({
  params,
}: {
  params: { slug: string };
}) {
  const data = await getPostData(params.slug);

  if (!data) {
    notFound();
  }

  const { post, allPosts, site } = data;
  const headings = extractHeadings(post.content);
  const hasTableOfContents = headings.length > 2;

  // Build JSON-LD structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || "",
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: post.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: site.name,
      ...(site.logoUrl
        ? { logo: { "@type": "ImageObject", url: site.logoUrl } }
        : {}),
    },
    ...(post.featuredImage?.url ? { image: post.featuredImage.url } : {}),
    mainEntityOfPage: {
      "@type": "WebPage",
    },
    wordCount: post.readingTime * 200,
  };

  return (
    <>
      {/* Reading progress bar */}
      <ReadingProgress />

      {/* JSON-LD structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {/* Post Header */}
        <header className="mx-auto max-w-3xl mb-10">
          {/* Categories */}
          {post.postCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {post.postCategories.map(({ category }) => (
                <Link
                  key={category.slug}
                  href={`/blog/category/${category.slug}`}
                  className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 transition-colors"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          )}

          {/* Title */}
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 leading-tight mb-6">
            {post.title}
          </h1>

          {/* Excerpt */}
          {post.excerpt && (
            <p className="text-xl text-gray-600 leading-relaxed mb-6">
              {post.excerpt}
            </p>
          )}

          {/* Author and metadata row */}
          <div className="flex flex-wrap items-center gap-4 pb-6 border-b border-gray-200">
            <Link
              href={`/blog/author/${post.author.id}`}
              className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            >
              {post.author.avatarUrl ? (
                <img
                  src={post.author.avatarUrl}
                  alt={post.author.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-brand-100 flex items-center justify-center">
                  <span className="text-brand-700 font-bold text-lg">
                    {post.author.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div>
                <p className="font-semibold text-gray-900">
                  {post.author.name}
                </p>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  {post.publishedAt && (
                    <time dateTime={post.publishedAt.toISOString()}>
                      {format(new Date(post.publishedAt), "MMMM d, yyyy")}
                    </time>
                  )}
                  {post.readingTime > 0 && (
                    <>
                      <span className="text-gray-300">&middot;</span>
                      <span>{post.readingTime} min read</span>
                    </>
                  )}
                </div>
              </div>
            </Link>

            <div className="ml-auto">
              <ShareButtons title={post.title} />
            </div>
          </div>
        </header>

        {/* Featured image */}
        {post.featuredImage?.url && (
          <div className="mx-auto max-w-4xl mb-10">
            <img
              src={post.featuredImage.url}
              alt={post.featuredImage.alt || post.title}
              className="w-full rounded-2xl shadow-sm"
            />
          </div>
        )}

        {/* Content area with optional table of contents */}
        <div className="mx-auto max-w-7xl">
          <div className={`flex gap-10 ${hasTableOfContents ? "lg:flex-row" : ""} flex-col`}>
            {/* Main content */}
            <div className={`mx-auto w-full ${hasTableOfContents ? "lg:mx-0 lg:max-w-3xl" : "max-w-3xl"}`}>
              <div className="prose-content text-lg leading-relaxed text-gray-800">
                <BlockRenderer content={post.content} />
              </div>

              {/* Tags */}
              {post.postTags.length > 0 && (
                <div className="mt-10 pt-6 border-t border-gray-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-gray-500">
                      Tags:
                    </span>
                    {post.postTags.map(({ tag }) => (
                      <Link
                        key={tag.slug}
                        href={`/blog/tag/${tag.slug}`}
                        className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
                      >
                        {tag.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Share buttons (bottom) */}
              <div className="mt-8 pt-6 border-t border-gray-200">
                <ShareButtons title={post.title} />
              </div>

              {/* Author bio */}
              <div className="mt-10 p-6 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-start gap-4">
                  <Link href={`/blog/author/${post.author.id}`} className="flex-shrink-0">
                    {post.author.avatarUrl ? (
                      <img
                        src={post.author.avatarUrl}
                        alt={post.author.name}
                        className="w-16 h-16 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-brand-100 flex items-center justify-center">
                        <span className="text-brand-700 font-bold text-xl">
                          {post.author.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                  </Link>
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                      Written by
                    </p>
                    <Link
                      href={`/blog/author/${post.author.id}`}
                      className="text-lg font-bold text-gray-900 hover:text-brand-600 transition-colors"
                    >
                      {post.author.name}
                    </Link>
                    {post.author.bio && (
                      <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                        {post.author.bio}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Comments section */}
              {post.comments.length > 0 && (
                <section className="mt-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-6">
                    Comments ({post.comments.length})
                  </h2>
                  <div className="space-y-6">
                    {post.comments.map((comment) => (
                      <div key={comment.id} className="space-y-4">
                        {/* Parent comment */}
                        <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                          <div className="flex items-center gap-2 mb-2">
                            {comment.author?.avatarUrl ? (
                              <img
                                src={comment.author.avatarUrl}
                                alt={comment.authorName}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                                <span className="text-gray-600 font-semibold text-xs">
                                  {comment.authorName.charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                            <span className="font-medium text-sm text-gray-900">
                              {comment.authorName}
                            </span>
                            <span className="text-xs text-gray-500">
                              {format(
                                new Date(comment.createdAt),
                                "MMM d, yyyy"
                              )}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {comment.content}
                          </p>
                        </div>

                        {/* Child (reply) comments */}
                        {comment.children && comment.children.length > 0 && (
                          <div className="ml-8 space-y-3">
                            {comment.children.map((reply) => (
                              <div
                                key={reply.id}
                                className="p-4 rounded-lg bg-white border border-gray-200"
                              >
                                <div className="flex items-center gap-2 mb-2">
                                  {reply.author?.avatarUrl ? (
                                    <img
                                      src={reply.author.avatarUrl}
                                      alt={reply.authorName}
                                      className="w-7 h-7 rounded-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center">
                                      <span className="text-gray-600 font-semibold text-xs">
                                        {reply.authorName
                                          .charAt(0)
                                          .toUpperCase()}
                                      </span>
                                    </div>
                                  )}
                                  <span className="font-medium text-sm text-gray-900">
                                    {reply.authorName}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {format(
                                      new Date(reply.createdAt),
                                      "MMM d, yyyy"
                                    )}
                                  </span>
                                </div>
                                <p className="text-sm text-gray-700 leading-relaxed">
                                  {reply.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Table of contents sidebar */}
            {hasTableOfContents && (
              <aside className="hidden lg:block w-64 flex-shrink-0">
                <TableOfContents headings={headings} />
              </aside>
            )}
          </div>
        </div>

        {/* Related posts */}
        <div className="mx-auto max-w-7xl">
          <RelatedPosts
            currentPost={{
              ...post,
              authorId: post.authorId,
            }}
            allPosts={allPosts.map((p) => ({
              ...p,
              authorId: p.authorId,
            }))}
          />
        </div>
      </article>
    </>
  );
}
