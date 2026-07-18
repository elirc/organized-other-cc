import { Metadata } from "next";
import { db } from "@/lib/db";
import { buildCategoryTree, CategoryNode } from "@/lib/category-utils";
import Link from "next/link";

// ============================================================================
// Categories Index Page
//
// Lists all categories in a tree structure with post counts.
// ============================================================================

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
    include: { seoConfig: true },
  });

  const titleTemplate = site?.seoConfig?.titleTemplate || "%s";
  const title = titleTemplate.replace("%s", "Categories");

  return {
    title,
    description: "Browse all categories",
  };
}

async function getCategoriesData() {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!site) return [];

  const categories = await db.category.findMany({
    where: { siteId: site.id },
    include: {
      _count: { select: { postCategories: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const flatCategories = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    postCount: c._count.postCategories,
  }));

  return buildCategoryTree(flatCategories);
}

function CategoryTreeItem({ node }: { node: CategoryNode }) {
  return (
    <div>
      <Link
        href={`/blog/category/${node.slug}`}
        className="group flex items-center justify-between p-4 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <div>
          <h3 className="font-semibold text-gray-900 group-hover:text-brand-600 transition-colors">
            {node.name}
          </h3>
          {node.description && (
            <p className="text-sm text-gray-500 mt-0.5">{node.description}</p>
          )}
        </div>
        <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-2.5 py-1 ml-4 flex-shrink-0">
          {node.postCount} {node.postCount === 1 ? "post" : "posts"}
        </span>
      </Link>

      {node.children.length > 0 && (
        <div className="ml-6 border-l-2 border-gray-100 pl-4">
          {node.children.map((child) => (
            <CategoryTreeItem key={child.id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function CategoriesPage() {
  const tree = await getCategoriesData();

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <nav className="mb-4" aria-label="Breadcrumb">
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
              <span className="font-medium text-gray-900">Categories</span>
            </li>
          </ol>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
          Categories
        </h1>
        <p className="text-lg text-gray-600">
          Browse articles by topic
        </p>
      </div>

      {/* Category tree */}
      {tree.length > 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
          {tree.map((node) => (
            <CategoryTreeItem key={node.id} node={node} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <h2 className="text-xl font-semibold text-gray-600 mb-2">
            No categories yet
          </h2>
          <p className="text-gray-500">
            Categories will appear here once they are created.
          </p>
        </div>
      )}
    </div>
  );
}
