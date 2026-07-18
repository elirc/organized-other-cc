import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug } from "@/lib/slug";

/**
 * GET /api/tags
 * List all tags for a site. Include postCount. Support search query param for autocomplete.
 * Query params: siteId (required), search? (for autocomplete)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const search = searchParams.get("search");

    if (!siteId) {
      return NextResponse.json(
        { error: "siteId is required" },
        { status: 400 }
      );
    }

    const tags = await db.tag.findMany({
      where: {
        siteId,
        ...(search
          ? {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            }
          : {}),
      },
      include: {
        _count: {
          select: { postTags: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const result = tags.map((tag) => ({
      id: tag.id,
      siteId: tag.siteId,
      name: tag.name,
      slug: tag.slug,
      postCount: tag._count.postTags,
      createdAt: tag.createdAt,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch tags:", error);
    return NextResponse.json(
      { error: "Failed to fetch tags" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/tags
 * Create a new tag. Prevent duplicates by name + siteId.
 * Body: { name, slug?, siteId }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, slug, siteId } = body;

    if (!name || !siteId) {
      return NextResponse.json(
        { error: "name and siteId are required" },
        { status: 400 }
      );
    }

    // Check for duplicate by name (case-insensitive)
    const existingByName = await db.tag.findFirst({
      where: {
        siteId,
        name: { equals: name, mode: "insensitive" },
      },
      include: {
        _count: { select: { postTags: true } },
      },
    });

    if (existingByName) {
      // Return the existing tag instead of creating a duplicate
      return NextResponse.json({
        id: existingByName.id,
        siteId: existingByName.siteId,
        name: existingByName.name,
        slug: existingByName.slug,
        postCount: existingByName._count.postTags,
        createdAt: existingByName.createdAt,
        alreadyExisted: true,
      });
    }

    // Auto-generate slug from name if not provided
    let tagSlug = slug || generateSlug(name);

    // Ensure slug uniqueness
    let candidate = tagSlug;
    let counter = 1;
    while (true) {
      const existing = await db.tag.findFirst({
        where: { siteId, slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        tagSlug = candidate;
        break;
      }
      counter++;
      candidate = `${tagSlug}-${counter}`;
    }

    const tag = await db.tag.create({
      data: {
        name,
        slug: tagSlug,
        siteId,
      },
      include: {
        _count: { select: { postTags: true } },
      },
    });

    return NextResponse.json(
      {
        id: tag.id,
        siteId: tag.siteId,
        name: tag.name,
        slug: tag.slug,
        postCount: tag._count.postTags,
        createdAt: tag.createdAt,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create tag:", error);
    return NextResponse.json(
      { error: "Failed to create tag" },
      { status: 500 }
    );
  }
}
