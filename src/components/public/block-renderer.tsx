import React from "react";

// ============================================================================
// Block Renderer - Server-safe Recursive Component
//
// Takes Tiptap/ProseMirror JSON content and renders it to React elements.
// This is a recursive renderer: each block node may contain a "content" array
// of child nodes, which are rendered by calling the same function recursively.
//
// The JSON structure from Tiptap looks like:
// {
//   type: "doc",
//   content: [
//     {
//       type: "paragraph",
//       content: [
//         { type: "text", text: "Hello ", marks: [{ type: "bold" }] },
//         { type: "text", text: "world" }
//       ]
//     },
//     {
//       type: "heading",
//       attrs: { level: 2 },
//       content: [{ type: "text", text: "A heading" }]
//     }
//   ]
// }
//
// RECURSIVE PATTERN:
// 1. renderNode() is called with a single node
// 2. It determines the node type and wraps content in the appropriate HTML element
// 3. For the inner content, it calls renderChildren() which maps over
//    node.content and calls renderNode() for EACH child -- this is the recursion
// 4. Text leaf nodes are the base case -- they have no content array,
//    just a "text" string, so recursion terminates there
// ============================================================================

/**
 * Shape of a single node in the Tiptap JSON document tree.
 * Each node has a type, optional attributes, optional text content,
 * optional marks (formatting), and optional children (content array).
 */
interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: TiptapMark[];
}

/**
 * A mark represents inline formatting applied to a text node.
 * Examples: bold, italic, link, code, highlight, etc.
 */
interface TiptapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

/**
 * Props for the BlockRenderer component.
 * Accepts the full Tiptap JSON document (or null/undefined for empty content).
 */
interface BlockRendererProps {
  content: unknown;
}

/**
 * Generate a URL-friendly ID from heading text for anchor links.
 * Used by table of contents to link to specific headings.
 */
function generateHeadingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

/**
 * Extract plain text from a node tree recursively.
 * This is used to get heading text for generating IDs.
 *
 * BASE CASE: node has a "text" property -- return that text.
 * RECURSIVE CASE: node has "content" array -- map over children,
 * extract text from each, and join them together.
 */
function extractText(node: TiptapNode): string {
  // Base case: text leaf node
  if (node.text) {
    return node.text;
  }

  // Recursive case: concatenate text from all children
  if (node.content) {
    return node.content.map((child) => extractText(child)).join("");
  }

  return "";
}

/**
 * Apply inline marks (formatting) to a text string.
 * Wraps the text element in nested React elements for each mark.
 *
 * Uses .reduce() to fold marks into nested elements:
 * ["bold", "italic"] on "hello" becomes <strong><em>hello</em></strong>
 */
function renderTextWithMarks(
  text: string,
  marks: TiptapMark[] | undefined
): React.ReactNode {
  if (!marks || marks.length === 0) {
    return text;
  }

  // Reduce marks into nested React elements
  // Each mark wraps the previous result in a new element
  return marks.reduce<React.ReactNode>((element, mark, index) => {
    switch (mark.type) {
      case "bold":
      case "strong":
        return <strong key={`mark-${index}`}>{element}</strong>;

      case "italic":
      case "em":
        return <em key={`mark-${index}`}>{element}</em>;

      case "underline":
        return (
          <u key={`mark-${index}`} className="underline">
            {element}
          </u>
        );

      case "strike":
        return <s key={`mark-${index}`}>{element}</s>;

      case "code":
        return (
          <code
            key={`mark-${index}`}
            className="bg-gray-100 text-brand-700 rounded px-1.5 py-0.5 text-sm font-mono"
          >
            {element}
          </code>
        );

      case "link": {
        const href = (mark.attrs?.href as string) || "#";
        const target = (mark.attrs?.target as string) || undefined;
        return (
          <a
            key={`mark-${index}`}
            href={href}
            target={target}
            rel={target === "_blank" ? "noopener noreferrer" : undefined}
            className="text-brand-600 hover:text-brand-800 underline decoration-brand-300 hover:decoration-brand-600 transition-colors"
          >
            {element}
          </a>
        );
      }

      case "highlight":
        return (
          <mark
            key={`mark-${index}`}
            className="bg-yellow-200 px-0.5 rounded"
          >
            {element}
          </mark>
        );

      default:
        return element;
    }
  }, text);
}

/**
 * Render the children of a node by mapping over its content array.
 * Each child is rendered by calling renderNode() recursively.
 *
 * This function is the "recursive step" -- it bridges a parent node
 * to its children by iterating over the content array.
 */
function renderChildren(node: TiptapNode): React.ReactNode {
  if (!node.content || node.content.length === 0) {
    return null;
  }

  // Map over each child and recursively render it
  return node.content.map((child, index) => renderNode(child, index));
}

/**
 * MAIN RECURSIVE FUNCTION: Render a single Tiptap node to a React element.
 *
 * This function handles the full recursion:
 * 1. Check the node type
 * 2. For TEXT nodes (base case): render text with marks and return
 * 3. For BLOCK nodes (recursive case): render the appropriate HTML wrapper
 *    and call renderChildren() for the inner content, which in turn calls
 *    renderNode() for each child -- completing the recursive cycle
 *
 * The recursion naturally terminates because:
 * - The document is a finite tree
 * - Text nodes are leaves (no content array) -- they are the base case
 * - Each recursive call processes a node deeper in the tree
 */
function renderNode(node: TiptapNode, index: number): React.ReactNode {
  // ---- BASE CASE: Text leaf node ----
  // Text nodes have no children; they contain the actual text content.
  // This is where recursion terminates.
  if (node.type === "text") {
    return (
      <React.Fragment key={index}>
        {renderTextWithMarks(node.text || "", node.marks)}
      </React.Fragment>
    );
  }

  // ---- RECURSIVE CASES: Block nodes with potential children ----
  // Each case wraps renderChildren() in the appropriate HTML element.
  // renderChildren() will call renderNode() for each child, continuing recursion.

  switch (node.type) {
    // --- Document root ---
    case "doc":
      return <React.Fragment key={index}>{renderChildren(node)}</React.Fragment>;

    // --- Paragraph ---
    case "paragraph":
      return (
        <p key={index} className="mb-4 leading-relaxed text-gray-800">
          {renderChildren(node)}
        </p>
      );

    // --- Headings (h1 through h6) ---
    // Each heading gets an id attribute for table of contents anchor links
    case "heading": {
      const level = (node.attrs?.level as number) || 2;
      const text = extractText(node);
      const id = generateHeadingId(text);
      const children = renderChildren(node);

      const headingClasses: Record<number, string> = {
        1: "text-4xl font-bold mt-12 mb-6 text-gray-900",
        2: "text-3xl font-bold mt-10 mb-4 text-gray-900",
        3: "text-2xl font-semibold mt-8 mb-3 text-gray-900",
        4: "text-xl font-semibold mt-6 mb-2 text-gray-900",
        5: "text-lg font-medium mt-4 mb-2 text-gray-800",
        6: "text-base font-medium mt-4 mb-2 text-gray-800",
      };

      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      return (
        <Tag key={index} id={id} className={headingClasses[level] || headingClasses[2]}>
          {children}
        </Tag>
      );
    }

    // --- Bullet (unordered) list ---
    case "bulletList":
      return (
        <ul key={index} className="list-disc pl-6 mb-4 space-y-1 text-gray-800">
          {renderChildren(node)}
        </ul>
      );

    // --- Ordered (numbered) list ---
    case "orderedList": {
      const start = (node.attrs?.start as number) || 1;
      return (
        <ol key={index} start={start} className="list-decimal pl-6 mb-4 space-y-1 text-gray-800">
          {renderChildren(node)}
        </ol>
      );
    }

    // --- List item ---
    case "listItem":
      return (
        <li key={index} className="leading-relaxed">
          {renderChildren(node)}
        </li>
      );

    // --- Blockquote ---
    case "blockquote":
      return (
        <blockquote
          key={index}
          className="border-l-4 border-brand-500 pl-6 py-2 my-6 italic text-gray-600 bg-gray-50 rounded-r-lg"
        >
          {renderChildren(node)}
        </blockquote>
      );

    // --- Code block with optional language for syntax highlighting ---
    case "codeBlock": {
      const language = (node.attrs?.language as string) || "";
      return (
        <pre
          key={index}
          className="bg-gray-900 text-gray-100 rounded-xl p-6 my-6 overflow-x-auto text-sm leading-relaxed"
        >
          <code className={language ? `language-${language}` : ""}>
            {renderChildren(node) || node.text || ""}
          </code>
        </pre>
      );
    }

    // --- Image ---
    case "image": {
      const src = (node.attrs?.src as string) || "";
      const alt = (node.attrs?.alt as string) || "";
      const title = (node.attrs?.title as string) || undefined;
      return (
        <figure key={index} className="my-8">
          <img
            src={src}
            alt={alt}
            title={title}
            className="w-full rounded-xl shadow-sm"
            loading="lazy"
          />
          {title && (
            <figcaption className="mt-3 text-center text-sm text-gray-500">
              {title}
            </figcaption>
          )}
        </figure>
      );
    }

    // --- Table ---
    case "table":
      return (
        <div key={index} className="overflow-x-auto my-6">
          <table className="w-full border-collapse rounded-lg overflow-hidden">
            <tbody>{renderChildren(node)}</tbody>
          </table>
        </div>
      );

    case "tableRow":
      return <tr key={index} className="border-b border-gray-200">{renderChildren(node)}</tr>;

    case "tableCell":
      return (
        <td key={index} className="px-4 py-3 text-left text-gray-800 border border-gray-200">
          {renderChildren(node)}
        </td>
      );

    case "tableHeader":
      return (
        <th key={index} className="px-4 py-3 text-left font-semibold bg-gray-50 text-gray-900 border border-gray-200">
          {renderChildren(node)}
        </th>
      );

    // --- Horizontal rule ---
    case "horizontalRule":
      return <hr key={index} className="my-8 border-gray-300" />;

    // --- Hard break (line break within a paragraph) ---
    case "hardBreak":
      return <br key={index} />;

    // --- YouTube embed ---
    case "youtube": {
      const src = (node.attrs?.src as string) || "";
      // Extract video ID from YouTube URL
      const videoIdMatch = src.match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/
      );
      const videoId = videoIdMatch ? videoIdMatch[1] : "";
      const embedUrl = videoId
        ? `https://www.youtube.com/embed/${videoId}`
        : src;

      return (
        <div key={index} className="my-8 aspect-video rounded-xl overflow-hidden shadow-sm">
          <iframe
            src={embedUrl}
            className="w-full h-full"
            allowFullScreen
            title="YouTube video"
            loading="lazy"
          />
        </div>
      );
    }

    // --- Pull quote (custom block) ---
    case "pullQuote":
      return (
        <aside
          key={index}
          className="text-xl font-serif italic text-center text-gray-600 border-y-2 border-brand-500 py-6 my-8 px-4"
        >
          {renderChildren(node)}
        </aside>
      );

    // --- Fallback for unknown node types ---
    // Attempt to render children if present; otherwise render nothing.
    // This ensures forward compatibility with new block types.
    default:
      if (node.content) {
        return (
          <div key={index}>
            {renderChildren(node)}
          </div>
        );
      }
      return null;
  }
}

/**
 * BlockRenderer component -- the public entry point.
 *
 * Accepts raw Tiptap JSON content (typed as unknown since it comes from the DB)
 * and renders it as a tree of React elements using recursive descent.
 *
 * Usage:
 *   <BlockRenderer content={post.content} />
 */
export function BlockRenderer({ content }: BlockRendererProps) {
  // Guard against null/undefined/non-object content
  if (!content || typeof content !== "object") {
    return null;
  }

  const doc = content as TiptapNode;

  // The document root should have type "doc" with a content array
  // If it does, render each top-level block; otherwise treat the whole thing as a node
  if (doc.type === "doc" && Array.isArray(doc.content)) {
    return (
      <div className="prose-content">
        {doc.content.map((node, index) => renderNode(node, index))}
      </div>
    );
  }

  // Fallback: try rendering the content directly as a node
  return (
    <div className="prose-content">
      {renderNode(doc, 0)}
    </div>
  );
}

/**
 * Extract headings from Tiptap JSON content for table of contents.
 * Recursively walks the document tree to find all heading nodes.
 *
 * Returns an array of { level, text, id } objects.
 */
export function extractHeadings(
  content: unknown
): { level: number; text: string; id: string }[] {
  if (!content || typeof content !== "object") {
    return [];
  }

  const doc = content as TiptapNode;
  const headings: { level: number; text: string; id: string }[] = [];

  /**
   * Recursively walk the node tree to find heading nodes.
   * BASE CASE: node is a heading -- extract its data.
   * RECURSIVE CASE: node has content -- walk each child.
   */
  function walkNodes(nodes: TiptapNode[]): void {
    for (const node of nodes) {
      if (node.type === "heading") {
        const level = (node.attrs?.level as number) || 2;
        const text = extractText(node);
        const id = generateHeadingId(text);
        headings.push({ level, text, id });
      }

      // Recurse into children regardless of node type,
      // because headings can be nested inside other structures
      if (node.content) {
        walkNodes(node.content);
      }
    }
  }

  if (doc.content) {
    walkNodes(doc.content);
  }

  return headings;
}
