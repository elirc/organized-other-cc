import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import RSS from "rss";

// ============================================================================
// Per-Category RSS Feed
//
// Same as the main RSS feed but filtered to posts in a specific category.
// ============================================================================

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const site = await db.site.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (!site) {
      return new NextResponse("Site not found", { status: 404 });
    }

    // Find the category by slug
    const category = await db.category.findFirst({
      where: { siteId: site.id, slug: params.slug },
    });

    if (!category) {
      return new NextResponse("Category not found", { status: 404 });
    }

    const baseUrl = site.domain
      ? `https://${site.domain}`
      : process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

    // Create RSS feed with category-specific metadata
    const feed = new RSS({
      title: `${site.name} - ${category.name}`,
      description:
        category.description ||
        `Latest posts in ${category.name} from ${site.name}`,
      feed_url: `${baseUrl}/api/rss/category/${category.slug}`,
      site_url: `${baseUrl}/blog/category/${category.slug}`,
      language: "en",
      pubDate: new Date(),
      copyright: `${new Date().getFullYear()} ${site.name}`,
    });

    // Fetch latest 20 published posts in this category
    const posts = await db.post.findMany({
      where: {
        siteId: site.id,
        status: "PUBLISHED",
        publishedAt: { not: null },
        postCategories: {
          some: { categoryId: category.id },
        },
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

    // Map posts to RSS items
    posts
      .map((post) => ({
        title: post.title,
        description: post.excerpt || "",
        url: `${baseUrl}/blog/${post.slug}`,
        guid: post.id,
        date: post.publishedAt!,
        author: post.author.name,
        categories: post.postCategories.map((pc) => pc.category.name),
      }))
      .forEach((item) => {
        feed.item(item);
      });

    const xml = feed.xml({ indent: true });

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    });
  } catch (error) {
    console.error("Category RSS feed error:", error);
    return new NextResponse("Internal server error", { status: 500 });
  }
}
