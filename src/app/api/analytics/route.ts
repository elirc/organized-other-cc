import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  aggregateViewsByPeriod,
  computeTopContent,
  computeTrafficSources,
  computeEngagementMetrics,
  computeReadingTimeDistribution,
  computeEngagementByHour,
  computeDeviceBreakdown,
} from "@/lib/analytics-utils";

/**
 * GET /api/analytics
 * Aggregate analytics data.
 * Query params: siteId, dateFrom, dateTo, groupBy (day/week/month).
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const groupBy = (searchParams.get("groupBy") as "day" | "week" | "month") || "day";

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    // Build date filter
    const where: Record<string, unknown> = { siteId };
    if (dateFrom || dateTo) {
      where.createdAt = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      };
    }

    // Fetch all page views in range
    const pageViews = await db.pageView.findMany({
      where,
      orderBy: { createdAt: "asc" },
    });

    // Fetch posts for title mapping
    const posts = await db.post.findMany({
      where: { siteId },
      select: { id: true, title: true },
    });

    // viewsOverTime: grouped by groupBy param using .reduce()
    const viewsOverTime = aggregateViewsByPeriod(pageViews, groupBy);

    // topContent: Top 10 posts by view count using .reduce(), .sort(), .slice()
    const topContent = computeTopContent(pageViews, posts);

    // trafficSources: Referrer breakdown using .reduce(), .map(), .sort()
    const trafficSources = computeTrafficSources(pageViews);

    // readingStats: avg duration, avg scroll depth, bounce rate
    // Bounce = duration < 10s. Uses .filter() and .reduce()
    const engagement = computeEngagementMetrics(pageViews);
    const readingStats = {
      avgDuration: engagement.avgTimeOnPage,
      avgScrollDepth: engagement.avgScrollDepth,
      bounceRate: engagement.bounceRate,
    };

    // deviceBreakdown: Parse userAgent strings using .reduce()
    const deviceBreakdown = computeDeviceBreakdown(pageViews);

    // engagementByHour: Views grouped by hour of day using .reduce()
    const engagementByHour = computeEngagementByHour(pageViews);

    // Reading time distribution
    const readingTimeDistribution = computeReadingTimeDistribution(pageViews);

    // Unique sessions
    const uniqueSessions = new Set(pageViews.map((v) => v.sessionId)).size;

    return NextResponse.json({
      viewsOverTime,
      topContent,
      trafficSources,
      readingStats,
      deviceBreakdown,
      engagementByHour,
      readingTimeDistribution,
      summary: {
        totalViews: pageViews.length,
        uniqueSessions,
        avgTimeOnPage: engagement.avgTimeOnPage,
        bounceRate: engagement.bounceRate,
      },
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
