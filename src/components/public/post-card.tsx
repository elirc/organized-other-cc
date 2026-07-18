import Link from "next/link";
import { format, formatDistanceToNow, isAfter, subDays } from "date-fns";

// ============================================================================
// Post Card Component
// Displays a blog post as a card with featured image, title, excerpt,
// author info, date, categories, and reading time.
// ============================================================================

interface PostCardProps {
  post: {
    slug: string;
    title: string;
    excerpt: string | null;
    publishedAt: Date | null;
    readingTime: number;
    featuredImage?: {
      url: string;
      alt: string | null;
    } | null;
    author: {
      id: string;
      name: string;
      avatarUrl: string | null;
    };
    postCategories: {
      category: {
        name: string;
        slug: string;
      };
    }[];
  };
  featured?: boolean;
}

/**
 * Format a date as relative time ("3 days ago") for recent dates,
 * or as an absolute date ("Jan 15, 2025") for older dates.
 * The threshold is 7 days.
 */
function formatPostDate(date: Date | null): string {
  if (!date) return "";
  const d = new Date(date);
  const sevenDaysAgo = subDays(new Date(), 7);

  if (isAfter(d, sevenDaysAgo)) {
    return formatDistanceToNow(d, { addSuffix: true });
  }
  return format(d, "MMM d, yyyy");
}

/**
 * Generate a deterministic gradient for posts without featured images.
 * Uses the post slug to select a gradient so the same post always gets
 * the same color.
 */
function getPlaceholderGradient(slug: string): string {
  const gradients = [
    "from-brand-500 to-purple-600",
    "from-emerald-500 to-teal-600",
    "from-orange-500 to-red-600",
    "from-blue-500 to-indigo-600",
    "from-pink-500 to-rose-600",
    "from-cyan-500 to-blue-600",
    "from-violet-500 to-purple-600",
    "from-amber-500 to-orange-600",
  ];

  // Simple hash from slug characters to pick a gradient
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash + slug.charCodeAt(i)) % gradients.length;
  }

  return gradients[hash];
}

export function PostCard({ post, featured = false }: PostCardProps) {
  const dateStr = formatPostDate(post.publishedAt);

  if (featured) {
    return (
      <article className="group relative overflow-hidden rounded-2xl bg-white shadow-sm border border-gray-200 hover:shadow-lg transition-shadow duration-300">
        <Link href={`/blog/${post.slug}`} className="block">
          <div className="grid md:grid-cols-2 gap-0">
            {/* Featured image or placeholder */}
            <div className="relative aspect-[16/10] md:aspect-auto overflow-hidden">
              {post.featuredImage?.url ? (
                <img
                  src={post.featuredImage.url}
                  alt={post.featuredImage.alt || post.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${getPlaceholderGradient(post.slug)} opacity-90`}
                >
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-white/30 text-8xl font-bold">
                      {post.title.charAt(0)}
                    </span>
                  </div>
                </div>
              )}
              {/* Featured badge */}
              <div className="absolute top-4 left-4">
                <span className="inline-flex items-center rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                  Featured
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="p-8 flex flex-col justify-center">
              {/* Categories */}
              {post.postCategories.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {post.postCategories.map(({ category }) => (
                    <span
                      key={category.slug}
                      className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
                    >
                      {category.name}
                    </span>
                  ))}
                </div>
              )}

              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 group-hover:text-brand-600 transition-colors mb-3 line-clamp-2">
                {post.title}
              </h2>

              {post.excerpt && (
                <p className="text-gray-600 leading-relaxed mb-4 line-clamp-3">
                  {post.excerpt}
                </p>
              )}

              {/* Author and meta */}
              <div className="flex items-center gap-3 mt-auto">
                <div className="flex-shrink-0">
                  {post.author.avatarUrl ? (
                    <img
                      src={post.author.avatarUrl}
                      alt={post.author.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-brand-100 flex items-center justify-center">
                      <span className="text-brand-700 font-semibold text-sm">
                        {post.author.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {post.author.name}
                  </p>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    {dateStr && <span>{dateStr}</span>}
                    {dateStr && post.readingTime > 0 && (
                      <span className="text-gray-300">&middot;</span>
                    )}
                    {post.readingTime > 0 && (
                      <span>{post.readingTime} min read</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Link>
      </article>
    );
  }

  // Standard card layout
  return (
    <article className="group overflow-hidden rounded-xl bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-300">
      <Link href={`/blog/${post.slug}`} className="block">
        {/* Image */}
        <div className="relative aspect-[16/10] overflow-hidden">
          {post.featuredImage?.url ? (
            <img
              src={post.featuredImage.url}
              alt={post.featuredImage.alt || post.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div
              className={`absolute inset-0 bg-gradient-to-br ${getPlaceholderGradient(post.slug)} opacity-90`}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-white/30 text-6xl font-bold">
                  {post.title.charAt(0)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-5">
          {/* Categories */}
          {post.postCategories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {post.postCategories.slice(0, 2).map(({ category }) => (
                <span
                  key={category.slug}
                  className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
                >
                  {category.name}
                </span>
              ))}
            </div>
          )}

          <h3 className="text-lg font-bold text-gray-900 group-hover:text-brand-600 transition-colors mb-2 line-clamp-2">
            {post.title}
          </h3>

          {post.excerpt && (
            <p className="text-sm text-gray-600 leading-relaxed mb-3 line-clamp-2">
              {post.excerpt}
            </p>
          )}

          {/* Footer */}
          <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
            <div className="flex-shrink-0">
              {post.author.avatarUrl ? (
                <img
                  src={post.author.avatarUrl}
                  alt={post.author.name}
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center">
                  <span className="text-brand-700 font-semibold text-xs">
                    {post.author.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
            </div>
            <span className="text-sm font-medium text-gray-700 truncate">
              {post.author.name}
            </span>
            <span className="text-gray-300 text-sm">&middot;</span>
            <span className="text-sm text-gray-500 truncate">{dateStr}</span>
            {post.readingTime > 0 && (
              <>
                <span className="text-gray-300 text-sm">&middot;</span>
                <span className="text-sm text-gray-500 whitespace-nowrap">
                  {post.readingTime} min
                </span>
              </>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
