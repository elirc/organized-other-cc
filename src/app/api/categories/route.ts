import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug } from "@/lib/slug";

/**
 * GET /api/categories
 * List all categories for a site as a flat list with parentId and postCount.
 * Query params: siteId (required)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");

    if (!siteId) {
      return NextResponse.json(
        { error: "siteId is required" },
        { status: 400 }
      );
    }

    const categories = await db.category.findMany({
      where: { siteId },
      include: {
        _count: {
          select: { postCategories: true },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    const result = categories.map((category) => ({
      id: category.id,
      siteId: category.siteId,
      parentId: category.parentId,
      name: category.name,
      slug: category.slug,
      description: category.description,
      sortOrder: category.sortOrder,
      postCount: category._count.postCategories,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch categories:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/categories
 * Create a new category.
 * Body: { name, slug?, description?, parentId?, siteId, sortOrder? }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, slug, description, parentId, siteId, sortOrder } = body;

    if (!name || !siteId) {
      return NextResponse.json(
        { error: "name and siteId are required" },
        { status: 400 }
      );
    }

    // Auto-generate slug from name if not provided
    let categorySlug = slug || generateSlug(name);

    // Ensure slug is unique within the site
    let candidate = categorySlug;
    let counter = 1;
    while (true) {
      const existing = await db.category.findFirst({
        where: { siteId, slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        categorySlug = candidate;
        break;
      }
      counter++;
      candidate = `${categorySlug}-${counter}`;
    }

    // Validate parentId if provided
    if (parentId) {
      const parentExists = await db.category.findFirst({
        where: { id: parentId, siteId },
      });
      if (!parentExists) {
        return NextResponse.json(
          { error: "Parent category not found" },
          { status: 400 }
        );
      }
    }

    const category = await db.category.create({
      data: {
        name,
        slug: categorySlug,
        description: description || null,
        parentId: parentId || null,
        siteId,
        sortOrder: sortOrder ?? 0,
      },
      include: {
        _count: {
          select: { postCategories: true },
        },
      },
    });

    return NextResponse.json(
      {
        id: category.id,
        siteId: category.siteId,
        parentId: category.parentId,
        name: category.name,
        slug: category.slug,
        description: category.description,
        sortOrder: category.sortOrder,
        postCount: category._count.postCategories,
        createdAt: category.createdAt,
        updatedAt: category.updatedAt,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create category:", error);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
