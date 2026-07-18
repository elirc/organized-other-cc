import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * GET /api/sites/[id]/members
 * List all members (users with UserRole) for a site.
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

    const members = await db.userRole.findMany({
      where: { siteId: params.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const formatted = members.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      createdAt: m.createdAt,
      user: m.user,
    }));

    return NextResponse.json({ members: formatted });
  } catch (error) {
    console.error("Error listing site members:", error);
    return NextResponse.json(
      { error: "Failed to list site members" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sites/[id]/members
 * Add a member to the site with a specified role.
 * Only ADMIN or EDITOR can add members.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user is admin or editor
    const currentRole = await db.userRole.findFirst({
      where: {
        userId: session.user.id,
        siteId: params.id,
        role: { in: ["ADMIN", "EDITOR"] },
      },
    });

    if (!currentRole) {
      return NextResponse.json(
        { error: "Only administrators and editors can add members" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { email, role } = body;

    if (!email || !role) {
      return NextResponse.json(
        { error: "Email and role are required" },
        { status: 400 }
      );
    }

    const validRoles = ["ADMIN", "EDITOR", "AUTHOR", "CONTRIBUTOR", "SUBSCRIBER"];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400 }
      );
    }

    // Only admins can add other admins
    if (role === "ADMIN" && currentRole.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can assign the ADMIN role" },
        { status: 403 }
      );
    }

    // Find user by email
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, avatarUrl: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "No user found with that email address" },
        { status: 404 }
      );
    }

    // Check if user already has a role on this site
    const existingRole = await db.userRole.findFirst({
      where: { userId: user.id, siteId: params.id },
    });

    if (existingRole) {
      return NextResponse.json(
        { error: "User already has a role on this site" },
        { status: 409 }
      );
    }

    const newRole = await db.userRole.create({
      data: {
        userId: user.id,
        siteId: params.id,
        role,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json(
      {
        id: newRole.id,
        userId: newRole.userId,
        role: newRole.role,
        createdAt: newRole.createdAt,
        user: newRole.user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error adding site member:", error);
    return NextResponse.json(
      { error: "Failed to add site member" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/sites/[id]/members
 * Change a member's role. Body: { userRoleId, role }
 * Only ADMIN can change roles.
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

    // Verify user is admin
    const currentRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId: params.id, role: "ADMIN" },
    });

    if (!currentRole) {
      return NextResponse.json(
        { error: "Only administrators can change member roles" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userRoleId, role } = body;

    if (!userRoleId || !role) {
      return NextResponse.json(
        { error: "userRoleId and role are required" },
        { status: 400 }
      );
    }

    const validRoles = ["ADMIN", "EDITOR", "AUTHOR", "CONTRIBUTOR", "SUBSCRIBER"];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400 }
      );
    }

    // Prevent admin from changing their own role (safety)
    const targetRole = await db.userRole.findUnique({
      where: { id: userRoleId },
    });

    if (!targetRole || targetRole.siteId !== params.id) {
      return NextResponse.json(
        { error: "Member not found on this site" },
        { status: 404 }
      );
    }

    if (targetRole.userId === session.user.id) {
      return NextResponse.json(
        { error: "You cannot change your own role" },
        { status: 400 }
      );
    }

    const updated = await db.userRole.update({
      where: { id: userRoleId },
      data: { role },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({
      id: updated.id,
      userId: updated.userId,
      role: updated.role,
      createdAt: updated.createdAt,
      user: updated.user,
    });
  } catch (error) {
    console.error("Error changing member role:", error);
    return NextResponse.json(
      { error: "Failed to change member role" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/sites/[id]/members
 * Remove a member from the site. Body: { userRoleId }
 * Only ADMIN can remove members.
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

    // Verify user is admin
    const currentRole = await db.userRole.findFirst({
      where: { userId: session.user.id, siteId: params.id, role: "ADMIN" },
    });

    if (!currentRole) {
      return NextResponse.json(
        { error: "Only administrators can remove members" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const userRoleId = searchParams.get("userRoleId");

    if (!userRoleId) {
      return NextResponse.json(
        { error: "userRoleId is required" },
        { status: 400 }
      );
    }

    const targetRole = await db.userRole.findUnique({
      where: { id: userRoleId },
    });

    if (!targetRole || targetRole.siteId !== params.id) {
      return NextResponse.json(
        { error: "Member not found on this site" },
        { status: 404 }
      );
    }

    // Prevent removing yourself
    if (targetRole.userId === session.user.id) {
      return NextResponse.json(
        { error: "You cannot remove yourself from the site" },
        { status: 400 }
      );
    }

    await db.userRole.delete({ where: { id: userRoleId } });

    return NextResponse.json({ message: "Member removed successfully" });
  } catch (error) {
    console.error("Error removing site member:", error);
    return NextResponse.json(
      { error: "Failed to remove site member" },
      { status: 500 }
    );
  }
}
