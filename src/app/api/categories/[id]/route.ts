import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug } from "@/lib/slug";

/**
 * PUT /api/categories/[id]
 * Update a category's name, slug, description, parentId, or sortOrder.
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
    const { name, slug, description, parentId, sortOrder } = body;

    // Verify category exists
    const existing = await db.category.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    // Prevent setting parentId to self or a descendant (circular reference)
    if (parentId === id) {
      return NextResponse.json(
        { error: "A category cannot be its own parent" },
        { status: 400 }
      );
    }

    if (parentId) {
      // Check for circular reference by walking up the parent chain of the target parent
      let currentParentId: string | null = parentId;
      while (currentParentId) {
        if (currentParentId === id) {
          return NextResponse.json(
            { error: "Cannot move category to one of its own descendants" },
            { status: 400 }
          );
        }
        const parent = await db.category.findUnique({
          where: { id: currentParentId },
          select: { parentId: true },
        });
        currentParentId = parent?.parentId ?? null;
      }
    }

    // Handle slug: auto-generate if name changed but slug not provided
    let newSlug = slug;
    if (name && !slug) {
      newSlug = generateSlug(name);
    }

    // Ensure slug uniqueness if slug is being changed
    if (newSlug && newSlug !== existing.slug) {
      let candidate = newSlug;
      let counter = 1;
      while (true) {
        const slugExists = await db.category.findFirst({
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

    const updated = await db.category.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(newSlug !== undefined && { slug: newSlug }),
        ...(description !== undefined && { description }),
        ...(parentId !== undefined && { parentId: parentId || null }),
        ...(sortOrder !== undefined && { sortOrder }),
      },
      include: {
        _count: {
          select: { postCategories: true },
        },
      },
    });

    return NextResponse.json({
      id: updated.id,
      siteId: updated.siteId,
      parentId: updated.parentId,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      sortOrder: updated.sortOrder,
      postCount: updated._count.postCategories,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    });
  } catch (error) {
    console.error("Failed to update category:", error);
    return NextResponse.json(
      { error: "Failed to update category" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/categories/[id]
 * Delete a category. If it has children, reassign them to the deleted category's parent.
 * Query param: ?force=true to delete even if it has posts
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

    const category = await db.category.findUnique({
      where: { id },
      include: {
        children: { select: { id: true } },
        _count: { select: { postCategories: true } },
      },
    });

    if (!category) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    // Reassign children to the deleted category's parent (or make them root)
    if (category.children.length > 0) {
      await db.category.updateMany({
        where: { parentId: id },
        data: { parentId: category.parentId },
      });
    }

    // Delete the category (PostCategory join records will cascade)
    await db.category.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Category deleted",
      childrenReassigned: category.children.length,
      postsAffected: category._count.postCategories,
    });
  } catch (error) {
    console.error("Failed to delete category:", error);
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
