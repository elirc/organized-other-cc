import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculateReadingTime } from "@/lib/post-utils";

/**
 * POST /api/posts/[id]/revisions/[revisionId]/restore
 * Restore a revision - copy its content/title/excerpt to the post,
 * and create a new revision marking it as "restored from #N".
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; revisionId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the post exists
    const post = await db.post.findUnique({
      where: { id: params.id },
      include: {
        postRevisions: {
          orderBy: { revisionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Find the revision to restore
    const revision = await db.postRevision.findUnique({
      where: { id: params.revisionId },
    });

    if (!revision || revision.postId !== params.id) {
      return NextResponse.json(
        { error: "Revision not found" },
        { status: 404 }
      );
    }

    const lastRevisionNumber = post.postRevisions[0]?.revisionNumber || 0;
    const readingTime = calculateReadingTime(revision.content);

    const updatedPost = await db.$transaction(async (tx) => {
      // Update the post with the revision's content
      const updated = await tx.post.update({
        where: { id: params.id },
        data: {
          title: revision.title,
          content: revision.content,
          excerpt: revision.excerpt,
          readingTime,
        },
        include: {
          author: {
            select: { id: true, name: true, avatarUrl: true },
          },
          postCategories: {
            include: {
              category: { select: { id: true, name: true, slug: true } },
            },
          },
          postTags: {
            include: {
              tag: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      });

      // Create a new revision marking it as a restoration
      await tx.postRevision.create({
        data: {
          postId: params.id,
          authorId: session.user.id,
          title: `${revision.title} [restored from #${revision.revisionNumber}]`,
          content: revision.content,
          excerpt: revision.excerpt,
          revisionNumber: lastRevisionNumber + 1,
        },
      });

      return updated;
    });

    return NextResponse.json({
      message: `Post restored from revision #${revision.revisionNumber}`,
      post: {
        ...updatedPost,
        categories: updatedPost.postCategories.map((pc) => pc.category),
        tags: updatedPost.postTags.map((pt) => pt.tag),
      },
    });
  } catch (error) {
    console.error("Error restoring revision:", error);
    return NextResponse.json(
      { error: "Failed to restore revision" },
      { status: 500 }
    );
  }
}
