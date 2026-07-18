import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PostCard } from "@/components/public/post-card";
import Link from "next/link";

// ============================================================================
// Author Page
//
// Features:
// - Author name, bio, avatar
// - All published posts by this author
// - Post count
// ============================================================================

export const revalidate = 60;

const POSTS_PER_PAGE = 12;

/**
 * Generate SEO metadata for the author page.
 */
export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const author = await db.user.findUnique({
    where: { id: params.id },
    select: { name: true, bio: true, avatarUrl: true },
  });

  if (!author) return { title: "Author Not Found" };

  const title = `${author.name} - Author`;
  const description = author.bio || `Read articles by ${author.name}`;

  return {
    title,
    description,
    openGraph: {
      title: author.name,
      description,
      type: "profile",
      ...(author.avatarUrl ? { images: [{ url: author.avatarUrl }] } : {}),
    },
  };
}

/**
 * Fetch author data and their posts.
 */
async function getAuthorData(authorId: string, page: number) {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return null;

  const author = await db.user.findUnique({
    where: { id: authorId },
    select: {
      id: true,
      name: true,
      bio: true,
      avatarUrl: true,
    },
  });

  if (!author) return null;

  const [posts, total] = await Promise.all([
    db.post.findMany({
      where: {
        siteId: site.id,
        authorId: author.id,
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

    db.post.count({
      where: {
        siteId: site.id,
        authorId: author.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
      },
    }),
  ]);

  return { author, posts, total };
}

export default async function AuthorPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { page?: string };
}) {
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const data = await getAuthorData(params.id, page);

  if (!data) {
    notFound();
  }

  const { author, posts, total } = data;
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
            <span className="font-medium text-gray-900">Author</span>
          </li>
        </ol>
      </nav>

      {/* Author header */}
      <div className="mb-10 flex flex-col sm:flex-row items-start gap-6 p-6 rounded-xl bg-gray-50 border border-gray-200">
        {/* Avatar */}
        <div className="flex-shrink-0">
          {author.avatarUrl ? (
            <img
              src={author.avatarUrl}
              alt={author.name}
              className="w-24 h-24 rounded-full object-cover shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-brand-100 flex items-center justify-center shadow-sm">
              <span className="text-brand-700 font-bold text-3xl">
                {author.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {author.name}
          </h1>
          {author.bio && (
            <p className="text-gray-600 leading-relaxed mb-3">{author.bio}</p>
          )}
          <p className="text-sm text-gray-500">
            {total} {total === 1 ? "article" : "articles"} published
          </p>
        </div>
      </div>

      {/* Posts */}
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Articles by {author.name}
      </h2>

      {posts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <h2 className="text-xl font-semibold text-gray-600 mb-2">
            No published articles yet
          </h2>
          <p className="text-gray-500 mb-4">
            Check back soon for new content from this author.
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
              href={`/blog/author/${params.id}?page=${page - 1}`}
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
              href={`/blog/author/${params.id}?page=${page + 1}`}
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
