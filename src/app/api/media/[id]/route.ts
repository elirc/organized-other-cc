import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { unlink } from "fs/promises";
import path from "path";

/**
 * GET /api/media/[id]
 * Get a single media asset with usage info (which posts reference it).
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

    const asset = await db.mediaAsset.findUnique({
      where: { id: params.id },
      include: {
        uploadedBy: {
          select: { id: true, name: true },
        },
        folder: {
          select: { id: true, name: true },
        },
        posts: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
          },
        },
      },
    });

    if (!asset) {
      return NextResponse.json(
        { error: "Media asset not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ...asset,
      usedInPosts: asset.posts,
    });
  } catch (error) {
    console.error("Error fetching media asset:", error);
    return NextResponse.json(
      { error: "Failed to fetch media asset" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/media/[id]
 * Update alt text, caption, folder of a media asset.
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

    const existing = await db.mediaAsset.findUnique({
      where: { id: params.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Media asset not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { alt, caption, folderId } = body;

    const asset = await db.mediaAsset.update({
      where: { id: params.id },
      data: {
        ...(alt !== undefined && { alt }),
        ...(caption !== undefined && { caption }),
        ...(folderId !== undefined && { folderId: folderId || null }),
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true },
        },
        folder: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(asset);
  } catch (error) {
    console.error("Error updating media asset:", error);
    return NextResponse.json(
      { error: "Failed to update media asset" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/media/[id]
 * Delete a media asset from disk and database.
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

    const asset = await db.mediaAsset.findUnique({
      where: { id: params.id },
      select: { id: true, url: true, thumbnailUrl: true },
    });

    if (!asset) {
      return NextResponse.json(
        { error: "Media asset not found" },
        { status: 404 }
      );
    }

    // Delete files from disk
    try {
      const filePath = path.join(process.cwd(), "public", asset.url);
      await unlink(filePath);

      if (asset.thumbnailUrl) {
        const thumbPath = path.join(process.cwd(), "public", asset.thumbnailUrl);
        await unlink(thumbPath);
      }
    } catch (fileError) {
      console.warn("Failed to delete file from disk:", fileError);
      // Continue with database deletion even if file deletion fails
    }

    // Delete database record
    await db.mediaAsset.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Media asset deleted successfully" });
  } catch (error) {
    console.error("Error deleting media asset:", error);
    return NextResponse.json(
      { error: "Failed to delete media asset" },
      { status: 500 }
    );
  }
}
