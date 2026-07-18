import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import slugify from "slugify";

/**
 * GET /api/sites
 * List all sites the current user has roles on.
 * Includes post count and member count for each site.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Find all sites where the user has a role
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      select: { siteId: true, role: true },
    });

    const siteIds = userRoles.map((ur) => ur.siteId);

    if (siteIds.length === 0) {
      return NextResponse.json({ sites: [] });
    }

    const sites = await db.site.findMany({
      where: { id: { in: siteIds } },
      include: {
        _count: {
          select: {
            posts: true,
            userRoles: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    const sitesWithRole = sites.map((site) => {
      const userRole = userRoles.find((ur) => ur.siteId === site.id);
      return {
        id: site.id,
        name: site.name,
        slug: site.slug,
        domain: site.domain,
        description: site.description,
        logoUrl: site.logoUrl,
        faviconUrl: site.faviconUrl,
        settings: site.settings,
        createdAt: site.createdAt,
        updatedAt: site.updatedAt,
        postCount: site._count.posts,
        memberCount: site._count.userRoles,
        userRole: userRole?.role || null,
      };
    });

    return NextResponse.json({ sites: sitesWithRole });
  } catch (error) {
    console.error("Error listing sites:", error);
    return NextResponse.json(
      { error: "Failed to list sites" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sites
 * Create a new site. Only ADMINs can create sites.
 * Auto-creates an ADMIN UserRole for the creator and a default SEOConfig.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is an ADMIN on any site (or first site creation)
    const existingAdminRole = await db.userRole.findFirst({
      where: { userId: session.user.id, role: "ADMIN" },
    });

    // Allow site creation if user has no sites yet (first site) or is an admin
    const totalSites = await db.userRole.count({
      where: { userId: session.user.id },
    });

    if (totalSites > 0 && !existingAdminRole) {
      return NextResponse.json(
        { error: "Only administrators can create new sites" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, slug: customSlug, domain, description } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Site name is required" },
        { status: 400 }
      );
    }

    // Generate slug from name if not provided
    const baseSlug = customSlug || slugify(name, { lower: true, strict: true });

    // Ensure slug is unique
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const existing = await db.site.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!existing) break;
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    // Create site with admin role and default SEO config in a transaction
    const site = await db.$transaction(async (tx) => {
      const newSite = await tx.site.create({
        data: {
          name,
          slug,
          domain: domain || null,
          description: description || null,
          settings: {},
        },
      });

      // Create ADMIN role for the creator
      await tx.userRole.create({
        data: {
          userId: session.user.id,
          siteId: newSite.id,
          role: "ADMIN",
        },
      });

      // Create default SEO config
      await tx.sEOConfig.create({
        data: {
          siteId: newSite.id,
          defaultTitle: name,
          titleTemplate: `%s | ${name}`,
          robots: "index, follow",
        },
      });

      return newSite;
    });

    return NextResponse.json(
      {
        ...site,
        postCount: 0,
        memberCount: 1,
        userRole: "ADMIN",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating site:", error);
    return NextResponse.json(
      { error: "Failed to create site" },
      { status: 500 }
    );
  }
}
