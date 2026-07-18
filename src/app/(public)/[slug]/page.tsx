import { notFound } from "next/navigation";
import { Metadata } from "next";
import { db } from "@/lib/db";

interface PageProps {
  params: { slug: string };
}

/**
 * Generate metadata for the page (SEO).
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const page = await getPageBySlug(params.slug);
  if (!page) return {};

  const meta = page.postMeta || [];
  const metaTitle = meta.find((m) => m.key === "metaTitle")?.value || page.title;
  const metaDescription =
    meta.find((m) => m.key === "metaDescription")?.value ||
    page.excerpt ||
    "";

  return {
    title: metaTitle,
    description: metaDescription,
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      type: "website",
    },
  };
}

/**
 * Public page rendering.
 * Renders pages (Posts with isPage meta) at top-level slugs.
 */
export default async function PublicPage({ params }: PageProps) {
  const page = await getPageBySlug(params.slug);

  if (!page) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Page header */}
      <header className="border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
            {page.title}
          </h1>
        </div>
      </header>

      {/* Page content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="prose prose-lg max-w-none">
          <BlockRenderer content={page.content as any} />
        </div>
      </main>
    </div>
  );
}

/**
 * Fetch a page by slug. The page must be published and have isPage meta.
 */
async function getPageBySlug(slug: string) {
  // Try to find a published post with this slug that has isPage meta
  const post = await db.post.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      postMeta: {
        some: {
          key: "isPage",
          value: "true",
        },
      },
    },
    include: {
      postMeta: true,
      author: {
        select: { name: true },
      },
    },
  });

  return post;
}

/**
 * Simple block renderer for TipTap JSON content.
 * Converts the JSON document structure to HTML-like React elements.
 */
function BlockRenderer({ content }: { content: { type: string; content?: any[] } }) {
  if (!content || !content.content) {
    return null;
  }

  return (
    <>
      {content.content.map((node: any, index: number) => (
        <BlockNode key={index} node={node} />
      ))}
    </>
  );
}

function BlockNode({ node }: { node: any }) {
  if (!node) return null;

  const children = node.content?.map((child: any, i: number) => (
    <InlineNode key={i} node={child} />
  ));

  switch (node.type) {
    case "paragraph":
      return <p>{children}</p>;
    case "heading": {
      const level = node.attrs?.level || 1;
      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      return <Tag>{children}</Tag>;
    }
    case "bulletList":
      return (
        <ul>
          {node.content?.map((item: any, i: number) => (
            <BlockNode key={i} node={item} />
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol>
          {node.content?.map((item: any, i: number) => (
            <BlockNode key={i} node={item} />
          ))}
        </ol>
      );
    case "listItem":
      return (
        <li>
          {node.content?.map((child: any, i: number) => (
            <BlockNode key={i} node={child} />
          ))}
        </li>
      );
    case "blockquote":
      return (
        <blockquote>
          {node.content?.map((child: any, i: number) => (
            <BlockNode key={i} node={child} />
          ))}
        </blockquote>
      );
    case "codeBlock":
      return (
        <pre>
          <code>{node.content?.map((c: any) => c.text).join("") || ""}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr />;
    case "image":
      return (
        <figure>
          <img
            src={node.attrs?.src}
            alt={node.attrs?.alt || ""}
            className="rounded-lg max-w-full h-auto"
          />
        </figure>
      );
    case "table":
      return (
        <table>
          <tbody>
            {node.content?.map((row: any, i: number) => (
              <BlockNode key={i} node={row} />
            ))}
          </tbody>
        </table>
      );
    case "tableRow":
      return (
        <tr>
          {node.content?.map((cell: any, i: number) => (
            <BlockNode key={i} node={cell} />
          ))}
        </tr>
      );
    case "tableCell":
      return (
        <td>
          {node.content?.map((child: any, i: number) => (
            <BlockNode key={i} node={child} />
          ))}
        </td>
      );
    case "tableHeader":
      return (
        <th>
          {node.content?.map((child: any, i: number) => (
            <BlockNode key={i} node={child} />
          ))}
        </th>
      );
    default:
      return children ? <div>{children}</div> : null;
  }
}

function InlineNode({ node }: { node: any }) {
  if (!node) return null;

  if (node.type === "text") {
    let element: React.ReactNode = node.text;

    // Apply marks (bold, italic, link, etc.)
    if (node.marks) {
      for (const mark of node.marks) {
        switch (mark.type) {
          case "bold":
            element = <strong>{element}</strong>;
            break;
          case "italic":
            element = <em>{element}</em>;
            break;
          case "underline":
            element = <u>{element}</u>;
            break;
          case "strike":
            element = <s>{element}</s>;
            break;
          case "code":
            element = <code>{element}</code>;
            break;
          case "link":
            element = (
              <a
                href={mark.attrs?.href}
                target={mark.attrs?.target || "_blank"}
                rel="noopener noreferrer"
              >
                {element}
              </a>
            );
            break;
          case "highlight":
            element = <mark>{element}</mark>;
            break;
        }
      }
    }

    return <>{element}</>;
  }

  if (node.type === "hardBreak") {
    return <br />;
  }

  // For nested block-level elements within inline context
  return <BlockNode node={node} />;
}
