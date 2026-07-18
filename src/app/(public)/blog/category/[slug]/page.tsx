import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PostCard } from "@/components/public/post-card";
import Link from "next/link";
import {
  buildCategoryTree,
  getCategoryDescendantIds,
  getCategoryPath,
} from "@/lib/category-utils";

// ============================================================================
// Category Archive Page
//
// Features:
// - Fetch posts in this category (and optionally subcategories)
// - Category name and description header
// - Breadcrumb navigation for nested categories
// - Paginated post grid
// - generateMetadata for category SEO
// ============================================================================

export const revalidate = 60;

const POSTS_PER_PAGE = 12;

/**
 * Generate SEO metadata for the category page.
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

  if (!site) return { title: "Category Not Found" };

  const category = await db.category.findFirst({
    where: { siteId: site.id, slug: params.slug },
  });

  if (!category) return { title: "Category Not Found" };

  const titleTemplate = site.seoConfig?.titleTemplate || "%s";
  const title = titleTemplate.replace("%s", category.name);
  const description =
    category.description || `Browse articles in ${category.name}`;

  return {
    title,
    description,
    openGraph: {
      title: category.name,
      description,
      type: "website",
    },
  };
}

/**
 * Fetch category data and posts.
 */
async function getCategoryData(slug: string, page: number) {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return null;

  const category = await db.category.findFirst({
    where: { siteId: site.id, slug },
    include: {
      parent: { select: { id: true, name: true, slug: true } },
      children: { select: { id: true, name: true, slug: true } },
    },
  });

  if (!category) return null;

  // Get all categories for tree building and breadcrumb
  const allCategories = await db.category.findMany({
    where: { siteId: site.id },
    include: {
      _count: { select: { postCategories: true } },
    },
  });

  // Build category tree to find all descendant IDs
  const flatCategories = allCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    postCount: c._count.postCategories,
  }));

  const tree = buildCategoryTree(flatCategories);

  // Include posts from subcategories as well
  const descendantIds = getCategoryDescendantIds(category.id, tree);
  const categoryIds = [category.id, ...descendantIds];

  // Build breadcrumb path
  const breadcrumbPath = getCategoryPath(category.id, flatCategories);

  // Fetch posts in this category (and subcategories)
  const [posts, total] = await Promise.all([
    db.post.findMany({
      where: {
        siteId: site.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
        postCategories: {
          some: {
            categoryId: { in: categoryIds },
          },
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
        postCategories: {
          some: {
            categoryId: { in: categoryIds },
          },
        },
      },
    }),
  ]);

  return {
    category,
    posts,
    total,
    breadcrumbPath,
    subcategories: category.children,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { page?: string };
}) {
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const data = await getCategoryData(params.slug, page);

  if (!data) {
    notFound();
  }

  const { category, posts, total, breadcrumbPath, subcategories } = data;
  const totalPages = Math.ceil(total / POSTS_PER_PAGE);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      {breadcrumbPath.length > 1 && (
        <nav className="mb-6" aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-sm text-gray-500">
            <li>
              <Link href="/blog" className="hover:text-brand-600 transition-colors">
                Blog
              </Link>
            </li>
            {breadcrumbPath.map((crumb, index) => (
              <li key={crumb.id} className="flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
                {index === breadcrumbPath.length - 1 ? (
                  <span className="font-medium text-gray-900">
                    {crumb.name}
                  </span>
                ) : (
                  <Link
                    href={`/blog/category/${crumb.slug}`}
                    className="hover:text-brand-600 transition-colors"
                  >
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Category header */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-1 bg-brand-600 rounded-full" />
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
            {category.name}
          </h1>
        </div>
        {category.description && (
          <p className="text-lg text-gray-600 mt-2 ml-5">
            {category.description}
          </p>
        )}
        <p className="text-sm text-gray-500 mt-2 ml-5">
          {total} {total === 1 ? "article" : "articles"}
        </p>
      </div>

      {/* Subcategories */}
      {subcategories.length > 0 && (
        <div className="mb-8">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Subcategories
          </h2>
          <div className="flex flex-wrap gap-2">
            {subcategories.map((sub) => (
              <Link
                key={sub.id}
                href={`/blog/category/${sub.slug}`}
                className="inline-flex items-center rounded-full bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
              >
                {sub.name}
              </Link>
            ))}
          </div>
        </div>
      )}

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
            No articles in this category yet
          </h2>
          <p className="text-gray-500 mb-4">
            Check back soon or explore other categories.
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
              href={`/blog/category/${params.slug}?page=${page - 1}`}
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
              href={`/blog/category/${params.slug}?page=${page + 1}`}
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
