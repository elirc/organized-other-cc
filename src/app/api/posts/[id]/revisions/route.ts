import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/posts/[id]/revisions
 * List all revisions for a post, ordered by revisionNumber desc.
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

    // Verify the post exists
    const post = await db.post.findUnique({
      where: { id: params.id },
      select: { id: true, title: true },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const revisions = await db.postRevision.findMany({
      where: { postId: params.id },
      orderBy: { revisionNumber: "desc" },
      include: {
        author: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({
      postId: params.id,
      postTitle: post.title,
      revisions,
    });
  } catch (error) {
    console.error("Error listing revisions:", error);
    return NextResponse.json(
      { error: "Failed to list revisions" },
      { status: 500 }
    );
  }
}
