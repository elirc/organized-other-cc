import { Metadata } from "next";
import { db } from "@/lib/db";
import { PostCard } from "@/components/public/post-card";
import { NewsletterForm } from "@/components/public/newsletter-form";
import Link from "next/link";

// ============================================================================
// Blog Homepage (Server Component with ISR)
//
// Features:
// - Featured post (most recent) with large card
// - Grid of remaining posts as cards
// - Sidebar: categories with post counts, popular tags, newsletter form
// - Pagination (12 per page, query param ?page=N)
// - ISR revalidation every 60 seconds
// ============================================================================

export const revalidate = 60; // ISR: revalidate every 60 seconds

const POSTS_PER_PAGE = 12;

/**
 * Generate SEO metadata for the blog homepage.
 */
export async function generateMetadata(): Promise<Metadata> {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
    include: { seoConfig: true },
  });

  const title = site?.seoConfig?.defaultTitle || site?.name || "Blog";
  const description =
    site?.seoConfig?.defaultDescription ||
    site?.description ||
    "Read our latest articles and insights.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      ...(site?.seoConfig?.defaultOgImage
        ? { images: [{ url: site.seoConfig.defaultOgImage }] }
        : {}),
    },
  };
}

/**
 * Fetch all data needed for the blog homepage.
 */
async function getBlogData(page: number) {
  // Get the default site
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) {
    return { posts: [], total: 0, categories: [], tags: [], site: null };
  }

  const siteId = site.id;

  // Fetch posts, categories, and tags in parallel
  const [postsResult, total, categories, tags] = await Promise.all([
    // Published posts ordered by publishedAt descending with pagination
    db.post.findMany({
      where: {
        siteId,
        status: "PUBLISHED",
        publishedAt: { not: null },
      },
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * POSTS_PER_PAGE,
      take: POSTS_PER_PAGE,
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
    }),

    // Total count for pagination
    db.post.count({
      where: {
        siteId,
        status: "PUBLISHED",
        publishedAt: { not: null },
      },
    }),

    // Categories with post counts
    db.category.findMany({
      where: { siteId },
      include: {
        _count: {
          select: { postCategories: true },
        },
        parent: {
          select: { name: true, slug: true },
        },
      },
      orderBy: { name: "asc" },
    }),

    // Tags with post counts (sorted by count for tag cloud)
    db.tag.findMany({
      where: { siteId },
      include: {
        _count: {
          select: { postTags: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return { posts: postsResult, total, categories, tags, site };
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const { posts, total, categories, tags, site } = await getBlogData(page);
  const totalPages = Math.ceil(total / POSTS_PER_PAGE);

  // Separate featured (first) post from the rest on page 1
  const featuredPost = page === 1 ? posts[0] : undefined;
  const gridPosts = page === 1 ? posts.slice(1) : posts;

  // Filter tags with at least 1 post and sort by count for tag cloud
  const popularTags = tags
    .filter((t) => t._count.postTags > 0)
    .sort((a, b) => b._count.postTags - a._count.postTags)
    .slice(0, 20);

  // Filter categories with at least 1 post
  const activeCategories = categories.filter(
    (c) => c._count.postCategories > 0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Page header */}
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">
          {site?.name || "Blog"}
        </h1>
        <p className="text-lg text-gray-600">
          {site?.description || "Explore our latest articles and insights."}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-10">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Featured post */}
          {featuredPost && (
            <div className="mb-10">
              <PostCard post={featuredPost} featured />
            </div>
          )}

          {/* Posts grid */}
          {gridPosts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-20">
              <div className="text-gray-400 mb-4">
                <svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6V7.5z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-600 mb-2">
                No posts yet
              </h2>
              <p className="text-gray-500">
                Check back soon for new content.
              </p>
            </div>
          ) : null}

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
              {/* Previous page */}
              {page > 1 ? (
                <Link
                  href={`/blog?page=${page - 1}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                  </svg>
                  Previous
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-400 cursor-not-allowed">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                  </svg>
                  Previous
                </span>
              )}

              {/* Page info */}
              <span className="text-sm text-gray-600 px-4">
                Page {page} of {totalPages}
              </span>

              {/* Next page */}
              {page < totalPages ? (
                <Link
                  href={`/blog?page=${page + 1}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Next
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                  </svg>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-400 cursor-not-allowed">
                  Next
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                  </svg>
                </span>
              )}
            </nav>
          )}
        </div>

        {/* Sidebar */}
        <aside className="w-full lg:w-80 flex-shrink-0 space-y-8">
          {/* Categories */}
          {activeCategories.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Categories
              </h3>
              <ul className="space-y-2">
                {activeCategories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/blog/category/${category.slug}`}
                      className="flex items-center justify-between text-sm text-gray-600 hover:text-brand-600 transition-colors group"
                    >
                      <span className="group-hover:underline">
                        {category.name}
                      </span>
                      <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">
                        {category._count.postCategories}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Popular Tags Cloud */}
          {popularTags.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Popular Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {popularTags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/blog/tag/${tag.slug}`}
                    className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Newsletter */}
          <NewsletterForm />
        </aside>
      </div>
    </div>
  );
}
