import Link from "next/link";
import { db } from "@/lib/db";

// ============================================================================
// Public Layout
//
// Provides the header and footer for all public-facing blog pages.
// Clean, readable typography with a focus on content consumption.
// ============================================================================

async function getSiteData() {
  const site = await db.site.findFirst({
    orderBy: { createdAt: "asc" },
    include: {
      seoConfig: true,
    },
  });
  return site;
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = await getSiteData();
  const siteName = site?.name || "Blog";

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo / Site Name */}
            <div className="flex items-center gap-8">
              <Link
                href="/blog"
                className="flex items-center gap-2 text-xl font-bold text-gray-900 hover:text-brand-600 transition-colors"
              >
                {site?.logoUrl ? (
                  <img
                    src={site.logoUrl}
                    alt={siteName}
                    className="h-8 w-auto"
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center">
                      <span className="text-white font-bold text-sm">
                        {siteName.charAt(0)}
                      </span>
                    </div>
                    <span>{siteName}</span>
                  </div>
                )}
              </Link>

              {/* Navigation */}
              <nav className="hidden md:flex items-center gap-6">
                <Link
                  href="/blog"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                >
                  Home
                </Link>
                <Link
                  href="/blog"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                >
                  Blog
                </Link>
                <Link
                  href="/blog/category"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                >
                  Categories
                </Link>
              </nav>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-4">
              <Link
                href="/api/rss"
                className="text-gray-400 hover:text-orange-500 transition-colors"
                title="RSS Feed"
                target="_blank"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.18 15.64a2.18 2.18 0 012.18 2.18C8.36 19 7.38 20 6.18 20C5 20 4 19 4 17.82a2.18 2.18 0 012.18-2.18M4 4.44A15.56 15.56 0 0119.56 20h-2.83A12.73 12.73 0 004 7.27V4.44m0 5.66a9.9 9.9 0 019.9 9.9h-2.83A7.07 7.07 0 004 12.93V10.1z" />
                </svg>
              </Link>

              {/* Mobile menu button */}
              <div className="md:hidden">
                <Link
                  href="/blog"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Menu
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-gray-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* About */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">
                {siteName}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                {site?.description ||
                  "A modern blog powered by our CMS platform."}
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">
                Quick Links
              </h3>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/blog"
                    className="text-sm text-gray-600 hover:text-brand-600 transition-colors"
                  >
                    Latest Posts
                  </Link>
                </li>
                <li>
                  <Link
                    href="/blog/category"
                    className="text-sm text-gray-600 hover:text-brand-600 transition-colors"
                  >
                    Categories
                  </Link>
                </li>
                <li>
                  <Link
                    href="/api/rss"
                    className="text-sm text-gray-600 hover:text-brand-600 transition-colors"
                  >
                    RSS Feed
                  </Link>
                </li>
              </ul>
            </div>

            {/* Connect */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">
                Connect
              </h3>
              <p className="text-sm text-gray-600 mb-3">
                Subscribe to our RSS feed to stay updated with the latest
                articles.
              </p>
              <Link
                href="/api/rss"
                className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-800 transition-colors"
                target="_blank"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.18 15.64a2.18 2.18 0 012.18 2.18C8.36 19 7.38 20 6.18 20C5 20 4 19 4 17.82a2.18 2.18 0 012.18-2.18M4 4.44A15.56 15.56 0 0119.56 20h-2.83A12.73 12.73 0 004 7.27V4.44m0 5.66a9.9 9.9 0 019.9 9.9h-2.83A7.07 7.07 0 004 12.93V10.1z" />
                </svg>
                Subscribe via RSS
              </Link>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-sm text-gray-500">
              &copy; {new Date().getFullYear()} {siteName}. All rights
              reserved.
            </p>
            <p className="text-sm text-gray-400">
              Powered by{" "}
              <span className="font-medium text-gray-500">CMS Platform</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
