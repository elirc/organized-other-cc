import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { db } from "@/lib/db";

/**
 * POST /api/analytics/track
 * Record a PageView. No auth required (public endpoint).
 * Accept: path, referrer, userAgent, sessionId, duration, scrollDepth.
 * Hash the IP address for privacy.
 * Resolve postId from path if it matches a post slug.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { path, referrer, userAgent, sessionId, duration, scrollDepth } = body;

    if (!path || !sessionId) {
      return NextResponse.json(
        { error: "path and sessionId are required" },
        { status: 400 }
      );
    }

    // Hash the IP address for privacy
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
    const ipHash = createHash("sha256").update(ip + (process.env.NEXTAUTH_SECRET || "salt")).digest("hex");

    // If this is a duration/scrollDepth update, find and update existing record
    if (duration != null || scrollDepth != null) {
      const existing = await db.pageView.findFirst({
        where: {
          sessionId,
          path,
        },
        orderBy: { createdAt: "desc" },
      });

      if (existing) {
        await db.pageView.update({
          where: { id: existing.id },
          data: {
            ...(duration != null ? { duration } : {}),
            ...(scrollDepth != null ? { scrollDepth } : {}),
          },
        });

        return NextResponse.json({ success: true });
      }
    }

    // Find the site - use the first site as default for public tracking
    const site = await db.site.findFirst({
      select: { id: true },
    });

    if (!site) {
      return NextResponse.json(
        { error: "No site configured" },
        { status: 404 }
      );
    }

    // Resolve postId from path if it matches a post slug
    let postId: string | null = null;
    const postSlugMatch = path.match(/\/posts\/([^/]+)/);
    if (postSlugMatch) {
      const slug = postSlugMatch[1];
      const post = await db.post.findFirst({
        where: {
          siteId: site.id,
          slug,
          status: "PUBLISHED",
        },
        select: { id: true },
      });
      if (post) {
        postId = post.id;
      }
    }

    await db.pageView.create({
      data: {
        siteId: site.id,
        postId,
        path,
        referrer: referrer || null,
        userAgent: userAgent || null,
        ipHash,
        sessionId,
        duration: duration || null,
        scrollDepth: scrollDepth || null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error tracking page view:", error);
    return NextResponse.json(
      { error: "Failed to track page view" },
      { status: 500 }
    );
  }
}
