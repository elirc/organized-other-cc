import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  validateApiKey,
  paginateQuery,
  buildPostFilter,
  formatApiResponse,
  rateLimitCheck,
} from "@/lib/api-utils";

// ============================================================================
// Public Content API - Posts List
//
// GET /api/v1/posts
// Returns a paginated list of published posts.
//
// Query Parameters:
// - page (number, default 1)
// - limit (number, default 10, max 100)
// - categorySlug (string, filter by category)
// - tagSlug (string, filter by tag)
// - authorId (string, filter by author)
// - search (string, search in title/excerpt)
// - sortBy (string: publishedAt, createdAt, title)
// - order (string: asc, desc)
//
// Authentication:
// - Requires API key via X-API-Key header or ?apiKey query param
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    // --- Extract API key from header or query param ---
    const apiKey =
      req.headers.get("X-API-Key") ||
      req.nextUrl.searchParams.get("apiKey") ||
      "";

    // --- Validate API key ---
    const auth = await validateApiKey(apiKey);
    if (!auth.valid) {
      return NextResponse.json(
        { error: "Invalid or expired API key" },
        { status: 401 }
      );
    }

    // --- Rate limit check ---
    const rateLimit = rateLimitCheck(apiKey, 100, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again later." },
        {
          status: 429,
          headers: {
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(rateLimit.resetAt),
          },
        }
      );
    }

    // --- Parse query parameters ---
    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10) || 1;
    const limit = parseInt(searchParams.get("limit") || "10", 10) || 10;
    const categorySlug = searchParams.get("categorySlug") || undefined;
    const tagSlug = searchParams.get("tagSlug") || undefined;
    const authorId = searchParams.get("authorId") || undefined;
    const search = searchParams.get("search") || undefined;
    const sortBy = searchParams.get("sortBy") || "publishedAt";
    const order = searchParams.get("order") || "desc";

    // --- Build filter and pagination ---
    const where = buildPostFilter({
      siteId: auth.siteId,
      categorySlug,
      tagSlug,
      authorId,
      search,
      status: "PUBLISHED",
    });

    // Add publishedAt requirement
    (where as Record<string, unknown>).publishedAt = { not: null };

    const { skip, take } = paginateQuery(page, limit);

    // Validate sortBy field
    const validSortFields = ["publishedAt", "createdAt", "title", "updatedAt"];
    const safeSortBy = validSortFields.includes(sortBy)
      ? sortBy
      : "publishedAt";
    const safeOrder = order === "asc" ? "asc" : "desc";

    // --- Execute queries in parallel ---
    const [posts, total] = await Promise.all([
      db.post.findMany({
        where,
        orderBy: { [safeSortBy]: safeOrder },
        skip,
        take,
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

      db.post.count({ where }),
    ]);

    // --- Transform response ---
    // Map posts to a clean API format, flattening nested join tables
    const data = posts.map((post) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      readingTime: post.readingTime,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      author: post.author,
      featuredImage: post.featuredImage,
      categories: post.postCategories.map((pc) => pc.category),
      tags: post.postTags.map((pt) => pt.tag),
    }));

    const totalPages = Math.ceil(total / take);

    return NextResponse.json(
      formatApiResponse(data, {
        total,
        page,
        limit: take,
        totalPages,
      }),
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300",
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (error) {
    console.error("Content API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
