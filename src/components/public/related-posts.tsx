import { PostCard } from "./post-card";

// ============================================================================
// Related Posts Component
//
// Scores posts by similarity to the current post:
// - Shared tags: 3 points each
// - Shared categories: 2 points each
// - Same author: 1 point
//
// Uses .map() to score, .sort() by score descending, .filter() to remove
// the current post, and .slice() to take the top 4 results.
// ============================================================================

interface PostData {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  publishedAt: Date | null;
  readingTime: number;
  authorId: string;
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
      id: string;
      name: string;
      slug: string;
    };
  }[];
  postTags: {
    tag: {
      id: string;
      name: string;
      slug: string;
    };
  }[];
}

interface RelatedPostsProps {
  currentPost: PostData;
  allPosts: PostData[];
}

export function RelatedPosts({ currentPost, allPosts }: RelatedPostsProps) {
  // Build sets of the current post's tag and category IDs for fast lookup
  const currentTagIds = new Set(
    currentPost.postTags.map((pt) => pt.tag.id)
  );
  const currentCategoryIds = new Set(
    currentPost.postCategories.map((pc) => pc.category.id)
  );

  // Score each candidate post by similarity, sort, filter, and slice
  const relatedPosts = allPosts
    .filter((post) => post.id !== currentPost.id) // Exclude current post
    .map((post) => {
      let score = 0;

      // Shared tags: 3 points each
      post.postTags.forEach((pt) => {
        if (currentTagIds.has(pt.tag.id)) {
          score += 3;
        }
      });

      // Shared categories: 2 points each
      post.postCategories.forEach((pc) => {
        if (currentCategoryIds.has(pc.category.id)) {
          score += 2;
        }
      });

      // Same author: 1 point
      if (post.authorId === currentPost.authorId) {
        score += 1;
      }

      return { post, score };
    })
    .sort((a, b) => b.score - a.score) // Sort by score descending
    .slice(0, 4) // Take top 4
    .filter((entry) => entry.score > 0) // Only show posts with some relevance
    .map((entry) => entry.post); // Extract just the post objects

  if (relatedPosts.length === 0) {
    return null;
  }

  return (
    <section className="mt-16 pt-12 border-t border-gray-200">
      <h2 className="text-2xl font-bold text-gray-900 mb-8">
        Related Articles
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {relatedPosts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}
