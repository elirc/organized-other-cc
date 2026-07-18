import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateApiKey, rateLimitCheck } from "@/lib/api-utils";

// ============================================================================
// Public Content API - Tags
//
// GET /api/v1/tags
// Returns tags with post counts, ordered by name.
//
// Authentication:
// - Requires API key via X-API-Key header or ?apiKey query param
// ============================================================================

export async function GET(req: NextRequest) {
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

    // --- Fetch tags with post counts ---
    const tags = await db.tag.findMany({
      where: auth.siteId ? { siteId: auth.siteId } : {},
      include: {
        _count: {
          select: { postTags: true },
        },
      },
      orderBy: { name: "asc" },
    });

    // Map to clean API response format
    const data = tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      postCount: tag._count.postTags,
    }));

    return NextResponse.json(
      { data },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=600",
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (error) {
    console.error("Tags API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
