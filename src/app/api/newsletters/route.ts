import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { postToNewsletterHtml, postToNewsletterText } from "@/lib/newsletter-utils";

/**
 * GET /api/newsletters
 * List newsletters with status, subscriber counts.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get("siteId");
    const status = searchParams.get("status");

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    const where: Record<string, unknown> = { siteId };
    if (status) {
      where.status = status;
    }

    const newsletters = await db.newsletter.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        post: {
          select: { id: true, title: true, slug: true },
        },
        _count: {
          select: { sends: true },
        },
      },
    });

    // Get send stats for each newsletter
    const newslettersWithStats = await Promise.all(
      newsletters.map(async (newsletter) => {
        const sendCounts = await db.newsletterSend.groupBy({
          by: ["status"],
          where: { newsletterId: newsletter.id },
          _count: true,
        });

        const stats = sendCounts.reduce<Record<string, number>>(
          (acc, item) => {
            acc[item.status.toLowerCase()] = item._count;
            return acc;
          },
          {}
        );

        return {
          ...newsletter,
          sendCount: newsletter._count.sends,
          stats: {
            sent: (stats.sent || 0) + (stats.opened || 0) + (stats.clicked || 0),
            opened: (stats.opened || 0) + (stats.clicked || 0),
            clicked: stats.clicked || 0,
            failed: stats.failed || 0,
            bounced: stats.bounced || 0,
          },
        };
      })
    );

    return NextResponse.json(newslettersWithStats);
  } catch (error) {
    console.error("Error listing newsletters:", error);
    return NextResponse.json(
      { error: "Failed to list newsletters" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/newsletters
 * Create newsletter from a post (postId) or custom (subject, htmlContent).
 * Auto-generate text content by stripping HTML.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { siteId, postId, subject, htmlContent } = body;

    if (!siteId) {
      return NextResponse.json({ error: "siteId is required" }, { status: 400 });
    }

    let finalSubject: string;
    let finalHtml: string;
    let finalText: string | null = null;

    if (postId) {
      // Create from post
      const post = await db.post.findUnique({
        where: { id: postId },
        include: {
          author: { select: { name: true } },
          featuredImage: { select: { url: true, alt: true } },
        },
      });

      if (!post) {
        return NextResponse.json({ error: "Post not found" }, { status: 404 });
      }

      const site = await db.site.findUnique({
        where: { id: siteId },
        select: { name: true, domain: true },
      });

      if (!site) {
        return NextResponse.json({ error: "Site not found" }, { status: 404 });
      }

      finalSubject = subject || post.title;
      finalHtml = postToNewsletterHtml(
        {
          title: post.title,
          content: post.content,
          excerpt: post.excerpt,
          author: post.author,
          publishedAt: post.publishedAt,
          slug: post.slug,
        },
        { name: site.name, domain: site.domain }
      );
      finalText = postToNewsletterText({
        title: post.title,
        content: post.content,
        excerpt: post.excerpt,
        author: post.author,
        publishedAt: post.publishedAt,
        slug: post.slug,
      });
    } else if (subject && htmlContent) {
      // Custom newsletter
      finalSubject = subject;
      finalHtml = htmlContent;
      // Strip HTML for text version
      finalText = htmlContent.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    } else {
      return NextResponse.json(
        { error: "Either postId or subject+htmlContent is required" },
        { status: 400 }
      );
    }

    const newsletter = await db.newsletter.create({
      data: {
        siteId,
        postId: postId || null,
        subject: finalSubject,
        htmlContent: finalHtml,
        textContent: finalText,
        status: "DRAFT",
      },
    });

    return NextResponse.json(newsletter, { status: 201 });
  } catch (error) {
    console.error("Error creating newsletter:", error);
    return NextResponse.json(
      { error: "Failed to create newsletter" },
      { status: 500 }
    );
  }
}
