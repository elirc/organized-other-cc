"use client";

import { useEffect, useState } from "react";

// ============================================================================
// Reading Progress Bar (Client Component)
//
// Shows a progress bar fixed at the top of the page.
// Uses scroll event listener to calculate how far the user has scrolled
// through the article content, from 0% to 100%.
// ============================================================================

export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    function handleScroll() {
      // Find the article element to calculate progress relative to content
      const article = document.querySelector("article");
      if (!article) return;

      const articleRect = article.getBoundingClientRect();
      const articleTop = articleRect.top + window.scrollY;
      const articleHeight = articleRect.height;
      const windowHeight = window.innerHeight;
      const scrollY = window.scrollY;

      // Calculate how far through the article the user has scrolled
      // Progress starts when the article top reaches the viewport top
      // Progress ends when the article bottom reaches the viewport bottom
      const start = articleTop;
      const end = articleTop + articleHeight - windowHeight;
      const current = scrollY - start;
      const total = end - start;

      if (total <= 0) {
        setProgress(100);
        return;
      }

      const percentage = Math.min(100, Math.max(0, (current / total) * 100));
      setProgress(percentage);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    // Calculate initial progress
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-gray-200/50">
      <div
        className="h-full bg-brand-600 transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
        role="progressbar"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Reading progress"
      />
    </div>
  );
}
