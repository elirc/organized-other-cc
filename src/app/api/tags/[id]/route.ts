import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug } from "@/lib/slug";

/**
 * PUT /api/tags/[id]
 * Update a tag's name and/or slug.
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
    const { name, slug } = body;

    const existing = await db.tag.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // Handle slug: auto-generate from name if name changed but slug not provided
    let newSlug = slug;
    if (name && !slug) {
      newSlug = generateSlug(name);
    }

    // Ensure slug uniqueness if changing
    if (newSlug && newSlug !== existing.slug) {
      let candidate = newSlug;
      let counter = 1;
      while (true) {
        const slugExists = await db.tag.findFirst({
          where: {
            siteId: existing.siteId,
            slug: candidate,
            NOT: { id },
          },
          select: { id: true },
        });
        if (!slugExists) {
          newSlug = candidate;
          break;
        }
        counter++;
        candidate = `${newSlug}-${counter}`;
      }
    }

    // Check for name duplicates (case-insensitive)
    if (name && name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await db.tag.findFirst({
        where: {
          siteId: existing.siteId,
          name: { equals: name, mode: "insensitive" },
          NOT: { id },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "A tag with this name already exists" },
          { status: 409 }
        );
      }
    }

    const updated = await db.tag.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(newSlug !== undefined && { slug: newSlug }),
      },
      include: {
        _count: { select: { postTags: true } },
      },
    });

    return NextResponse.json({
      id: updated.id,
      siteId: updated.siteId,
      name: updated.name,
      slug: updated.slug,
      postCount: updated._count.postTags,
      createdAt: updated.createdAt,
    });
  } catch (error) {
    console.error("Failed to update tag:", error);
    return NextResponse.json(
      { error: "Failed to update tag" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/tags/[id]
 * Delete a tag and remove all PostTag associations (handled by cascade).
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

    const tag = await db.tag.findUnique({
      where: { id },
      include: {
        _count: { select: { postTags: true } },
      },
    });

    if (!tag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // Delete the tag (PostTag join records will cascade delete)
    await db.tag.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Tag deleted",
      postsAffected: tag._count.postTags,
    });
  } catch (error) {
    console.error("Failed to delete tag:", error);
    return NextResponse.json(
      { error: "Failed to delete tag" },
      { status: 500 }
    );
  }
}
