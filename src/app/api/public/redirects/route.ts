import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// ============================================================================
// Redirect Lookup API
//
// Used by middleware to check if a path has an active redirect.
// Returns the redirect target and status code if found.
// ============================================================================

export async function GET(req: NextRequest) {
  try {
    const path = req.nextUrl.searchParams.get("path");

    if (!path) {
      return NextResponse.json({ redirect: null });
    }

    // Get the default site
    const site = await db.site.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (!site) {
      return NextResponse.json({ redirect: null });
    }

    // Look up the redirect by fromPath
    const redirect = await db.redirect.findFirst({
      where: {
        siteId: site.id,
        fromPath: path,
      },
      select: {
        toPath: true,
        statusCode: true,
      },
    });

    return NextResponse.json(
      { redirect: redirect || null },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300",
        },
      }
    );
  } catch (error) {
    console.error("Redirect lookup error:", error);
    return NextResponse.json({ redirect: null });
  }
}
