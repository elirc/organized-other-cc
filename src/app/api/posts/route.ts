import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug, ensureUniqueSlug } from "@/lib/slug";
import { calculateReadingTime } from "@/lib/post-utils";

/**
 * GET /api/posts
 * List posts with filtering, sorting, and pagination.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const categoryId = searchParams.get("categoryId");
    const tagId = searchParams.get("tagId");
    const authorId = searchParams.get("authorId");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const order = searchParams.get("order") || "desc";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const siteId = searchParams.get("siteId");

    // Build where clause
    const where: Record<string, unknown> = {};

    if (siteId) {
      where.siteId = siteId;
    }

    if (status) {
      where.status = status;
    }

    if (authorId) {
      where.authorId = authorId;
    }

    if (categoryId) {
      where.postCategories = {
        some: { categoryId },
      };
    }

    if (tagId) {
      where.postTags = {
        some: { tagId },
      };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { excerpt: { contains: search, mode: "insensitive" } },
      ];
    }

    // Build orderBy
    const validSortFields = ["publishedAt", "createdAt", "title", "updatedAt"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortOrder = order === "asc" ? "asc" : "desc";
    const orderBy = { [sortField]: sortOrder };

    const skip = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      db.post.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          author: {
            select: { id: true, name: true, avatarUrl: true },
          },
          postCategories: {
            include: {
              category: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          postTags: {
            include: {
              tag: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          featuredImage: {
            select: { id: true, url: true, thumbnailUrl: true, alt: true },
          },
        },
      }),
      db.post.count({ where }),
    ]);

    // Transform response to include flat category/tag names
    const transformedPosts = posts.map((post) => ({
      ...post,
      categories: post.postCategories.map((pc) => pc.category),
      tags: post.postTags.map((pt) => pt.tag),
    }));

    return NextResponse.json({
      posts: transformedPosts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error listing posts:", error);
    return NextResponse.json(
      { error: "Failed to list posts" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/posts
 * Create a new post with initial revision.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      title,
      content,
      excerpt,
      status = "DRAFT",
      categoryIds = [],
      tagIds = [],
      featuredImageId,
      scheduledAt,
      siteId,
    } = body;

    if (!title || !siteId) {
      return NextResponse.json(
        { error: "Title and siteId are required" },
        { status: 400 }
      );
    }

    // Generate unique slug
    const baseSlug = generateSlug(title);
    const slug = await ensureUniqueSlug(baseSlug, siteId);

    // Calculate reading time from content
    const readingTime = content ? calculateReadingTime(content) : 0;

    // Determine publishedAt
    let publishedAt: Date | null = null;
    if (status === "PUBLISHED") {
      publishedAt = new Date();
    }

    // Create the post with relations and initial revision in a transaction
    const post = await db.$transaction(async (tx) => {
      const newPost = await tx.post.create({
        data: {
          siteId,
          authorId: session.user.id,
          title,
          slug,
          excerpt: excerpt || null,
          content: content || { type: "doc", content: [] },
          status,
          featuredImageId: featuredImageId || null,
          publishedAt,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          readingTime,
          postCategories: {
            create: categoryIds.map((categoryId: string) => ({
              categoryId,
            })),
          },
          postTags: {
            create: tagIds.map((tagId: string) => ({
              tagId,
            })),
          },
        },
        include: {
          author: {
            select: { id: true, name: true, avatarUrl: true },
          },
          postCategories: {
            include: {
              category: { select: { id: true, name: true, slug: true } },
            },
          },
          postTags: {
            include: {
              tag: { select: { id: true, name: true, slug: true } },
            },
          },
          featuredImage: {
            select: { id: true, url: true, thumbnailUrl: true, alt: true },
          },
        },
      });

      // Create initial revision
      await tx.postRevision.create({
        data: {
          postId: newPost.id,
          authorId: session.user.id,
          title,
          content: content || { type: "doc", content: [] },
          excerpt: excerpt || null,
          revisionNumber: 1,
        },
      });

      return newPost;
    });

    return NextResponse.json(
      {
        ...post,
        categories: post.postCategories.map((pc) => pc.category),
        tags: post.postTags.map((pt) => pt.tag),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating post:", error);
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 }
    );
  }
}
