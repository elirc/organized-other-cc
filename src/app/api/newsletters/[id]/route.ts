import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { computeNewsletterStats } from "@/lib/newsletter-utils";

/**
 * GET /api/newsletters/[id]
 * Single newsletter with send statistics.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const newsletter = await db.newsletter.findUnique({
      where: { id: params.id },
      include: {
        post: {
          select: { id: true, title: true, slug: true },
        },
        sends: {
          select: {
            id: true,
            status: true,
            sentAt: true,
            openedAt: true,
            clickedAt: true,
            subscriber: {
              select: { email: true, name: true },
            },
          },
        },
      },
    });

    if (!newsletter) {
      return NextResponse.json({ error: "Newsletter not found" }, { status: 404 });
    }

    const stats = computeNewsletterStats(newsletter.sends);

    return NextResponse.json({
      ...newsletter,
      stats,
    });
  } catch (error) {
    console.error("Error fetching newsletter:", error);
    return NextResponse.json(
      { error: "Failed to fetch newsletter" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/newsletters/[id]
 * Update newsletter content/subject/schedule.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { subject, htmlContent, textContent, scheduledAt } = body;

    const existing = await db.newsletter.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Newsletter not found" }, { status: 404 });
    }

    if (existing.status === "SENT" || existing.status === "SENDING") {
      return NextResponse.json(
        { error: "Cannot update a newsletter that has been sent or is sending" },
        { status: 400 }
      );
    }

    const newsletter = await db.newsletter.update({
      where: { id: params.id },
      data: {
        ...(subject !== undefined ? { subject } : {}),
        ...(htmlContent !== undefined ? { htmlContent } : {}),
        ...(textContent !== undefined ? { textContent } : {}),
        ...(scheduledAt !== undefined
          ? {
              scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
              status: scheduledAt ? "SCHEDULED" : "DRAFT",
            }
          : {}),
      },
    });

    return NextResponse.json(newsletter);
  } catch (error) {
    console.error("Error updating newsletter:", error);
    return NextResponse.json(
      { error: "Failed to update newsletter" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/newsletters/[id]
 * Delete unsent newsletter.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await db.newsletter.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Newsletter not found" }, { status: 404 });
    }

    if (existing.status === "SENT" || existing.status === "SENDING") {
      return NextResponse.json(
        { error: "Cannot delete a newsletter that has been sent or is sending" },
        { status: 400 }
      );
    }

    await db.newsletter.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting newsletter:", error);
    return NextResponse.json(
      { error: "Failed to delete newsletter" },
      { status: 500 }
    );
  }
}
