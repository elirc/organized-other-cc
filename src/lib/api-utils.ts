import { db } from "@/lib/db";
import { createHash } from "crypto";

// ============================================================================
// API Utility Functions
// Validation, pagination, filtering, and rate limiting for the Content API
// ============================================================================

/**
 * Validate an API key by hashing it and looking it up in the database.
 * Checks expiry and updates lastUsedAt on successful validation.
 */
export async function validateApiKey(
  key: string
): Promise<{ valid: boolean; siteId?: string; permissions?: unknown }> {
  if (!key) {
    return { valid: false };
  }

  // Hash the provided key using SHA-256 to compare against stored hash
  const keyHash = createHash("sha256").update(key).digest("hex");

  const apiKey = await db.aPIKey.findUnique({
    where: { keyHash },
  });

  if (!apiKey) {
    return { valid: false };
  }

  // Check if key has expired
  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    return { valid: false };
  }

  // Update lastUsedAt timestamp asynchronously (fire-and-forget)
  db.aPIKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {
      // Silently ignore update errors to not block the request
    });

  return {
    valid: true,
    siteId: apiKey.siteId,
    permissions: apiKey.permissions,
  };
}

/**
 * Calculate Prisma pagination parameters from page number and limit.
 * Returns skip and take values for Prisma queries.
 */
export function paginateQuery(
  page: number = 1,
  limit: number = 10
): { skip: number; take: number } {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));

  return {
    skip: (safePage - 1) * safeLimit,
    take: safeLimit,
  };
}

/**
 * Build a Prisma where clause for posts from query parameters.
 * Constructs a complex filter object with multiple optional conditions.
 */
export function buildPostFilter(params: {
  siteId?: string;
  categorySlug?: string;
  tagSlug?: string;
  authorId?: string;
  search?: string;
  status?: string;
}): Record<string, unknown> {
  const where: Record<string, unknown> = {
    status: params.status || "PUBLISHED",
  };

  if (params.siteId) {
    where.siteId = params.siteId;
  }

  if (params.categorySlug) {
    where.postCategories = {
      some: {
        category: {
          slug: params.categorySlug,
        },
      },
    };
  }

  if (params.tagSlug) {
    where.postTags = {
      some: {
        tag: {
          slug: params.tagSlug,
        },
      },
    };
  }

  if (params.authorId) {
    where.authorId = params.authorId;
  }

  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: "insensitive" } },
      { excerpt: { contains: params.search, mode: "insensitive" } },
    ];
  }

  return where;
}

/**
 * Format a standard API response with data and pagination metadata.
 */
export function formatApiResponse<T>(
  data: T,
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }
): { data: T; meta?: typeof meta } {
  const response: { data: T; meta?: typeof meta } = { data };

  if (meta) {
    response.meta = meta;
  }

  return response;
}

// ============================================================================
// Simple in-memory rate limiter
// Uses a Map to track request counts per key within a sliding window
// ============================================================================

const rateLimitStore = new Map<
  string,
  { count: number; resetAt: number }
>();

/**
 * Check rate limit for a given key.
 * Returns whether the request is allowed and remaining requests.
 */
export function rateLimitCheck(
  key: string,
  limit: number = 100,
  windowMs: number = 60_000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  // Clean up expired entries periodically
  if (rateLimitStore.size > 10_000) {
    for (const [k, v] of rateLimitStore) {
      if (v.resetAt < now) {
        rateLimitStore.delete(k);
      }
    }
  }

  if (!entry || entry.resetAt < now) {
    // New window - set count to 1
    const resetAt = now + windowMs;
    rateLimitStore.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  // Increment count within existing window
  entry.count++;
  rateLimitStore.set(key, entry);

  if (entry.count > limit) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  return {
    allowed: true,
    remaining: limit - entry.count,
    resetAt: entry.resetAt,
  };
}
