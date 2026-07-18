import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PostCard } from "@/components/public/post-card";
import Link from "next/link";

// ============================================================================
// Tag Archive Page
//
// Features:
// - Fetch posts with this tag
// - Tag name header with post count
// - Paginated post grid
// ============================================================================

export const revalidate = 60;

const POSTS_PER_PAGE = 12;

/**
 * Generate SEO metadata for the tag page.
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

  if (!site) return { title: "Tag Not Found" };

  const tag = await db.tag.findFirst({
    where: { siteId: site.id, slug: params.slug },
  });

  if (!tag) return { title: "Tag Not Found" };

  const titleTemplate = site.seoConfig?.titleTemplate || "%s";
  const title = titleTemplate.replace("%s", `Posts tagged "${tag.name}"`);
  const description = `Browse all articles tagged with "${tag.name}"`;

  return {
    title,
    description,
    openGraph: {
      title: `Posts tagged "${tag.name}"`,
      description,
      type: "website",
    },
  };
}

/**
 * Fetch tag data and posts.
 */
async function getTagData(slug: string, page: number) {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return null;

  const tag = await db.tag.findFirst({
    where: { siteId: site.id, slug },
  });

  if (!tag) return null;

  const [posts, total] = await Promise.all([
    db.post.findMany({
      where: {
        siteId: site.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
        postTags: {
          some: { tagId: tag.id },
        },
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

    db.post.count({
      where: {
        siteId: site.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
        postTags: {
          some: { tagId: tag.id },
        },
      },
    }),
  ]);

  return { tag, posts, total };
}

export default async function TagPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { page?: string };
}) {
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const data = await getTagData(params.slug, page);

  if (!data) {
    notFound();
  }

  const { tag, posts, total } = data;
  const totalPages = Math.ceil(total / POSTS_PER_PAGE);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      <nav className="mb-6" aria-label="Breadcrumb">
        <ol className="flex items-center gap-2 text-sm text-gray-500">
          <li>
            <Link href="/blog" className="hover:text-brand-600 transition-colors">
              Blog
            </Link>
          </li>
          <li className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
            <span className="font-medium text-gray-900">Tags</span>
          </li>
          <li className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
            <span className="font-medium text-gray-900">{tag.name}</span>
          </li>
        </ol>
      </nav>

      {/* Tag header */}
      <div className="mb-10">
        <div className="flex items-center gap-3">
          <svg className="w-7 h-7 text-brand-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
          </svg>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
            {tag.name}
          </h1>
        </div>
        <p className="text-sm text-gray-500 mt-2 ml-10">
          {total} {total === 1 ? "article" : "articles"}
        </p>
      </div>

      {/* Posts grid */}
      {posts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <h2 className="text-xl font-semibold text-gray-600 mb-2">
            No articles with this tag yet
          </h2>
          <p className="text-gray-500 mb-4">
            Check back soon or explore other topics.
          </p>
          <Link
            href="/blog"
            className="text-brand-600 hover:text-brand-800 font-medium transition-colors"
          >
            Back to blog
          </Link>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
          {page > 1 ? (
            <Link
              href={`/blog/tag/${params.slug}?page=${page - 1}`}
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

          <span className="text-sm text-gray-600 px-4">
            Page {page} of {totalPages}
          </span>

          {page < totalPages ? (
            <Link
              href={`/blog/tag/${params.slug}?page=${page + 1}`}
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
  );
}
