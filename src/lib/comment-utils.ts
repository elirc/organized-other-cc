// ============================================================================
// Comment Utility Functions
// Thread building, spam detection, and statistics for the comments system
// ============================================================================

import { CommentStatus } from "@prisma/client";

export interface ThreadedComment {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  authorEmail: string;
  authorUrl: string | null;
  content: string;
  status: CommentStatus;
  createdAt: Date;
  updatedAt: Date;
  children: ThreadedComment[];
}

export interface CommentStats {
  total: number;
  pending: number;
  approved: number;
  spam: number;
  trash: number;
}

export interface SpamCheckResult {
  isSpam: boolean;
  reasons: string[];
}

/**
 * Build a threaded tree from a flat array of comments using parentId.
 * Uses .reduce() to create a map, then assembles the tree.
 * Similar algorithm to buildCategoryTree but for comments.
 */
export function buildCommentThread(
  flatComments: Omit<ThreadedComment, "children">[]
): ThreadedComment[] {
  const nodeMap = flatComments.reduce<Record<string, ThreadedComment>>(
    (map, comment) => {
      map[comment.id] = { ...comment, children: [] };
      return map;
    },
    {}
  );

  const roots: ThreadedComment[] = [];

  flatComments.forEach((comment) => {
    const node = nodeMap[comment.id];
    if (comment.parentId && nodeMap[comment.parentId]) {
      nodeMap[comment.parentId].children.push(node);
    } else {
      roots.push(node);
    }
  });

  // Sort by creation date, oldest first
  function sortByDate(comments: ThreadedComment[]): ThreadedComment[] {
    return comments
      .map((c) => ({ ...c, children: sortByDate(c.children) }))
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }

  return sortByDate(roots);
}

// Common spam phrases to check against
const SPAM_PHRASES = [
  "buy now",
  "click here",
  "free money",
  "act now",
  "limited time",
  "congratulations you won",
  "dear friend",
  "earn extra cash",
  "make money online",
  "work from home",
  "no obligation",
  "risk free",
  "double your income",
  "viagra",
  "cialis",
  "casino online",
  "lottery winner",
  "nigerian prince",
  "wire transfer",
  "crypto opportunity",
];

// Suspicious email patterns
const SUSPICIOUS_EMAIL_PATTERNS = [
  /^[a-z]{20,}@/, // very long random local part
  /@(mailinator|guerrillamail|tempmail|throwaway|fakeinbox)\./i,
  /\d{6,}@/, // many consecutive digits
];

/**
 * Simple spam detection for comments.
 * Checks for:
 * - Excessive links (>3 URLs)
 * - Known spam phrases
 * - Suspicious email patterns
 * - All-caps content
 * - Excessively long content without spaces (gibberish)
 *
 * Uses .some(), .filter(), and regex matching.
 */
export function detectSpam(
  content: string,
  authorEmail: string
): SpamCheckResult {
  const reasons: string[] = [];
  const contentLower = content.toLowerCase();

  // Check for excessive links (more than 3 URLs)
  const urlPattern = /https?:\/\/[^\s]+/gi;
  const links = content.match(urlPattern) || [];
  if (links.length > 3) {
    reasons.push(`Contains ${links.length} links (maximum 3 allowed)`);
  }

  // Check for spam phrases
  const foundPhrases = SPAM_PHRASES.filter((phrase) =>
    contentLower.includes(phrase)
  );
  if (foundPhrases.length > 0) {
    reasons.push(`Contains spam phrases: ${foundPhrases.join(", ")}`);
  }

  // Check suspicious email patterns
  const suspiciousEmail = SUSPICIOUS_EMAIL_PATTERNS.some((pattern) =>
    pattern.test(authorEmail)
  );
  if (suspiciousEmail) {
    reasons.push("Suspicious email address pattern");
  }

  // Check for ALL CAPS content (more than 70% uppercase, minimum 20 chars)
  if (content.length >= 20) {
    const upperCount = content
      .split("")
      .filter((c) => c >= "A" && c <= "Z").length;
    const letterCount = content
      .split("")
      .filter((c) => (c >= "A" && c <= "Z") || (c >= "a" && c <= "z")).length;
    if (letterCount > 0 && upperCount / letterCount > 0.7) {
      reasons.push("Excessive use of capital letters");
    }
  }

  // Check for long strings without spaces (possible gibberish/encoded content)
  const longWordPattern = /\S{50,}/;
  if (longWordPattern.test(content)) {
    reasons.push("Contains suspiciously long strings without spaces");
  }

  return {
    isSpam: reasons.length > 0,
    reasons,
  };
}

/**
 * Aggregate comment statistics using .reduce().
 * Returns counts by status.
 */
export function getCommentStats(
  comments: { status: CommentStatus }[]
): CommentStats {
  return comments.reduce<CommentStats>(
    (stats, comment) => {
      stats.total++;
      switch (comment.status) {
        case "PENDING":
          stats.pending++;
          break;
        case "APPROVED":
          stats.approved++;
          break;
        case "SPAM":
          stats.spam++;
          break;
        case "TRASH":
          stats.trash++;
          break;
      }
      return stats;
    },
    { total: 0, pending: 0, approved: 0, spam: 0, trash: 0 }
  );
}
