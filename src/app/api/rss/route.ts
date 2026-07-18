import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import RSS from "rss";

// ============================================================================
// Main RSS Feed
//
// Generates an RSS 2.0 XML feed of the latest 20 published posts.
// Uses the 'rss' package to construct the feed.
// Heavy use of .map() to transform post objects into RSS item format.
// ============================================================================

export async function GET() {
  try {
    const site = await db.site.findFirst({
      orderBy: { createdAt: "asc" },
      include: { seoConfig: true },
    });

    if (!site) {
      return new NextResponse("Site not found", { status: 404 });
    }

    const baseUrl = site.domain
      ? `https://${site.domain}`
      : process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

    // Create RSS feed instance with site metadata
    const feed = new RSS({
      title: site.name,
      description: site.description || `Latest posts from ${site.name}`,
      feed_url: `${baseUrl}/api/rss`,
      site_url: `${baseUrl}/blog`,
      language: "en",
      pubDate: new Date(),
      copyright: `${new Date().getFullYear()} ${site.name}`,
      ...(site.logoUrl ? { image_url: site.logoUrl } : {}),
    });

    // Fetch the latest 20 published posts
    const posts = await db.post.findMany({
      where: {
        siteId: site.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
      },
      orderBy: { publishedAt: "desc" },
      take: 20,
      include: {
        author: { select: { name: true } },
        postCategories: {
          include: {
            category: { select: { name: true } },
          },
        },
      },
    });

    // Map each post to an RSS item and add to the feed
    // .map() transforms post objects into the format expected by the RSS package
    posts
      .map((post) => ({
        title: post.title,
        description: post.excerpt || "",
        url: `${baseUrl}/blog/${post.slug}`,
        guid: post.id,
        date: post.publishedAt!,
        author: post.author.name,
        // Map categories from join table to flat array of category names
        categories: post.postCategories.map((pc) => pc.category.name),
      }))
      .forEach((item) => {
        feed.item(item);
      });

    // Generate XML and return with proper content type
    const xml = feed.xml({ indent: true });

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    });
  } catch (error) {
    console.error("RSS feed error:", error);
    return new NextResponse("Internal server error", { status: 500 });
  }
}
