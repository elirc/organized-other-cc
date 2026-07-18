import type { JSONContent } from '@tiptap/react';

/**
 * Escape HTML special characters in text content.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Wrap text with mark HTML tags.
 */
function renderMarks(
  text: string,
  marks?: { type: string; attrs?: Record<string, unknown> }[]
): string {
  if (!marks || marks.length === 0) {
    return escapeHtml(text);
  }

  let html = escapeHtml(text);

  for (const mark of marks) {
    switch (mark.type) {
      case 'bold':
        html = `<strong>${html}</strong>`;
        break;
      case 'italic':
        html = `<em>${html}</em>`;
        break;
      case 'underline':
        html = `<u>${html}</u>`;
        break;
      case 'strike':
        html = `<s>${html}</s>`;
        break;
      case 'code':
        html = `<code>${html}</code>`;
        break;
      case 'link': {
        const href = mark.attrs?.href as string | undefined;
        const target = mark.attrs?.target as string | undefined;
        const rel = mark.attrs?.rel as string | undefined;
        const attrs = [
          href ? `href="${escapeHtml(href)}"` : '',
          target ? `target="${escapeHtml(target)}"` : '',
          rel ? `rel="${escapeHtml(rel)}"` : '',
        ]
          .filter(Boolean)
          .join(' ');
        html = `<a ${attrs}>${html}</a>`;
        break;
      }
      case 'highlight':
        html = `<mark>${html}</mark>`;
        break;
      default:
        break;
    }
  }

  return html;
}

/**
 * Recursively render a JSONContent node to an HTML string.
 */
function renderNode(node: JSONContent): string {
  // Text node
  if (node.type === 'text') {
    return renderMarks(
      node.text || '',
      node.marks as { type: string; attrs?: Record<string, unknown> }[] | undefined
    );
  }

  // Recursively render children
  const childrenHtml = (node.content || []).map(renderNode).join('');

  switch (node.type) {
    case 'doc':
      return childrenHtml;

    case 'paragraph': {
      const align = node.attrs?.textAlign as string | undefined;
      const style = align && align !== 'left' ? ` style="text-align: ${align}"` : '';
      return `<p${style}>${childrenHtml}</p>`;
    }

    case 'heading': {
      const level = (node.attrs?.level as number) || 1;
      const tag = `h${level}`;
      const align = node.attrs?.textAlign as string | undefined;
      const style = align && align !== 'left' ? ` style="text-align: ${align}"` : '';
      return `<${tag}${style}>${childrenHtml}</${tag}>`;
    }

    case 'bulletList':
      return `<ul>${childrenHtml}</ul>`;

    case 'orderedList':
      return `<ol>${childrenHtml}</ol>`;

    case 'listItem':
      return `<li>${childrenHtml}</li>`;

    case 'blockquote':
      return `<blockquote>${childrenHtml}</blockquote>`;

    case 'codeBlock': {
      const language = node.attrs?.language as string | undefined;
      const langAttr = language ? ` class="language-${escapeHtml(language)}"` : '';
      return `<pre><code${langAttr}>${childrenHtml}</code></pre>`;
    }

    case 'image': {
      const src = node.attrs?.src as string | undefined;
      const alt = node.attrs?.alt as string | undefined;
      const title = node.attrs?.title as string | undefined;
      const attrs = [
        src ? `src="${escapeHtml(src)}"` : '',
        alt ? `alt="${escapeHtml(alt)}"` : '',
        title ? `title="${escapeHtml(title)}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<img ${attrs} />`;
    }

    case 'table':
      return `<table>${childrenHtml}</table>`;

    case 'tableRow':
      return `<tr>${childrenHtml}</tr>`;

    case 'tableCell':
      return `<td>${childrenHtml}</td>`;

    case 'tableHeader':
      return `<th>${childrenHtml}</th>`;

    case 'horizontalRule':
      return '<hr />';

    case 'hardBreak':
      return '<br />';

    case 'pullQuote':
      return `<div class="pull-quote">${childrenHtml}</div>`;

    case 'embedBlock': {
      const src = node.attrs?.src as string | undefined;
      const embedType = node.attrs?.type as string | undefined;
      if (embedType === 'youtube' || embedType === 'generic') {
        return `<div class="embed-block"><iframe src="${escapeHtml(src || '')}" frameborder="0" allowfullscreen style="width:100%;aspect-ratio:16/9;border:none;"></iframe></div>`;
      }
      if (embedType === 'twitter') {
        return `<div class="embed-block"><blockquote class="twitter-tweet"><a href="${escapeHtml(src || '')}">${escapeHtml(src || '')}</a></blockquote></div>`;
      }
      return `<div class="embed-block"><a href="${escapeHtml(src || '')}" target="_blank" rel="noopener noreferrer">${escapeHtml(src || '')}</a></div>`;
    }

    case 'youtube': {
      const src = node.attrs?.src as string | undefined;
      return `<div class="embed-block"><iframe src="${escapeHtml(src || '')}" frameborder="0" allowfullscreen style="width:100%;aspect-ratio:16/9;border:none;"></iframe></div>`;
    }

    default:
      return childrenHtml;
  }
}

/**
 * Convert Tiptap JSON content to an HTML string for RSS, email, or public rendering.
 */
export function serializeToHTML(json: JSONContent): string {
  return renderNode(json);
}

/**
 * Recursively extract all plain text content from a Tiptap JSON document.
 */
export function extractPlainText(json: JSONContent): string {
  if (json.type === 'text') {
    return json.text || '';
  }

  if (!json.content) {
    return '';
  }

  const parts: string[] = [];

  for (const child of json.content) {
    const text = extractPlainText(child);
    if (text) {
      parts.push(text);
    }
  }

  // Add spacing between block-level elements
  const blockTypes = new Set([
    'paragraph',
    'heading',
    'blockquote',
    'codeBlock',
    'listItem',
    'pullQuote',
  ]);

  if (blockTypes.has(json.type || '')) {
    return parts.join('');
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Estimate reading time in minutes (rounded up) based on 200 words per minute.
 */
export function estimateReadingTime(json: JSONContent): number {
  const text = extractPlainText(json);
  const words = text
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const minutes = words.length / 200;
  return Math.max(1, Math.ceil(minutes));
}

/**
 * Generate a URL-safe slug from a string.
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Extract all headings from JSON content for table of contents.
 * Returns an array of heading objects with level, text, and slug id.
 */
export function extractHeadings(
  json: JSONContent
): { level: number; text: string; id: string }[] {
  const headings: { level: number; text: string; id: string }[] = [];

  function walk(node: JSONContent) {
    if (node.type === 'heading') {
      const level = (node.attrs?.level as number) || 1;
      const text = extractPlainText(node);
      if (text) {
        headings.push({
          level,
          text,
          id: slugify(text),
        });
      }
    }

    if (node.content) {
      for (const child of node.content) {
        walk(child);
      }
    }
  }

  walk(json);
  return headings;
}

/**
 * Generate a plain text excerpt from JSON content, truncated at a word boundary.
 */
export function generateExcerpt(
  json: JSONContent,
  maxLength: number = 160
): string {
  const text = extractPlainText(json);

  if (text.length <= maxLength) {
    return text;
  }

  // Truncate at the last space before maxLength
  const truncated = text.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');

  if (lastSpace === -1) {
    return truncated + '...';
  }

  return truncated.slice(0, lastSpace) + '...';
}
