import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import nodemailer from "nodemailer";

/**
 * POST /api/newsletters/[id]/send
 * Send newsletter to all active subscribers.
 * Create NewsletterSend records. Use nodemailer to send.
 * Update newsletter status to SENDING then SENT.
 * Uses Promise.allSettled for batch sending.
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

    const newsletter = await db.newsletter.findUnique({
      where: { id: params.id },
      include: {
        site: { select: { id: true, name: true, domain: true } },
      },
    });

    if (!newsletter) {
      return NextResponse.json({ error: "Newsletter not found" }, { status: 404 });
    }

    if (newsletter.status === "SENT" || newsletter.status === "SENDING") {
      return NextResponse.json(
        { error: "Newsletter has already been sent or is currently sending" },
        { status: 400 }
      );
    }

    // Get all active subscribers
    const subscribers = await db.subscriber.findMany({
      where: {
        siteId: newsletter.siteId,
        status: "ACTIVE",
      },
    });

    if (subscribers.length === 0) {
      return NextResponse.json(
        { error: "No active subscribers to send to" },
        { status: 400 }
      );
    }

    // Update status to SENDING
    await db.newsletter.update({
      where: { id: params.id },
      data: { status: "SENDING" },
    });

    // Create NewsletterSend records for all subscribers
    await db.newsletterSend.createMany({
      data: subscribers.map((sub) => ({
        newsletterId: newsletter.id,
        subscriberId: sub.id,
        status: "PENDING",
      })),
      skipDuplicates: true,
    });

    // Configure nodemailer transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "localhost",
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
    });

    const fromAddress =
      process.env.SMTP_FROM || `${newsletter.site.name} <noreply@${newsletter.site.domain || "example.com"}>`;

    // Send emails using Promise.allSettled for batch sending
    const sendResults = await Promise.allSettled(
      subscribers.map(async (subscriber) => {
        try {
          await transporter.sendMail({
            from: fromAddress,
            to: subscriber.email,
            subject: newsletter.subject,
            html: newsletter.htmlContent,
            text: newsletter.textContent || undefined,
          });

          // Update send status to SENT
          await db.newsletterSend.updateMany({
            where: {
              newsletterId: newsletter.id,
              subscriberId: subscriber.id,
            },
            data: {
              status: "SENT",
              sentAt: new Date(),
            },
          });

          return { email: subscriber.email, success: true };
        } catch (emailError) {
          // Update send status to FAILED
          await db.newsletterSend.updateMany({
            where: {
              newsletterId: newsletter.id,
              subscriberId: subscriber.id,
            },
            data: {
              status: "FAILED",
            },
          });

          return { email: subscriber.email, success: false, error: String(emailError) };
        }
      })
    );

    // Count results
    const succeeded = sendResults.filter(
      (r) => r.status === "fulfilled" && r.value.success
    ).length;
    const failed = sendResults.length - succeeded;

    // Update newsletter status to SENT
    await db.newsletter.update({
      where: { id: params.id },
      data: {
        status: "SENT",
        sentAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      totalSubscribers: subscribers.length,
      sent: succeeded,
      failed,
    });
  } catch (error) {
    console.error("Error sending newsletter:", error);

    // Try to reset status on error
    try {
      await db.newsletter.update({
        where: { id: params.id },
        data: { status: "DRAFT" },
      });
    } catch {
      // Ignore update error
    }

    return NextResponse.json(
      { error: "Failed to send newsletter" },
      { status: 500 }
    );
  }
}
