import type { JSONContent } from "@tiptap/react";
import { createHmac } from "crypto";

interface PostForNewsletter {
  title: string;
  content: JSONContent | unknown;
  excerpt?: string | null;
  author?: { name: string } | null;
  publishedAt?: Date | null;
  slug: string;
}

interface SiteForNewsletter {
  name: string;
  domain?: string | null;
}

interface NewsletterSendRecord {
  status: string;
}

/**
 * Escape HTML special characters.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Recursively render text with inline styles for marks (email-safe).
 */
function renderEmailMarks(
  text: string,
  marks?: { type: string; attrs?: Record<string, unknown> }[]
): string {
  if (!marks || marks.length === 0) {
    return escapeHtml(text);
  }

  let html = escapeHtml(text);

  for (const mark of marks) {
    switch (mark.type) {
      case "bold":
        html = `<strong style="font-weight:bold;">${html}</strong>`;
        break;
      case "italic":
        html = `<em style="font-style:italic;">${html}</em>`;
        break;
      case "underline":
        html = `<span style="text-decoration:underline;">${html}</span>`;
        break;
      case "strike":
        html = `<span style="text-decoration:line-through;">${html}</span>`;
        break;
      case "code":
        html = `<code style="background-color:#f3f4f6;color:#1d4ed8;padding:2px 6px;border-radius:4px;font-size:14px;">${html}</code>`;
        break;
      case "link": {
        const href = mark.attrs?.href as string | undefined;
        html = `<a href="${escapeHtml(href || "")}" style="color:#2563eb;text-decoration:underline;">${html}</a>`;
        break;
      }
      case "highlight":
        html = `<mark style="background-color:#fef08a;padding:2px 4px;">${html}</mark>`;
        break;
      default:
        break;
    }
  }

  return html;
}

/**
 * Recursively convert a JSON content node to email-safe HTML with inline styles.
 */
function renderEmailNode(node: JSONContent): string {
  if (node.type === "text") {
    return renderEmailMarks(
      node.text || "",
      node.marks as { type: string; attrs?: Record<string, unknown> }[] | undefined
    );
  }

  const childrenHtml = (node.content || []).map(renderEmailNode).join("");

  switch (node.type) {
    case "doc":
      return childrenHtml;

    case "paragraph":
      return `<p style="margin:0 0 16px 0;line-height:1.6;color:#374151;font-size:16px;">${childrenHtml}</p>`;

    case "heading": {
      const level = (node.attrs?.level as number) || 1;
      const sizes: Record<number, string> = {
        1: "font-size:28px;",
        2: "font-size:24px;",
        3: "font-size:20px;",
        4: "font-size:18px;",
      };
      return `<h${level} style="${sizes[level] || "font-size:18px;"}font-weight:bold;margin:24px 0 12px 0;color:#111827;">${childrenHtml}</h${level}>`;
    }

    case "bulletList":
      return `<ul style="margin:0 0 16px 0;padding-left:24px;">${childrenHtml}</ul>`;

    case "orderedList":
      return `<ol style="margin:0 0 16px 0;padding-left:24px;">${childrenHtml}</ol>`;

    case "listItem":
      return `<li style="margin:0 0 8px 0;line-height:1.6;color:#374151;">${childrenHtml}</li>`;

    case "blockquote":
      return `<blockquote style="margin:16px 0;padding:12px 20px;border-left:4px solid #2563eb;background-color:#f9fafb;color:#4b5563;font-style:italic;">${childrenHtml}</blockquote>`;

    case "codeBlock":
      return `<pre style="margin:16px 0;padding:16px;background-color:#1f2937;color:#f9fafb;border-radius:8px;overflow-x:auto;font-size:14px;"><code>${childrenHtml}</code></pre>`;

    case "image": {
      const src = node.attrs?.src as string | undefined;
      const alt = node.attrs?.alt as string | undefined;
      return `<img src="${escapeHtml(src || "")}" alt="${escapeHtml(alt || "")}" style="max-width:100%;height:auto;border-radius:8px;margin:16px 0;" />`;
    }

    case "horizontalRule":
      return `<hr style="margin:24px 0;border:none;border-top:1px solid #e5e7eb;" />`;

    case "hardBreak":
      return "<br />";

    case "table":
      return `<table style="width:100%;border-collapse:collapse;margin:16px 0;">${childrenHtml}</table>`;

    case "tableRow":
      return `<tr>${childrenHtml}</tr>`;

    case "tableCell":
      return `<td style="border:1px solid #e5e7eb;padding:8px 12px;color:#374151;">${childrenHtml}</td>`;

    case "tableHeader":
      return `<th style="border:1px solid #e5e7eb;padding:8px 12px;background-color:#f9fafb;font-weight:bold;color:#111827;">${childrenHtml}</th>`;

    case "pullQuote":
      return `<div style="text-align:center;font-size:20px;font-style:italic;color:#4b5563;border-top:2px solid #2563eb;border-bottom:2px solid #2563eb;padding:24px 16px;margin:32px 0;">${childrenHtml}</div>`;

    default:
      return childrenHtml;
  }
}

/**
 * Convert post content to email-safe HTML.
 * Inline-style everything (no CSS classes in email).
 */
export function postToNewsletterHtml(post: PostForNewsletter, site: SiteForNewsletter): string {
  const content = post.content as JSONContent;
  const bodyHtml = renderEmailNode(content);
  const baseUrl = site.domain ? `https://${site.domain}` : "";
  const postUrl = baseUrl ? `${baseUrl}/posts/${post.slug}` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(post.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" style="background-color:#f3f4f6;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:8px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:32px 32px 24px 32px;border-bottom:1px solid #e5e7eb;">
              <h1 style="margin:0 0 8px 0;font-size:24px;font-weight:bold;color:#111827;">${escapeHtml(post.title)}</h1>
              ${post.author?.name ? `<p style="margin:0;font-size:14px;color:#6b7280;">By ${escapeHtml(post.author.name)}</p>` : ""}
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          ${postUrl ? `
          <!-- Read More -->
          <tr>
            <td style="padding:0 32px 32px 32px;">
              <a href="${escapeHtml(postUrl)}" style="display:inline-block;padding:12px 24px;background-color:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;font-size:14px;">Read on ${escapeHtml(site.name)}</a>
            </td>
          </tr>
          ` : ""}
          <!-- Footer -->
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;background-color:#f9fafb;">
              <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
                You received this email because you subscribed to ${escapeHtml(site.name)}.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Plain text version from post content.
 */
export function postToNewsletterText(post: PostForNewsletter): string {
  const content = post.content as JSONContent;
  const text = extractPlainTextFromNode(content);

  const lines: string[] = [];
  lines.push(post.title);
  lines.push("=".repeat(post.title.length));
  lines.push("");

  if (post.author?.name) {
    lines.push(`By ${post.author.name}`);
    lines.push("");
  }

  lines.push(text);
  lines.push("");

  return lines.join("\n");
}

function extractPlainTextFromNode(node: JSONContent): string {
  if (node.type === "text") {
    return node.text || "";
  }

  if (!node.content) {
    if (node.type === "horizontalRule") return "\n---\n";
    if (node.type === "hardBreak") return "\n";
    return "";
  }

  const parts = node.content.map(extractPlainTextFromNode);

  const blockTypes = new Set([
    "paragraph",
    "heading",
    "blockquote",
    "codeBlock",
    "listItem",
    "pullQuote",
  ]);

  if (blockTypes.has(node.type || "")) {
    return parts.join("") + "\n\n";
  }

  return parts.join("");
}

/**
 * Generate signed unsubscribe URL.
 */
export function generateUnsubscribeUrl(subscriberId: string, siteId: string): string {
  const secret = process.env.NEXTAUTH_SECRET || "default-secret";
  const signature = createHmac("sha256", secret)
    .update(`${subscriberId}:${siteId}`)
    .digest("hex")
    .slice(0, 16);

  return `/api/subscribers/unsubscribe?sid=${subscriberId}&site=${siteId}&sig=${signature}`;
}

/**
 * Aggregate send statuses using .reduce().
 */
export function computeNewsletterStats(sends: NewsletterSendRecord[]): {
  total: number;
  sent: number;
  opened: number;
  clicked: number;
  bounced: number;
  failed: number;
  openRate: number;
  clickRate: number;
} {
  const initial = {
    total: sends.length,
    sent: 0,
    opened: 0,
    clicked: 0,
    bounced: 0,
    failed: 0,
  };

  const counts = sends.reduce((acc, send) => {
    switch (send.status) {
      case "SENT":
        acc.sent += 1;
        break;
      case "OPENED":
        acc.opened += 1;
        acc.sent += 1; // opened implies sent
        break;
      case "CLICKED":
        acc.clicked += 1;
        acc.opened += 1; // clicked implies opened
        acc.sent += 1; // clicked implies sent
        break;
      case "BOUNCED":
        acc.bounced += 1;
        break;
      case "FAILED":
        acc.failed += 1;
        break;
      default:
        break;
    }
    return acc;
  }, initial);

  const delivered = counts.sent + counts.opened + counts.clicked;

  return {
    ...counts,
    openRate: delivered > 0 ? Math.round(((counts.opened + counts.clicked) / delivered) * 100 * 10) / 10 : 0,
    clickRate: delivered > 0 ? Math.round((counts.clicked / delivered) * 100 * 10) / 10 : 0,
  };
}
