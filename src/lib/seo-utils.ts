import type { Post, PostMeta, Site, SEOConfig, Category } from "@prisma/client";

type PostWithMeta = Post & {
  postMeta?: PostMeta[];
  author?: { name: string } | null;
  featuredImage?: { url: string; alt?: string | null } | null;
};

/**
 * Combine post meta with site defaults to generate meta tags.
 * Uses .find() on PostMeta array for specific keys.
 */
export function generateMetaTags(
  post: PostWithMeta,
  seoConfig: SEOConfig | null
): {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  canonical: string;
  jsonLd: object;
} {
  const meta = post.postMeta || [];

  const metaTitle = meta.find((m) => m.key === "metaTitle")?.value || post.title;
  const metaDescription =
    meta.find((m) => m.key === "metaDescription")?.value ||
    post.excerpt ||
    seoConfig?.defaultDescription ||
    "";
  const ogImage =
    meta.find((m) => m.key === "ogImage")?.value ||
    post.featuredImage?.url ||
    seoConfig?.defaultOgImage ||
    "";
  const canonical = meta.find((m) => m.key === "canonical")?.value || "";

  // Apply titleTemplate (e.g., "%s | Site Name")
  const titleTemplate = seoConfig?.titleTemplate || "%s";
  const title = titleTemplate.replace("%s", metaTitle);

  return {
    title,
    description: metaDescription,
    ogTitle: metaTitle,
    ogDescription: metaDescription,
    ogImage,
    canonical,
    jsonLd: generateJsonLd(post, null),
  };
}

/**
 * Build JSON-LD structured data (Article schema) from post data.
 * BlogPosting with author, datePublished, dateModified, headline, image, etc.
 */
export function generateJsonLd(
  post: PostWithMeta,
  site: Site | null
): object {
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.publishedAt?.toISOString() || post.createdAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
  };

  if (post.author?.name) {
    jsonLd.author = {
      "@type": "Person",
      name: post.author.name,
    };
  }

  if (post.featuredImage?.url) {
    jsonLd.image = post.featuredImage.url;
  }

  if (post.excerpt) {
    jsonLd.description = post.excerpt;
  }

  if (site?.name) {
    jsonLd.publisher = {
      "@type": "Organization",
      name: site.name,
      ...(site.logoUrl ? { logo: { "@type": "ImageObject", url: site.logoUrl } } : {}),
    };
  }

  return jsonLd;
}

/**
 * Map post data to OG meta tags using .map() and .reduce().
 */
export function generateOpenGraphTags(
  post: PostWithMeta,
  site: Site | null
): Record<string, string> {
  const meta = post.postMeta || [];

  const pairs: [string, string][] = [
    ["og:type", "article"],
    ["og:title", meta.find((m) => m.key === "metaTitle")?.value || post.title],
    [
      "og:description",
      meta.find((m) => m.key === "metaDescription")?.value || post.excerpt || "",
    ],
    ["og:image", meta.find((m) => m.key === "ogImage")?.value || post.featuredImage?.url || ""],
    ["article:published_time", post.publishedAt?.toISOString() || ""],
    ["article:modified_time", post.updatedAt.toISOString()],
  ];

  if (post.author?.name) {
    pairs.push(["article:author", post.author.name]);
  }

  if (site?.name) {
    pairs.push(["og:site_name", site.name]);
  }

  return pairs
    .filter(([, value]) => value !== "")
    .map(([key, value]) => ({ key, value }))
    .reduce<Record<string, string>>((acc, { key, value }) => {
      acc[key] = value;
      return acc;
    }, {});
}

/**
 * Generate XML string from arrays of content.
 * Heavy use of .map() to transform data into XML entries.
 */
export function buildSitemap(
  posts: { slug: string; updatedAt: Date; publishedAt: Date | null }[],
  categories: { slug: string; updatedAt: Date }[],
  baseUrl: string
): string {
  const postEntries = posts.map((post) => {
    const lastmod = (post.publishedAt || post.updatedAt).toISOString().split("T")[0];
    return `  <url>
    <loc>${escapeXml(baseUrl)}/posts/${escapeXml(post.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
  });

  const categoryEntries = categories.map((category) => {
    const lastmod = category.updatedAt.toISOString().split("T")[0];
    return `  <url>
    <loc>${escapeXml(baseUrl)}/categories/${escapeXml(category.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`;
  });

  const homeEntry = `  <url>
    <loc>${escapeXml(baseUrl)}</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`;

  const allEntries = [homeEntry, ...postEntries, ...categoryEntries].join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allEntries}
</urlset>`;
}

/**
 * Validate redirect paths, check for loops.
 */
export function validateRedirect(
  from: string,
  to: string
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!from || !from.startsWith("/")) {
    errors.push("Source path must start with /");
  }

  if (!to) {
    errors.push("Destination path is required");
  }

  if (to && !to.startsWith("/") && !to.startsWith("http")) {
    errors.push("Destination must start with / or be a full URL");
  }

  if (from && to && from === to) {
    errors.push("Source and destination cannot be the same (redirect loop)");
  }

  if (from && from.includes(" ")) {
    errors.push("Source path cannot contain spaces");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
