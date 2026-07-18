"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { JSONContent } from "@tiptap/react";

const BlockEditor = dynamic(
  () => import("@/components/editor/block-editor"),
  { ssr: false }
);

interface PageMeta {
  key: string;
  value: string;
}

export default function EditPagePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<JSONContent | null>(null);
  const [status, setStatus] = useState("DRAFT");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPage();
  }, [params.id]);

  async function fetchPage() {
    try {
      const res = await fetch(`/api/posts/${params.id}`);
      if (!res.ok) throw new Error("Failed to fetch page");
      const data = await res.json();

      setTitle(data.title || "");
      setContent(data.content);
      setStatus(data.status || "DRAFT");

      // Extract meta values
      const meta: PageMeta[] = data.meta || data.postMeta || [];
      const mt = meta.find((m) => m.key === "metaTitle")?.value || "";
      const md = meta.find((m) => m.key === "metaDescription")?.value || "";
      setMetaTitle(mt);
      setMetaDescription(md);
    } catch {
      setError("Failed to load page");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSave(newStatus?: string) {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        content,
      };

      if (newStatus) {
        payload.status = newStatus;
      }

      // Build meta array
      const meta: { key: string; value: string }[] = [
        { key: "isPage", value: "true" },
      ];
      if (metaTitle.trim()) {
        meta.push({ key: "metaTitle", value: metaTitle.trim() });
      }
      if (metaDescription.trim()) {
        meta.push({ key: "metaDescription", value: metaDescription.trim() });
      }
      payload.meta = meta;

      const res = await fetch(`/api/posts/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save page");
      }

      if (newStatus) {
        setStatus(newStatus);
      }

      router.push("/admin/pages");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/admin/pages" className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edit Page</h1>
            <p className="text-gray-600 mt-1">Loading...</p>
          </div>
        </div>
        <div className="card p-8 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-6" />
          <div className="space-y-3">
            <div className="h-4 bg-gray-100 rounded w-3/4" />
            <div className="h-4 bg-gray-100 rounded w-1/2" />
            <div className="h-4 bg-gray-100 rounded w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/pages" className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edit Page</h1>
            <p className="text-gray-600 mt-1">
              <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium ${
                status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"
              }`}>
                {status}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSave()}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            Save
          </button>
          {status !== "PUBLISHED" && (
            <button
              onClick={() => handleSave("PUBLISHED")}
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Publish"}
            </button>
          )}
          {status === "PUBLISHED" && (
            <button
              onClick={() => handleSave("DRAFT")}
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-amber-700 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors disabled:opacity-50"
            >
              Unpublish
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-4">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-2xl font-bold text-gray-900 border-0 focus:outline-none focus:ring-0 placeholder-gray-300"
              placeholder="Page title..."
            />
          </div>

          {content && (
            <BlockEditor
              content={content}
              onChange={setContent}
              placeholder="Start writing your page content..."
            />
          )}
        </div>

        {/* Sidebar - SEO Panel */}
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              SEO Settings
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Meta Title
                </label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="Custom meta title..."
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  {metaTitle.length}/60 characters
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Meta Description
                </label>
                <textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                  placeholder="Brief description for search engines..."
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  {metaDescription.length}/160 characters
                </p>
              </div>
            </div>

            {/* SEO Preview */}
            {(title || metaTitle) && (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-xs text-gray-400 mb-2 font-medium">Search Preview</p>
                <p className="text-sm text-blue-700 font-medium truncate">
                  {metaTitle || title}
                </p>
                <p className="text-xs text-emerald-700 truncate">
                  example.com/{title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}
                </p>
                {metaDescription && (
                  <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                    {metaDescription}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
