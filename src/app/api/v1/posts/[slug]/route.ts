import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateApiKey, rateLimitCheck } from "@/lib/api-utils";

// ============================================================================
// Public Content API - Single Post
//
// GET /api/v1/posts/[slug]
// Returns a single published post by slug with full content, author,
// categories, and tags.
//
// Authentication:
// - Requires API key via X-API-Key header or ?apiKey query param
// ============================================================================

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    // --- Extract and validate API key ---
    const apiKey =
      req.headers.get("X-API-Key") ||
      req.nextUrl.searchParams.get("apiKey") ||
      "";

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

    // --- Fetch the post ---
    const post = await db.post.findFirst({
      where: {
        slug: params.slug,
        status: "PUBLISHED",
        publishedAt: { not: null },
        ...(auth.siteId ? { siteId: auth.siteId } : {}),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            bio: true,
            avatarUrl: true,
          },
        },
        featuredImage: {
          select: { url: true, alt: true, caption: true },
        },
        postCategories: {
          include: {
            category: {
              select: { id: true, name: true, slug: true, description: true },
            },
          },
        },
        postTags: {
          include: {
            tag: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    if (!post) {
      return NextResponse.json(
        { error: "Post not found" },
        { status: 404 }
      );
    }

    // --- Transform response ---
    const data = {
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      readingTime: post.readingTime,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      author: post.author,
      featuredImage: post.featuredImage,
      categories: post.postCategories.map((pc) => pc.category),
      tags: post.postTags.map((pt) => pt.tag),
    };

    return NextResponse.json(
      { data },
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
