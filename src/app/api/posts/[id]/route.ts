import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug, ensureUniqueSlug } from "@/lib/slug";
import { calculateReadingTime } from "@/lib/post-utils";

/**
 * GET /api/posts/[id]
 * Get a single post with all relations.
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

    const post = await db.post.findUnique({
      where: { id: params.id },
      include: {
        author: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        postCategories: {
          include: {
            category: {
              select: { id: true, name: true, slug: true, parentId: true },
            },
          },
        },
        postTags: {
          include: {
            tag: { select: { id: true, name: true, slug: true } },
          },
        },
        postRevisions: {
          orderBy: { revisionNumber: "desc" },
          take: 10,
          include: {
            author: { select: { id: true, name: true } },
          },
        },
        postMeta: true,
        featuredImage: {
          select: {
            id: true,
            url: true,
            thumbnailUrl: true,
            alt: true,
            filename: true,
          },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...post,
      categories: post.postCategories.map((pc) => pc.category),
      tags: post.postTags.map((pt) => pt.tag),
      revisions: post.postRevisions,
      meta: post.postMeta,
    });
  } catch (error) {
    console.error("Error fetching post:", error);
    return NextResponse.json(
      { error: "Failed to fetch post" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/posts/[id]
 * Update a post. Creates a new revision if content changed.
 * Role-based rules for status transitions.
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

    const existingPost = await db.post.findUnique({
      where: { id: params.id },
      include: {
        postRevisions: {
          orderBy: { revisionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!existingPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const body = await request.json();
    const {
      title,
      content,
      excerpt,
      status,
      categoryIds,
      tagIds,
      featuredImageId,
      scheduledAt,
      meta,
    } = body;

    // Role-based status transition rules
    if (status === "PUBLISHED" && existingPost.status !== "PUBLISHED") {
      const userRole = session.user.role;
      if (userRole !== "ADMIN" && userRole !== "EDITOR") {
        return NextResponse.json(
          { error: "Only editors and admins can publish posts" },
          { status: 403 }
        );
      }
    }

    // Calculate new reading time if content changed
    const newContent = content !== undefined ? content : existingPost.content;
    const readingTime = calculateReadingTime(newContent);

    // Determine if we need a new slug
    let slug = existingPost.slug;
    if (title && title !== existingPost.title) {
      const baseSlug = generateSlug(title);
      slug = await ensureUniqueSlug(baseSlug, existingPost.siteId, params.id);
    }

    // Determine publishedAt
    let publishedAt = existingPost.publishedAt;
    if (
      status === "PUBLISHED" &&
      existingPost.status !== "PUBLISHED" &&
      !existingPost.publishedAt
    ) {
      publishedAt = new Date();
    }

    // Check if content has changed for creating a revision
    const contentChanged =
      content !== undefined &&
      JSON.stringify(content) !== JSON.stringify(existingPost.content);
    const titleChanged = title !== undefined && title !== existingPost.title;
    const excerptChanged =
      excerpt !== undefined && excerpt !== existingPost.excerpt;
    const needsRevision = contentChanged || titleChanged || excerptChanged;

    const post = await db.$transaction(async (tx) => {
      // Create new revision if content changed
      if (needsRevision) {
        const lastRevisionNumber =
          existingPost.postRevisions[0]?.revisionNumber || 0;

        await tx.postRevision.create({
          data: {
            postId: params.id,
            authorId: session.user.id,
            title: title ?? existingPost.title,
            content: content ?? existingPost.content,
            excerpt: excerpt ?? existingPost.excerpt,
            revisionNumber: lastRevisionNumber + 1,
          },
        });
      }

      // Update categories if provided
      if (categoryIds !== undefined) {
        await tx.postCategory.deleteMany({ where: { postId: params.id } });
        if (categoryIds.length > 0) {
          await tx.postCategory.createMany({
            data: categoryIds.map((categoryId: string) => ({
              postId: params.id,
              categoryId,
            })),
          });
        }
      }

      // Update tags if provided
      if (tagIds !== undefined) {
        await tx.postTag.deleteMany({ where: { postId: params.id } });
        if (tagIds.length > 0) {
          await tx.postTag.createMany({
            data: tagIds.map((tagId: string) => ({
              postId: params.id,
              tagId,
            })),
          });
        }
      }

      // Update post meta if provided
      if (meta && Array.isArray(meta)) {
        for (const { key, value } of meta) {
          await tx.postMeta.upsert({
            where: {
              postId_key: { postId: params.id, key },
            },
            create: { postId: params.id, key, value },
            update: { value },
          });
        }
      }

      // Update the post
      const updatedPost = await tx.post.update({
        where: { id: params.id },
        data: {
          ...(title !== undefined && { title }),
          ...(content !== undefined && { content }),
          ...(excerpt !== undefined && { excerpt }),
          ...(status !== undefined && { status }),
          ...(featuredImageId !== undefined && { featuredImageId }),
          ...(scheduledAt !== undefined && {
            scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          }),
          slug,
          readingTime,
          publishedAt,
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
          featuredImage: {
            select: { id: true, url: true, thumbnailUrl: true, alt: true },
          },
          postMeta: true,
        },
      });

      return updatedPost;
    });

    return NextResponse.json({
      ...post,
      categories: post.postCategories.map((pc) => pc.category),
      tags: post.postTags.map((pt) => pt.tag),
      meta: post.postMeta,
    });
  } catch (error) {
    console.error("Error updating post:", error);
    return NextResponse.json(
      { error: "Failed to update post" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/posts/[id]
 * Delete a post and all associated data (cascades via Prisma schema).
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

    const existingPost = await db.post.findUnique({
      where: { id: params.id },
      select: { id: true, authorId: true },
    });

    if (!existingPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Only allow author, editors, or admins to delete
    const userRole = session.user.role;
    if (
      existingPost.authorId !== session.user.id &&
      userRole !== "ADMIN" &&
      userRole !== "EDITOR"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to delete this post" },
        { status: 403 }
      );
    }

    await db.post.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Post deleted successfully" });
  } catch (error) {
    console.error("Error deleting post:", error);
    return NextResponse.json(
      { error: "Failed to delete post" },
      { status: 500 }
    );
  }
}
