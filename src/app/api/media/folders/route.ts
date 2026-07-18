import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

interface FolderTreeNode {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: Date;
  children: FolderTreeNode[];
  _count?: { mediaAssets: number };
}

/**
 * Build a tree structure from a flat list of folders.
 */
function buildFolderTree(folders: any[]): FolderTreeNode[] {
  const folderMap = new Map<string, FolderTreeNode>();
  const roots: FolderTreeNode[] = [];

  // First pass: create all nodes
  folders.forEach((folder) => {
    folderMap.set(folder.id, {
      ...folder,
      children: [],
    });
  });

  // Second pass: build the tree
  folders.forEach((folder) => {
    const node = folderMap.get(folder.id)!;
    if (folder.parentId && folderMap.has(folder.parentId)) {
      folderMap.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

/**
 * GET /api/media/folders
 * List folders as a tree structure.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");

    const where: Record<string, unknown> = {};
    if (siteId) {
      where.siteId = siteId;
    }

    const folders = await db.mediaFolder.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { mediaAssets: true },
        },
      },
    });

    const tree = buildFolderTree(folders);

    return NextResponse.json({ folders: tree });
  } catch (error) {
    console.error("Error listing folders:", error);
    return NextResponse.json(
      { error: "Failed to list folders" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/media/folders
 * Create a new folder.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, parentId, siteId } = body;

    if (!name || !siteId) {
      return NextResponse.json(
        { error: "Name and siteId are required" },
        { status: 400 }
      );
    }

    // Check for duplicate folder name within same parent
    const existing = await db.mediaFolder.findFirst({
      where: {
        siteId,
        parentId: parentId || null,
        name,
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A folder with this name already exists in this location" },
        { status: 409 }
      );
    }

    const folder = await db.mediaFolder.create({
      data: {
        siteId,
        parentId: parentId || null,
        name,
      },
      include: {
        _count: {
          select: { mediaAssets: true },
        },
      },
    });

    return NextResponse.json(folder, { status: 201 });
  } catch (error) {
    console.error("Error creating folder:", error);
    return NextResponse.json(
      { error: "Failed to create folder" },
      { status: 500 }
    );
  }
}
