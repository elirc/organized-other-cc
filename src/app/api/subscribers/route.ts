import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/subscribers
 * List subscribers with filtering (status, search), pagination.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    const where: Record<string, unknown> = { siteId };

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { email: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [subscribers, total] = await Promise.all([
      db.subscriber.findMany({
        where,
        orderBy: { subscribedAt: "desc" },
        skip,
        take: limit,
      }),
      db.subscriber.count({ where }),
    ]);

    return NextResponse.json({
      subscribers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error listing subscribers:", error);
    return NextResponse.json(
      { error: "Failed to list subscribers" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/subscribers
 * Subscribe with email, name. Check for duplicate. Default status ACTIVE.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { siteId, email, name } = body;

    if (!siteId || !email) {
      return NextResponse.json(
        { error: "siteId and email are required" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // Check for duplicate
    const existing = await db.subscriber.findUnique({
      where: { siteId_email: { siteId, email } },
    });

    if (existing) {
      if (existing.status === "UNSUBSCRIBED") {
        // Re-subscribe
        const updated = await db.subscriber.update({
          where: { id: existing.id },
          data: {
            status: "ACTIVE",
            name: name || existing.name,
            unsubscribedAt: null,
          },
        });
        return NextResponse.json(updated);
      }
      return NextResponse.json(
        { error: "This email is already subscribed" },
        { status: 409 }
      );
    }

    const subscriber = await db.subscriber.create({
      data: {
        siteId,
        email,
        name: name || null,
        status: "ACTIVE",
      },
    });

    // TODO: Send welcome confirmation email

    return NextResponse.json(subscriber, { status: 201 });
  } catch (error) {
    console.error("Error creating subscriber:", error);
    return NextResponse.json(
      { error: "Failed to subscribe" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/subscribers
 * Unsubscribe by email. Set status UNSUBSCRIBED, set unsubscribedAt.
 */
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { siteId, email } = body;

    if (!siteId || !email) {
      return NextResponse.json(
        { error: "siteId and email are required" },
        { status: 400 }
      );
    }

    const subscriber = await db.subscriber.findUnique({
      where: { siteId_email: { siteId, email } },
    });

    if (!subscriber) {
      return NextResponse.json(
        { error: "Subscriber not found" },
        { status: 404 }
      );
    }

    await db.subscriber.update({
      where: { id: subscriber.id },
      data: {
        status: "UNSUBSCRIBED",
        unsubscribedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error unsubscribing:", error);
    return NextResponse.json(
      { error: "Failed to unsubscribe" },
      { status: 500 }
    );
  }
}
