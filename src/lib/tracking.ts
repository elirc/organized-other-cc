"use client";

import { useEffect, useRef, useCallback } from "react";

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let sessionId = sessionStorage.getItem("analytics_session_id");
  if (!sessionId) {
    sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem("analytics_session_id", sessionId);
  }
  return sessionId;
}

/**
 * Send POST to /api/analytics/track with current path, referrer, session ID.
 */
export function trackPageView(): void {
  const sessionId = getSessionId();
  if (!sessionId) return;

  fetch("/api/analytics/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      path: window.location.pathname,
      referrer: document.referrer || null,
      userAgent: navigator.userAgent,
      sessionId,
    }),
    keepalive: true,
  }).catch(() => {
    // Silently fail - analytics should not break the page
  });
}

/**
 * Use IntersectionObserver to track how far user scrolls.
 * Set up sentinels at 25%, 50%, 75%, 100% of article height.
 */
export function trackScrollDepth(): { maxDepth: () => number; cleanup: () => void } {
  let maxScrollDepth = 0;
  const sentinels: HTMLDivElement[] = [];
  let observer: IntersectionObserver | null = null;

  const article = document.querySelector("article") || document.querySelector("main");
  if (!article) {
    return { maxDepth: () => 0, cleanup: () => {} };
  }

  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const depth = parseInt(entry.target.getAttribute("data-depth") || "0", 10);
          if (depth > maxScrollDepth) {
            maxScrollDepth = depth;
          }
        }
      });
    },
    { threshold: 0.5 }
  );

  const depths = [25, 50, 75, 100];
  depths.forEach((depth) => {
    const sentinel = document.createElement("div");
    sentinel.setAttribute("data-depth", depth.toString());
    sentinel.style.width = "1px";
    sentinel.style.height = "1px";
    sentinel.style.position = "absolute";
    sentinel.style.left = "0";
    sentinel.style.top = `${depth}%`;
    sentinel.style.pointerEvents = "none";
    sentinel.style.opacity = "0";

    if (article.style.position !== "relative" && article.style.position !== "absolute") {
      article.style.position = "relative";
    }
    article.appendChild(sentinel);
    observer!.observe(sentinel);
    sentinels.push(sentinel);
  });

  return {
    maxDepth: () => maxScrollDepth,
    cleanup: () => {
      if (observer) {
        observer.disconnect();
      }
      sentinels.forEach((s) => {
        try {
          s.parentElement?.removeChild(s);
        } catch {
          // Element may already be removed
        }
      });
    },
  };
}

/**
 * Record time spent, send on beforeunload.
 */
export function trackTimeOnPage(): { getDuration: () => number; cleanup: () => void } {
  const startTime = Date.now();

  const getDuration = () => Math.round((Date.now() - startTime) / 1000);

  const sendDuration = () => {
    const duration = getDuration();
    const sessionId = getSessionId();
    if (duration > 0 && sessionId) {
      const data = JSON.stringify({
        path: window.location.pathname,
        sessionId,
        duration,
      });

      // Use sendBeacon for reliable delivery on page unload
      if (navigator.sendBeacon) {
        const blob = new Blob([data], { type: "application/json" });
        navigator.sendBeacon("/api/analytics/track", blob);
      } else {
        fetch("/api/analytics/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: data,
          keepalive: true,
        }).catch(() => {});
      }
    }
  };

  window.addEventListener("beforeunload", sendDuration);

  return {
    getDuration,
    cleanup: () => {
      window.removeEventListener("beforeunload", sendDuration);
    },
  };
}

/**
 * Call trackPageView on mount, set up scroll tracking and time tracking.
 * Return cleanup function.
 */
export function useAnalytics(): void {
  const cleanupRef = useRef<(() => void) | null>(null);

  const setupTracking = useCallback(() => {
    trackPageView();
    const scrollTracker = trackScrollDepth();
    const timeTracker = trackTimeOnPage();

    return () => {
      scrollTracker.cleanup();
      timeTracker.cleanup();
    };
  }, []);

  useEffect(() => {
    cleanupRef.current = setupTracking();

    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
      }
    };
  }, [setupTracking]);
}
