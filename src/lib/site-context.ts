"use client";

import { createContext, useContext } from "react";

// ============================================================================
// Site Context - Client-side site scoping for multi-site support
// ============================================================================

export interface SiteInfo {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  logoUrl: string | null;
}

export interface SiteContextValue {
  currentSite: SiteInfo | null;
  sites: SiteInfo[];
  switchSite: (siteId: string) => void;
  isLoading: boolean;
}

export const SiteContext = createContext<SiteContextValue>({
  currentSite: null,
  sites: [],
  switchSite: () => {},
  isLoading: true,
});

export function useSiteContext() {
  return useContext(SiteContext);
}

// ============================================================================
// Cookie-based site ID persistence
// ============================================================================

const SITE_ID_KEY = "cms_current_site_id";

/**
 * Get the current site ID from localStorage.
 */
export function getCurrentSiteId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SITE_ID_KEY);
}

/**
 * Set the current site ID in localStorage.
 */
export function setCurrentSiteId(siteId: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SITE_ID_KEY, siteId);
}

/**
 * Clear the current site ID from localStorage.
 */
export function clearCurrentSiteId(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SITE_ID_KEY);
}
