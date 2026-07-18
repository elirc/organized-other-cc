import { Post, PostStatus } from "@prisma/client";
import { format } from "date-fns";

/**
 * Post with relations included - used by utility functions.
 */
interface PostWithRelations {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: unknown;
  status: PostStatus;
  readingTime: number;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  author: { id: string; name: string };
  postTags: { tag: { id: string; name: string; slug: string } }[];
  postCategories: { category: { id: string; name: string; slug: string } }[];
  [key: string]: unknown;
}

/**
 * Get related posts using a scoring algorithm.
 * Scores: shared tags = 3pts each, shared categories = 2pts each, same author = 1pt.
 * Returns top N posts sorted by score descending.
 */
export function getRelatedPosts(
  post: PostWithRelations,
  allPosts: PostWithRelations[],
  limit: number = 5
): PostWithRelations[] {
  const postTagIds = new Set(post.postTags.map((pt) => pt.tag.id));
  const postCategoryIds = new Set(
    post.postCategories.map((pc) => pc.category.id)
  );

  return allPosts
    .filter((p) => p.id !== post.id)
    .map((candidate) => {
      let score = 0;

      // Shared tags: 3 points each
      candidate.postTags.forEach((pt) => {
        if (postTagIds.has(pt.tag.id)) {
          score += 3;
        }
      });

      // Shared categories: 2 points each
      candidate.postCategories.forEach((pc) => {
        if (postCategoryIds.has(pc.category.id)) {
          score += 2;
        }
      });

      // Same author: 1 point
      if (candidate.authorId === post.authorId) {
        score += 1;
      }

      return { post: candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.post);
}

/**
 * Group posts by month using reduce.
 * Returns an object keyed by "YYYY-MM" with arrays of posts.
 */
export function groupPostsByMonth(
  posts: PostWithRelations[]
): Record<string, PostWithRelations[]> {
  return posts.reduce<Record<string, PostWithRelations[]>>((acc, post) => {
    const date = post.publishedAt ?? post.createdAt;
    const monthKey = format(date, "yyyy-MM");

    if (!acc[monthKey]) {
      acc[monthKey] = [];
    }
    acc[monthKey].push(post);

    return acc;
  }, {});
}

/**
 * Extract plain text from JSON content (Tiptap/ProseMirror format).
 */
function extractTextFromContent(content: unknown): string {
  if (!content || typeof content !== "object") return "";

  const node = content as Record<string, unknown>;
  let text = "";

  if (typeof node.text === "string") {
    text += node.text;
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      text += " " + extractTextFromContent(child);
    }
  }

  return text;
}

/**
 * Filter posts by a search query.
 * Searches across title, excerpt, content text, author name, tags, and categories.
 */
export function filterPostsByQuery(
  posts: PostWithRelations[],
  query: string
): PostWithRelations[] {
  const lowerQuery = query.toLowerCase().trim();

  if (!lowerQuery) return posts;

  return posts.filter((post) => {
    // Search in title
    if (post.title.toLowerCase().includes(lowerQuery)) return true;

    // Search in excerpt
    if (post.excerpt?.toLowerCase().includes(lowerQuery)) return true;

    // Search in content text
    const contentText = extractTextFromContent(post.content);
    if (contentText.toLowerCase().includes(lowerQuery)) return true;

    // Search in author name
    if (post.author.name.toLowerCase().includes(lowerQuery)) return true;

    // Search in tag names
    if (
      post.postTags.some((pt) =>
        pt.tag.name.toLowerCase().includes(lowerQuery)
      )
    )
      return true;

    // Search in category names
    if (
      post.postCategories.some((pc) =>
        pc.category.name.toLowerCase().includes(lowerQuery)
      )
    )
      return true;

    return false;
  });
}

/**
 * Sort posts with pinned posts always first, then by the specified field and order.
 */
export function sortPosts(
  posts: PostWithRelations[],
  sortBy: "publishedAt" | "createdAt" | "title" | "updatedAt" = "createdAt",
  order: "asc" | "desc" = "desc"
): PostWithRelations[] {
  return [...posts].sort((a, b) => {
    // Pinned posts (status check via postMeta or custom field) always first
    const aPinned = (a as any).pinned === true;
    const bPinned = (b as any).pinned === true;

    if (aPinned && !bPinned) return -1;
    if (!aPinned && bPinned) return 1;

    let comparison = 0;

    if (sortBy === "title") {
      comparison = a.title.localeCompare(b.title);
    } else {
      const aDate = a[sortBy] as Date | null;
      const bDate = b[sortBy] as Date | null;
      const aTime = aDate ? new Date(aDate).getTime() : 0;
      const bTime = bDate ? new Date(bDate).getTime() : 0;
      comparison = aTime - bTime;
    }

    return order === "desc" ? -comparison : comparison;
  });
}

/**
 * Build aggregate statistics from an array of posts using reduce.
 */
export function buildPostStats(posts: PostWithRelations[]): {
  total: number;
  published: number;
  draft: number;
  inReview: number;
  scheduled: number;
  archived: number;
  avgReadingTime: number;
} {
  const stats = posts.reduce(
    (acc, post) => {
      acc.total++;
      acc.totalReadingTime += post.readingTime;

      switch (post.status) {
        case "PUBLISHED":
          acc.published++;
          break;
        case "DRAFT":
          acc.draft++;
          break;
        case "IN_REVIEW":
          acc.inReview++;
          break;
        case "SCHEDULED":
          acc.scheduled++;
          break;
        case "ARCHIVED":
          acc.archived++;
          break;
      }

      return acc;
    },
    {
      total: 0,
      published: 0,
      draft: 0,
      inReview: 0,
      scheduled: 0,
      archived: 0,
      totalReadingTime: 0,
    }
  );

  return {
    total: stats.total,
    published: stats.published,
    draft: stats.draft,
    inReview: stats.inReview,
    scheduled: stats.scheduled,
    archived: stats.archived,
    avgReadingTime:
      stats.total > 0 ? Math.round(stats.totalReadingTime / stats.total) : 0,
  };
}

/**
 * Calculate reading time from JSON content (words / 200 wpm).
 */
export function calculateReadingTime(content: unknown): number {
  const text = extractTextFromContent(content);
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(wordCount / 200));
}
