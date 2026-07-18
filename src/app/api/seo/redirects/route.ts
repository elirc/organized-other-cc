import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { validateRedirect } from "@/lib/seo-utils";

/**
 * GET /api/seo/redirects
 * List all redirects for site.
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
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    const redirects = await db.redirect.findMany({
      where: { siteId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(redirects);
  } catch (error) {
    console.error("Error fetching redirects:", error);
    return NextResponse.json(
      { error: "Failed to fetch redirects" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/seo/redirects
 * Create redirect (fromPath, toPath, statusCode).
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { siteId, fromPath, toPath, statusCode = 301 } = body;

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    // Validate the redirect
    const validation = validateRedirect(fromPath, toPath);
    if (!validation.valid) {
      return NextResponse.json(
        { error: "Invalid redirect", details: validation.errors },
        { status: 400 }
      );
    }

    // Validate status code
    if (![301, 302, 307, 308].includes(statusCode)) {
      return NextResponse.json(
        { error: "Invalid status code. Must be 301, 302, 307, or 308." },
        { status: 400 }
      );
    }

    // Check for duplicate
    const existing = await db.redirect.findUnique({
      where: { siteId_fromPath: { siteId, fromPath } },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A redirect from this path already exists" },
        { status: 409 }
      );
    }

    const redirect = await db.redirect.create({
      data: {
        siteId,
        fromPath,
        toPath,
        statusCode,
      },
    });

    return NextResponse.json(redirect, { status: 201 });
  } catch (error) {
    console.error("Error creating redirect:", error);
    return NextResponse.json(
      { error: "Failed to create redirect" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/seo/redirects
 * Delete redirect (with id in body).
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    await db.redirect.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting redirect:", error);
    return NextResponse.json(
      { error: "Failed to delete redirect" },
      { status: 500 }
    );
  }
}
