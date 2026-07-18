"use client";

import { useEffect, useState, useCallback } from "react";

// ============================================================================
// Table of Contents Component (Client Component)
//
// Renders a nested list of headings with:
// - Active section highlighting via IntersectionObserver
// - Smooth scroll to heading on click
// - Sticky positioning in sidebar
// ============================================================================

interface Heading {
  level: number;
  text: string;
  id: string;
}

interface TableOfContentsProps {
  headings: Heading[];
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>("");

  // Set up IntersectionObserver to track which heading is currently in view
  useEffect(() => {
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find the first heading that is intersecting (visible in viewport)
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      {
        // rootMargin offsets: trigger when heading is near the top of viewport
        rootMargin: "0px 0px -80% 0px",
        threshold: 0.1,
      }
    );

    // Observe each heading element in the document
    headings.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) {
        observer.observe(element);
      }
    });

    return () => {
      observer.disconnect();
    };
  }, [headings]);

  // Smooth scroll to a heading when clicked
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      e.preventDefault();
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveId(id);
        // Update URL hash without triggering scroll
        window.history.replaceState(null, "", `#${id}`);
      }
    },
    []
  );

  if (headings.length === 0) {
    return null;
  }

  // Find the minimum heading level to calculate indentation
  const minLevel = Math.min(...headings.map((h) => h.level));

  return (
    <nav className="sticky top-24" aria-label="Table of contents">
      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">
        On this page
      </h4>
      <ul className="space-y-1 text-sm">
        {headings.map((heading) => {
          const isActive = activeId === heading.id;
          // Calculate indent level relative to the minimum heading level
          const indent = heading.level - minLevel;

          return (
            <li key={heading.id} style={{ paddingLeft: `${indent * 16}px` }}>
              <a
                href={`#${heading.id}`}
                onClick={(e) => handleClick(e, heading.id)}
                className={`block py-1.5 border-l-2 pl-3 transition-colors duration-150 ${
                  isActive
                    ? "border-brand-600 text-brand-700 font-medium"
                    : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
