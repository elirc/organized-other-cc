import slugify from "slugify";
import { db } from "@/lib/db";

/**
 * Generate a URL-friendly slug from a title string.
 */
export function generateSlug(title: string): string {
  return slugify(title, {
    lower: true,
    strict: true,
    trim: true,
  });
}

/**
 * Ensure a slug is unique within a site. If the slug already exists,
 * append -2, -3, etc. until a unique one is found.
 * Optionally exclude an existing post (for updates).
 */
export async function ensureUniqueSlug(
  slug: string,
  siteId: string,
  existingPostId?: string
): Promise<string> {
  let candidate = slug;
  let counter = 1;

  while (true) {
    const existing = await db.post.findFirst({
      where: {
        siteId,
        slug: candidate,
        ...(existingPostId ? { NOT: { id: existingPostId } } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }

    counter++;
    candidate = `${slug}-${counter}`;
  }
}
