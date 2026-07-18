import { withAuth } from "next-auth/middleware";
import { NextRequest, NextResponse } from "next/server";

// ============================================================================
// Combined Middleware
//
// Handles BOTH:
// 1. Auth protection for /admin/* routes (via next-auth)
// 2. Redirect handling for /blog/* paths (checks Redirect model in DB)
//
// The middleware matcher covers /admin/:path*, /blog/:path*, and /api/v1/:path*
// ============================================================================

/**
 * Check for redirects by calling an internal API endpoint.
 * This avoids importing Prisma directly in middleware (Edge runtime).
 * Falls back to allowing the request if redirect check fails.
 */
async function checkRedirect(req: NextRequest): Promise<NextResponse | null> {
  const { pathname } = req.nextUrl;

  // Only check redirects for blog paths (not API or admin)
  if (!pathname.startsWith("/blog")) {
    return null;
  }

  try {
    // Build the URL for the redirect lookup API
    const baseUrl = req.nextUrl.origin;
    const response = await fetch(
      `${baseUrl}/api/public/redirects?path=${encodeURIComponent(pathname)}`,
      {
        headers: { "x-middleware-check": "1" },
        // Short timeout to not block requests
        signal: AbortSignal.timeout(2000),
      }
    );

    if (response.ok) {
      const data = await response.json();
      if (data.redirect) {
        const destination = data.redirect.toPath.startsWith("http")
          ? data.redirect.toPath
          : `${baseUrl}${data.redirect.toPath}`;

        return NextResponse.redirect(destination, {
          status: data.redirect.statusCode || 301,
        });
      }
    }
  } catch {
    // Silently fail - don't block the request if redirect check fails
  }

  return null;
}

export default withAuth(
  async function middleware(req) {
    const { pathname } = req.nextUrl;

    // Check for redirects on blog paths
    if (pathname.startsWith("/blog")) {
      const redirectResponse = await checkRedirect(req);
      if (redirectResponse) {
        return redirectResponse;
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized({ token, req }) {
        const { pathname } = req.nextUrl;

        // Allow auth-related routes
        if (pathname.startsWith("/api/auth")) {
          return true;
        }

        // Allow public routes
        if (
          pathname === "/" ||
          pathname.startsWith("/blog") ||
          pathname.startsWith("/api/public") ||
          pathname.startsWith("/api/rss") ||
          pathname.startsWith("/api/v1")
        ) {
          return true;
        }

        // Allow login page
        if (pathname === "/login") {
          return true;
        }

        // Protect /admin/* routes - require a valid token
        if (pathname.startsWith("/admin")) {
          return !!token;
        }

        // Allow everything else
        return true;
      },
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon)
     * - public files (images, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
