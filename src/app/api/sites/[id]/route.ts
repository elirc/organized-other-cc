import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/sites/[id]
 * Get site details with statistics.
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

    // Verify user has access to this site
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId: params.id },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "You do not have access to this site" },
        { status: 403 }
      );
    }

    const site = await db.site.findUnique({
      where: { id: params.id },
      include: {
        _count: {
          select: {
            posts: true,
            userRoles: true,
            categories: true,
            tags: true,
            mediaAssets: true,
            subscribers: true,
          },
        },
        seoConfig: true,
      },
    });

    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    // Get post stats by status
    const postStats = await db.post.groupBy({
      by: ["status"],
      where: { siteId: params.id },
      _count: { status: true },
    });

    const statusCounts = postStats.reduce(
      (acc, stat) => {
        acc[stat.status] = stat._count.status;
        return acc;
      },
      {} as Record<string, number>
    );

    return NextResponse.json({
      ...site,
      stats: {
        posts: site._count.posts,
        members: site._count.userRoles,
        categories: site._count.categories,
        tags: site._count.tags,
        media: site._count.mediaAssets,
        subscribers: site._count.subscribers,
        postsByStatus: statusCounts,
      },
      userRole: userRole.role,
    });
  } catch (error) {
    console.error("Error fetching site:", error);
    return NextResponse.json(
      { error: "Failed to fetch site" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/sites/[id]
 * Update site settings. Only ADMIN users can update.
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

    // Verify user is an admin of this site
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId: params.id, role: "ADMIN" },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "Only site administrators can update site settings" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, description, domain, logoUrl, faviconUrl, settings } = body;

    const site = await db.site.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(domain !== undefined && { domain }),
        ...(logoUrl !== undefined && { logoUrl }),
        ...(faviconUrl !== undefined && { faviconUrl }),
        ...(settings !== undefined && { settings }),
      },
    });

    return NextResponse.json(site);
  } catch (error) {
    console.error("Error updating site:", error);
    return NextResponse.json(
      { error: "Failed to update site" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/sites/[id]
 * Delete a site and all associated data (cascades via Prisma schema).
 * Only ADMIN users can delete.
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

    // Verify user is an admin of this site
    const userRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId: params.id, role: "ADMIN" },
    });

    if (!userRole) {
      return NextResponse.json(
        { error: "Only site administrators can delete sites" },
        { status: 403 }
      );
    }

    await db.site.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Site deleted successfully" });
  } catch (error) {
    console.error("Error deleting site:", error);
    return NextResponse.json(
      { error: "Failed to delete site" },
      { status: 500 }
    );
  }
}
