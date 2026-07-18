import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateApiKey, rateLimitCheck } from "@/lib/api-utils";
import { buildCategoryTree } from "@/lib/category-utils";

// ============================================================================
// Public Content API - Categories
//
// GET /api/v1/categories
// Returns categories as a tree structure with post counts.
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

    // --- Fetch categories with post counts ---
    const categories = await db.category.findMany({
      where: auth.siteId ? { siteId: auth.siteId } : {},
      include: {
        _count: {
          select: { postCategories: true },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    // Map to flat category format for tree building
    const flatCategories = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      parentId: cat.parentId,
      sortOrder: cat.sortOrder,
      postCount: cat._count.postCategories,
    }));

    // Build the nested tree structure
    const tree = buildCategoryTree(flatCategories);

    return NextResponse.json(
      { data: tree },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=600",
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (error) {
    console.error("Categories API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
