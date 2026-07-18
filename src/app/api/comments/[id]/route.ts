import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/comments/[id]
 * Get a single comment with its reply thread.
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

    const { id } = params;

    const comment = await db.comment.findUnique({
      where: { id },
      include: {
        post: {
          select: { id: true, title: true, slug: true, siteId: true },
        },
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        children: {
          include: {
            author: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
            children: {
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatarUrl: true,
                  },
                },
              },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "asc" },
        },
        moderationLog: {
          include: {
            moderator: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!comment) {
      return NextResponse.json(
        { error: "Comment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(comment);
  } catch (error) {
    console.error("Failed to fetch comment:", error);
    return NextResponse.json(
      { error: "Failed to fetch comment" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/comments/[id]
 * Update a comment's status or content.
 * Body: { status?, content? }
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

    const { id } = params;
    const body = await request.json();
    const { status, content } = body;

    const existing = await db.comment.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Comment not found" },
        { status: 404 }
      );
    }

    const updated = await db.comment.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(content !== undefined && { content }),
      },
      include: {
        post: { select: { id: true, title: true } },
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update comment:", error);
    return NextResponse.json(
      { error: "Failed to update comment" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/comments/[id]
 * Delete a comment and all child replies (cascade).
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

    const { id } = params;

    const comment = await db.comment.findUnique({
      where: { id },
      include: {
        _count: { select: { children: true } },
      },
    });

    if (!comment) {
      return NextResponse.json(
        { error: "Comment not found" },
        { status: 404 }
      );
    }

    // Delete all child replies first (recursively), then the comment itself
    // We need to do this manually since Prisma SetNull won't cascade delete children
    async function deleteCommentTree(commentId: string) {
      const children = await db.comment.findMany({
        where: { parentId: commentId },
        select: { id: true },
      });

      for (const child of children) {
        await deleteCommentTree(child.id);
      }

      await db.comment.delete({ where: { id: commentId } });
    }

    await deleteCommentTree(id);

    return NextResponse.json({
      message: "Comment and replies deleted",
      repliesDeleted: comment._count.children,
    });
  } catch (error) {
    console.error("Failed to delete comment:", error);
    return NextResponse.json(
      { error: "Failed to delete comment" },
      { status: 500 }
    );
  }
}
