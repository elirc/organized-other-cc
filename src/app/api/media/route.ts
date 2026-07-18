import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";

/**
 * GET /api/media
 * List media assets with filtering and pagination.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const mimeType = searchParams.get("mimeType");
    const folderId = searchParams.get("folderId");
    const search = searchParams.get("search");
    const siteId = searchParams.get("siteId");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "30", 10);

    const where: Record<string, unknown> = {};

    if (siteId) {
      where.siteId = siteId;
    }

    if (mimeType) {
      if (mimeType === "image") {
        where.mimeType = { startsWith: "image/" };
      } else if (mimeType === "video") {
        where.mimeType = { startsWith: "video/" };
      } else if (mimeType === "document") {
        where.mimeType = {
          in: [
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain",
            "text/csv",
          ],
        };
      } else {
        where.mimeType = mimeType;
      }
    }

    if (folderId) {
      where.folderId = folderId === "root" ? null : folderId;
    }

    if (search) {
      where.OR = [
        { filename: { contains: search, mode: "insensitive" } },
        { originalName: { contains: search, mode: "insensitive" } },
        { alt: { contains: search, mode: "insensitive" } },
        { caption: { contains: search, mode: "insensitive" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [assets, total] = await Promise.all([
      db.mediaAsset.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          uploadedBy: {
            select: { id: true, name: true },
          },
          folder: {
            select: { id: true, name: true },
          },
        },
      }),
      db.mediaAsset.count({ where }),
    ]);

    return NextResponse.json({
      assets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error listing media:", error);
    return NextResponse.json(
      { error: "Failed to list media assets" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/media
 * Handle file upload via FormData. Saves file, generates thumbnail for images.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const siteId = formData.get("siteId") as string | null;
    const folderId = (formData.get("folderId") as string) || null;
    const alt = (formData.get("alt") as string) || null;
    const caption = (formData.get("caption") as string) || null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!siteId) {
      return NextResponse.json(
        { error: "siteId is required" },
        { status: 400 }
      );
    }

    // Prepare upload directory: public/uploads/{year}/{month}/
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, "0");
    const uploadDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      year,
      month
    );

    await mkdir(uploadDir, { recursive: true });

    // Generate unique filename
    const ext = path.extname(file.name);
    const uniqueName = `${uuidv4()}${ext}`;
    const filePath = path.join(uploadDir, uniqueName);

    // Write the file
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filePath, buffer);

    const fileUrl = `/uploads/${year}/${month}/${uniqueName}`;
    let thumbnailUrl: string | null = null;
    let width: number | null = null;
    let height: number | null = null;

    // Generate thumbnail for images
    if (file.type.startsWith("image/")) {
      try {
        const sharp = (await import("sharp")).default;
        const metadata = await sharp(buffer).metadata();
        width = metadata.width || null;
        height = metadata.height || null;

        // Generate thumbnail (300px wide)
        const thumbName = `thumb_${uniqueName}`;
        const thumbPath = path.join(uploadDir, thumbName);
        await sharp(buffer)
          .resize(300, null, { withoutEnlargement: true })
          .toFile(thumbPath);

        thumbnailUrl = `/uploads/${year}/${month}/${thumbName}`;
      } catch (sharpError) {
        console.warn("Failed to process image with sharp:", sharpError);
        // Continue without thumbnail
      }
    }

    // Create database record
    const asset = await db.mediaAsset.create({
      data: {
        siteId,
        folderId: folderId || null,
        filename: uniqueName,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        width,
        height,
        url: fileUrl,
        thumbnailUrl,
        alt,
        caption,
        uploadedById: session.user.id,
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

    return NextResponse.json(asset, { status: 201 });
  } catch (error) {
    console.error("Error uploading media:", error);
    return NextResponse.json(
      { error: "Failed to upload media" },
      { status: 500 }
    );
  }
}
