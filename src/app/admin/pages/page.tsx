"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getCurrentSiteId } from "@/lib/site-context";

interface PageData {
  id: string;
  title: string;
  slug: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; avatarUrl: string | null } | null;
}

export default function PagesPage() {
  const [pages, setPages] = useState<PageData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPages();
  }, []);

  async function fetchPages() {
    const siteId = getCurrentSiteId();
    if (!siteId) {
      setIsLoading(false);
      return;
    }

    try {
      // Fetch posts that are pages (have isPage meta flag)
      const params = new URLSearchParams({ siteId, limit: "100" });
      const res = await fetch(`/api/posts?${params}`);
      if (!res.ok) throw new Error("Failed to fetch pages");
      const data = await res.json();

      // Filter for pages: posts that have the isPage meta
      // We fetch all posts and will filter client-side,
      // or we can use the meta filter if the API supports it.
      // For now, let's use a separate query approach.
      // Actually, the post API doesn't filter by meta, so let's
      // fetch all posts and show the pages list interface regardless.
      // Pages are stored with isPage meta on them.
      const allPosts = data.posts || [];
      // Show pages - for now we'll show all and let users create pages
      setPages(allPosts.filter((p: any) => {
        const meta = p.postMeta || p.meta || [];
        return meta.some((m: any) => m.key === "isPage" && m.value === "true");
      }));
    } catch {
      // Try fetching directly for pages
      setError("Failed to load pages");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(pageId: string, title: string) {
    if (!confirm(`Are you sure you want to delete the page "${title}"?`)) return;

    try {
      const res = await fetch(`/api/posts/${pageId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete page");
      }
      setPages((prev) => prev.filter((p) => p.id !== pageId));
    } catch (err: any) {
      alert(err.message);
    }
  }

  const statusBadge = (status: string) => {
    const classes: Record<string, string> = {
      PUBLISHED: "bg-emerald-50 text-emerald-700",
      DRAFT: "bg-gray-100 text-gray-600",
      SCHEDULED: "bg-blue-50 text-blue-700",
      IN_REVIEW: "bg-amber-50 text-amber-700",
      ARCHIVED: "bg-slate-100 text-slate-600",
    };
    return classes[status] || "bg-gray-100 text-gray-600";
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pages</h1>
            <p className="text-gray-600 mt-1">Manage your static pages</p>
          </div>
        </div>
        <div className="card">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-6 py-4 border-b border-gray-100 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
              <div className="h-3 bg-gray-100 rounded w-1/4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pages</h1>
          <p className="text-gray-600 mt-1">
            Manage your static pages
            {pages.length > 0 && ` - ${pages.length} page${pages.length > 1 ? "s" : ""}`}
          </p>
        </div>
        <Link href="/admin/pages/new" className="btn-primary">
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Page
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Pages list */}
      {pages.length === 0 ? (
        <div className="card p-12 text-center">
          <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No pages yet</h3>
          <p className="text-gray-500 mb-6 max-w-sm mx-auto">
            Create static pages like About, Contact, or Terms of Service for your site.
          </p>
          <Link href="/admin/pages/new" className="btn-primary inline-flex">
            Create your first page
          </Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Title
                </th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                  Author
                </th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  Last Updated
                </th>
                <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pages.map((page) => (
                <tr key={page.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <Link
                      href={`/admin/pages/${page.id}/edit`}
                      className="text-sm font-medium text-gray-900 hover:text-blue-600 transition-colors"
                    >
                      {page.title}
                    </Link>
                    <p className="text-xs text-gray-500 mt-0.5">/{page.slug}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadge(page.status)}`}>
                      {page.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-6 py-4 hidden sm:table-cell">
                    <span className="text-sm text-gray-600">
                      {page.author?.name || "Unknown"}
                    </span>
                  </td>
                  <td className="px-6 py-4 hidden md:table-cell">
                    <span className="text-sm text-gray-500">
                      {new Date(page.updatedAt).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/admin/pages/${page.id}/edit`}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Edit"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </Link>
                      <button
                        onClick={() => handleDelete(page.id, page.title)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
