import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildSitemap } from "@/lib/seo-utils";

/**
 * GET /api/seo/sitemap
 * Generate XML sitemap. Fetch all published posts and categories for the site.
 * Map posts to URL entries with lastmod, changefreq, priority.
 * Map categories to URL entries. Return XML with proper content-type.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    const site = await db.site.findUnique({
      where: { id: siteId },
      select: { domain: true, slug: true },
    });

    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    // Fetch all published posts
    const posts = await db.post.findMany({
      where: {
        siteId,
        status: "PUBLISHED",
      },
      select: {
        slug: true,
        updatedAt: true,
        publishedAt: true,
      },
      orderBy: { publishedAt: "desc" },
    });

    // Fetch all categories
    const categories = await db.category.findMany({
      where: { siteId },
      select: {
        slug: true,
        updatedAt: true,
      },
    });

    const baseUrl = site.domain
      ? `https://${site.domain}`
      : `https://${site.slug}.example.com`;

    // Uses .map() to transform posts and categories into sitemap entries
    const xml = buildSitemap(posts, categories, baseUrl);

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (error) {
    console.error("Error generating sitemap:", error);
    return NextResponse.json(
      { error: "Failed to generate sitemap" },
      { status: 500 }
    );
  }
}
