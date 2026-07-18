import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/calendar
 * Fetch posts within a date range for the editorial calendar.
 * Query params: siteId, start (ISO date), end (ISO date)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const startStr = searchParams.get("start");
    const endStr = searchParams.get("end");

    if (!siteId || !startStr || !endStr) {
      return NextResponse.json(
        { error: "siteId, start, and end are required" },
        { status: 400 }
      );
    }

    const start = new Date(startStr);
    const end = new Date(endStr);

    // Fetch posts that fall within the date range
    // A post appears on the calendar based on: publishedAt, scheduledAt, or createdAt
    const posts = await db.post.findMany({
      where: {
        siteId,
        OR: [
          {
            publishedAt: { gte: start, lte: end },
          },
          {
            scheduledAt: { gte: start, lte: end },
          },
          {
            createdAt: { gte: start, lte: end },
            publishedAt: null,
            scheduledAt: null,
          },
        ],
        // Exclude pages (posts with isPage meta)
        NOT: {
          postMeta: {
            some: {
              key: "isPage",
              value: "true",
            },
          },
        },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        publishedAt: true,
        scheduledAt: true,
        createdAt: true,
        author: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ posts });
  } catch (error) {
    console.error("Error fetching calendar posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch calendar posts" },
      { status: 500 }
    );
  }
}
