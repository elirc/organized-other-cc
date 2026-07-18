import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import slugify from "slugify";

/**
 * GET /api/blocks
 * List reusable blocks for a site. Optionally filter by type.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const type = searchParams.get("type");

    if (!siteId) {
      return NextResponse.json(
        { error: "siteId is required" },
        { status: 400 }
      );
    }

    const where: Record<string, unknown> = { siteId };
    if (type && (type === "REUSABLE_BLOCK" || type === "PAGE_TEMPLATE")) {
      where.type = type;
    }

    const blocks = await db.block.findMany({
      where,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ blocks });
  } catch (error) {
    console.error("Error listing blocks:", error);
    return NextResponse.json(
      { error: "Failed to list blocks" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/blocks
 * Create a reusable block or page template.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { siteId, name, content, type, description } = body;

    if (!siteId || !name || !type) {
      return NextResponse.json(
        { error: "siteId, name, and type are required" },
        { status: 400 }
      );
    }

    if (type !== "REUSABLE_BLOCK" && type !== "PAGE_TEMPLATE") {
      return NextResponse.json(
        { error: "Type must be REUSABLE_BLOCK or PAGE_TEMPLATE" },
        { status: 400 }
      );
    }

    // Generate unique slug
    const baseSlug = slugify(name, { lower: true, strict: true });
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const existing = await db.block.findFirst({
        where: { siteId, slug },
        select: { id: true },
      });
      if (!existing) break;
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    const block = await db.block.create({
      data: {
        siteId,
        name,
        slug,
        content: content || { type: "doc", content: [] },
        type,
        description: description || null,
      },
    });

    return NextResponse.json(block, { status: 201 });
  } catch (error) {
    console.error("Error creating block:", error);
    return NextResponse.json(
      { error: "Failed to create block" },
      { status: 500 }
    );
  }
}
