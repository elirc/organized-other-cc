import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * POST /api/comments/[id]/moderate
 * Moderate a comment: approve, spam, or trash.
 * Creates a CommentModerationLog entry.
 * Body: { action: "approve" | "spam" | "trash", reason?: string }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;
    const body = await request.json();
    const { action, reason } = body;

    if (!action || !["approve", "spam", "trash"].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Must be "approve", "spam", or "trash".' },
        { status: 400 }
      );
    }

    const comment = await db.comment.findUnique({
      where: { id },
    });

    if (!comment) {
      return NextResponse.json(
        { error: "Comment not found" },
        { status: 404 }
      );
    }

    // Map action to CommentStatus
    const statusMap: Record<string, "APPROVED" | "SPAM" | "TRASH"> = {
      approve: "APPROVED",
      spam: "SPAM",
      trash: "TRASH",
    };

    const newStatus = statusMap[action];

    // Update comment status and create moderation log in a transaction
    const [updatedComment, moderationLog] = await db.$transaction([
      db.comment.update({
        where: { id },
        data: { status: newStatus },
        include: {
          post: { select: { id: true, title: true } },
          author: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      }),
      db.commentModerationLog.create({
        data: {
          commentId: id,
          moderatorId: session.user.id,
          action,
          reason: reason || null,
        },
      }),
    ]);

    return NextResponse.json({
      comment: updatedComment,
      moderationLog: {
        id: moderationLog.id,
        action: moderationLog.action,
        reason: moderationLog.reason,
        createdAt: moderationLog.createdAt,
      },
    });
  } catch (error) {
    console.error("Failed to moderate comment:", error);
    return NextResponse.json(
      { error: "Failed to moderate comment" },
      { status: 500 }
    );
  }
}
