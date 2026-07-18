import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { detectSpam } from "@/lib/comment-utils";

/**
 * GET /api/comments
 * List comments with filtering for admin moderation queue.
 * Query params: postId?, status?, search?, page?, limit?
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const siteId = searchParams.get("siteId");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (postId) {
      where.postId = postId;
    }

    if (siteId) {
      where.post = { siteId };
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { content: { contains: search, mode: "insensitive" } },
        { authorName: { contains: search, mode: "insensitive" } },
        { authorEmail: { contains: search, mode: "insensitive" } },
      ];
    }

    const [comments, total, statusCounts] = await Promise.all([
      db.comment.findMany({
        where,
        include: {
          post: {
            select: { id: true, title: true, slug: true, siteId: true },
          },
          author: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          _count: { select: { children: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      db.comment.count({ where }),
      // Get counts per status for the badges
      db.comment.groupBy({
        by: ["status"],
        where: siteId ? { post: { siteId } } : {},
        _count: { status: true },
      }),
    ]);

    const stats = statusCounts.reduce<Record<string, number>>(
      (acc, item) => {
        acc[item.status] = item._count.status;
        acc.total = (acc.total || 0) + item._count.status;
        return acc;
      },
      { total: 0, PENDING: 0, APPROVED: 0, SPAM: 0, TRASH: 0 }
    );

    return NextResponse.json({
      comments: comments.map((comment) => ({
        id: comment.id,
        postId: comment.postId,
        parentId: comment.parentId,
        authorId: comment.authorId,
        authorName: comment.authorName,
        authorEmail: comment.authorEmail,
        authorUrl: comment.authorUrl,
        content: comment.content,
        status: comment.status,
        ipAddress: comment.ipAddress,
        createdAt: comment.createdAt,
        updatedAt: comment.updatedAt,
        post: comment.post,
        author: comment.author,
        replyCount: comment._count.children,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats,
    });
  } catch (error) {
    console.error("Failed to fetch comments:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/comments
 * Create a comment (for public use).
 * Body: { postId, content, authorName?, authorEmail?, authorUrl?, parentId? }
 * Uses session user info if logged in; otherwise requires authorName and authorEmail.
 * Default status: PENDING. Runs basic spam detection.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const body = await request.json();
    const { postId, content, authorName, authorEmail, authorUrl, parentId } =
      body;

    if (!postId || !content) {
      return NextResponse.json(
        { error: "postId and content are required" },
        { status: 400 }
      );
    }

    if (content.trim().length === 0) {
      return NextResponse.json(
        { error: "Comment content cannot be empty" },
        { status: 400 }
      );
    }

    // Verify the post exists
    const post = await db.post.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Determine author info
    let finalAuthorName = authorName;
    let finalAuthorEmail = authorEmail;
    let authorId: string | null = null;

    if (session?.user?.id) {
      const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, name: true, email: true },
      });
      if (user) {
        authorId = user.id;
        finalAuthorName = finalAuthorName || user.name;
        finalAuthorEmail = finalAuthorEmail || user.email;
      }
    }

    if (!finalAuthorName || !finalAuthorEmail) {
      return NextResponse.json(
        { error: "authorName and authorEmail are required for anonymous comments" },
        { status: 400 }
      );
    }

    // Validate parentId if provided (must be a comment on the same post)
    if (parentId) {
      const parentComment = await db.comment.findFirst({
        where: { id: parentId, postId },
      });
      if (!parentComment) {
        return NextResponse.json(
          { error: "Parent comment not found on this post" },
          { status: 400 }
        );
      }
    }

    // Rate limit: max 5 comments per minute from same email
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
    const recentCount = await db.comment.count({
      where: {
        authorEmail: finalAuthorEmail,
        createdAt: { gte: oneMinuteAgo },
      },
    });
    if (recentCount >= 5) {
      return NextResponse.json(
        { error: "Too many comments. Please wait before posting again." },
        { status: 429 }
      );
    }

    // Spam detection
    const spamCheck = detectSpam(content, finalAuthorEmail);
    const status = spamCheck.isSpam ? "SPAM" : "PENDING";

    // Get IP address from headers
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0].trim()
      : request.headers.get("x-real-ip") || null;
    const userAgent = request.headers.get("user-agent") || null;

    const comment = await db.comment.create({
      data: {
        postId,
        parentId: parentId || null,
        authorId,
        authorName: finalAuthorName,
        authorEmail: finalAuthorEmail,
        authorUrl: authorUrl || null,
        content,
        status,
        ipAddress,
        userAgent,
      },
      include: {
        post: { select: { id: true, title: true } },
      },
    });

    return NextResponse.json(
      {
        id: comment.id,
        postId: comment.postId,
        parentId: comment.parentId,
        authorName: comment.authorName,
        content: comment.content,
        status: comment.status,
        createdAt: comment.createdAt,
        ...(spamCheck.isSpam && { spamReasons: spamCheck.reasons }),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create comment:", error);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 }
    );
  }
}
