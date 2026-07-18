import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/seo/config
 * Get SEOConfig for current site.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    let seoConfig = await db.sEOConfig.findUnique({
      where: { siteId },
    });

    // Create default if not exists
    if (!seoConfig) {
      seoConfig = await db.sEOConfig.create({
        data: {
          siteId,
          titleTemplate: "%s | Site Name",
          robots: "index, follow",
        },
      });
    }

    return NextResponse.json(seoConfig);
  } catch (error) {
    console.error("Error fetching SEO config:", error);
    return NextResponse.json(
      { error: "Failed to fetch SEO config" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/seo/config
 * Update SEOConfig.
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      siteId,
      defaultTitle,
      titleTemplate,
      defaultDescription,
      defaultOgImage,
      googleAnalyticsId,
      robots,
      customHeadTags,
    } = body;

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    const seoConfig = await db.sEOConfig.upsert({
      where: { siteId },
      create: {
        siteId,
        defaultTitle: defaultTitle || null,
        titleTemplate: titleTemplate || "%s | Site Name",
        defaultDescription: defaultDescription || null,
        defaultOgImage: defaultOgImage || null,
        googleAnalyticsId: googleAnalyticsId || null,
        robots: robots || "index, follow",
        customHeadTags: customHeadTags || null,
      },
      update: {
        defaultTitle: defaultTitle || null,
        titleTemplate: titleTemplate || "%s | Site Name",
        defaultDescription: defaultDescription || null,
        defaultOgImage: defaultOgImage || null,
        googleAnalyticsId: googleAnalyticsId || null,
        robots: robots || "index, follow",
        customHeadTags: customHeadTags || null,
      },
    });

    return NextResponse.json(seoConfig);
  } catch (error) {
    console.error("Error updating SEO config:", error);
    return NextResponse.json(
      { error: "Failed to update SEO config" },
      { status: 500 }
    );
  }
}
