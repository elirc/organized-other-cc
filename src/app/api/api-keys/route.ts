import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateApiKey } from "@/lib/api-key-utils";

/**
 * GET /api/api-keys
 * List API keys for a site. Shows prefix, name, dates - never the full key.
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

    // Verify user has admin access to the site
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId, role: "ADMIN" },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "Only administrators can manage API keys" },
        { status: 403 }
      );
    }

    const apiKeys = await db.aPIKey.findMany({
      where: { siteId },
      select: {
        id: true,
        name: true,
        prefix: true,
        permissions: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ apiKeys });
  } catch (error) {
    console.error("Error listing API keys:", error);
    return NextResponse.json(
      { error: "Failed to list API keys" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/api-keys
 * Create a new API key. Returns the plain key only once.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { siteId, name, permissions, expiresAt } = body;

    if (!siteId || !name) {
      return NextResponse.json(
        { error: "siteId and name are required" },
        { status: 400 }
      );
    }

    // Verify user has admin access
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId, role: "ADMIN" },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "Only administrators can create API keys" },
        { status: 403 }
      );
    }

    // Generate the key
    const { key, prefix, hash } = generateApiKey();

    const apiKey = await db.aPIKey.create({
      data: {
        siteId,
        name,
        keyHash: hash,
        prefix,
        permissions: permissions || [],
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        permissions: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    // Return the plain key only on creation
    return NextResponse.json(
      {
        ...apiKey,
        key, // This is the only time the full key is returned
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating API key:", error);
    return NextResponse.json(
      { error: "Failed to create API key" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/api-keys
 * Revoke (delete) an API key by id.
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const siteId = searchParams.get("siteId");

    if (!id || !siteId) {
      return NextResponse.json(
        { error: "id and siteId are required" },
        { status: 400 }
      );
    }

    // Verify user has admin access
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId, role: "ADMIN" },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "Only administrators can revoke API keys" },
        { status: 403 }
      );
    }

    const existing = await db.aPIKey.findUnique({
      where: { id },
      select: { siteId: true },
    });

    if (!existing || existing.siteId !== siteId) {
      return NextResponse.json(
        { error: "API key not found" },
        { status: 404 }
      );
    }

    await db.aPIKey.delete({ where: { id } });

    return NextResponse.json({ message: "API key revoked successfully" });
  } catch (error) {
    console.error("Error revoking API key:", error);
    return NextResponse.json(
      { error: "Failed to revoke API key" },
      { status: 500 }
    );
  }
}
