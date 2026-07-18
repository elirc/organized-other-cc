import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * POST /api/public/subscribe
 * Public endpoint for newsletter subscription.
 * Creates a Subscriber record linked to the default site.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // Get the default site (first site)
    const site = await db.site.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (!site) {
      return NextResponse.json(
        { error: "Site not configured" },
        { status: 500 }
      );
    }

    // Check if already subscribed
    const existing = await db.subscriber.findUnique({
      where: {
        siteId_email: {
          siteId: site.id,
          email: email.toLowerCase(),
        },
      },
    });

    if (existing) {
      if (existing.status === "ACTIVE") {
        return NextResponse.json(
          { message: "Already subscribed" },
          { status: 200 }
        );
      }

      // Re-activate unsubscribed user
      await db.subscriber.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          unsubscribedAt: null,
          subscribedAt: new Date(),
        },
      });

      return NextResponse.json(
        { message: "Subscription reactivated" },
        { status: 200 }
      );
    }

    // Create new subscriber
    await db.subscriber.create({
      data: {
        siteId: site.id,
        email: email.toLowerCase(),
        status: "ACTIVE",
      },
    });

    return NextResponse.json(
      { message: "Subscribed successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Subscribe error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
