"use client";

import { useState } from "react";

interface SEOPanelProps {
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  canonicalUrl: string;
  noindex: boolean;
  slug?: string;
  siteName?: string;
  onChange: (data: {
    metaTitle: string;
    metaDescription: string;
    ogImage: string;
    canonicalUrl: string;
    noindex: boolean;
  }) => void;
}

export default function SEOPanel({
  metaTitle,
  metaDescription,
  ogImage,
  canonicalUrl,
  noindex,
  slug = "",
  siteName = "My Site",
  onChange,
}: SEOPanelProps) {
  const [activePreview, setActivePreview] = useState<"serp" | "social">("serp");

  const handleChange = (field: string, value: string | boolean) => {
    onChange({
      metaTitle,
      metaDescription,
      ogImage,
      canonicalUrl,
      noindex,
      [field]: value,
    });
  };

  const titleLength = metaTitle.length;
  const descriptionLength = metaDescription.length;

  return (
    <div className="space-y-5">
      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
        SEO Settings
      </h3>

      {/* Meta Title */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="label">Meta Title</label>
          <span
            className={`text-xs ${
              titleLength > 60 ? "text-red-500 font-medium" : "text-gray-400"
            }`}
          >
            {titleLength}/60
          </span>
        </div>
        <input
          type="text"
          className="input"
          value={metaTitle}
          onChange={(e) => handleChange("metaTitle", e.target.value)}
          placeholder="Page title for search engines"
          maxLength={70}
        />
        {titleLength > 60 && (
          <p className="text-xs text-red-500 mt-1">
            Title may be truncated in search results
          </p>
        )}
      </div>

      {/* Meta Description */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="label">Meta Description</label>
          <span
            className={`text-xs ${
              descriptionLength > 160 ? "text-red-500 font-medium" : "text-gray-400"
            }`}
          >
            {descriptionLength}/160
          </span>
        </div>
        <textarea
          className="input resize-none"
          rows={3}
          value={metaDescription}
          onChange={(e) => handleChange("metaDescription", e.target.value)}
          placeholder="Brief description for search results"
          maxLength={200}
        />
        {descriptionLength > 160 && (
          <p className="text-xs text-red-500 mt-1">
            Description may be truncated in search results
          </p>
        )}
      </div>

      {/* OG Image */}
      <div>
        <label className="label">OG Image URL</label>
        <input
          type="url"
          className="input"
          value={ogImage}
          onChange={(e) => handleChange("ogImage", e.target.value)}
          placeholder="https://example.com/image.jpg"
        />
        {ogImage && (
          <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
            <img
              src={ogImage}
              alt="OG Image Preview"
              className="w-full h-32 object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
        )}
      </div>

      {/* Canonical URL */}
      <div>
        <label className="label">Canonical URL</label>
        <input
          type="url"
          className="input"
          value={canonicalUrl}
          onChange={(e) => handleChange("canonicalUrl", e.target.value)}
          placeholder="https://example.com/original-page"
        />
        <p className="text-xs text-gray-400 mt-1">
          Set if this content exists at another URL
        </p>
      </div>

      {/* Noindex Toggle */}
      <div className="flex items-center justify-between">
        <div>
          <label className="text-sm font-medium text-gray-700">Noindex</label>
          <p className="text-xs text-gray-400">
            Prevent search engines from indexing this page
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={noindex}
          onClick={() => handleChange("noindex", !noindex)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            noindex ? "bg-brand-600" : "bg-gray-200"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              noindex ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Preview Section */}
      <div className="border-t border-gray-200 pt-4">
        <div className="flex items-center gap-2 mb-3">
          <h4 className="text-sm font-semibold text-gray-900">Preview</h4>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            <button
              onClick={() => setActivePreview("serp")}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                activePreview === "serp"
                  ? "bg-brand-50 text-brand-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Search
            </button>
            <button
              onClick={() => setActivePreview("social")}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                activePreview === "social"
                  ? "bg-brand-50 text-brand-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Social
            </button>
          </div>
        </div>

        {/* Google SERP snippet preview */}
        {activePreview === "serp" && (
          <div className="rounded-lg border border-gray-200 p-4 bg-white">
            <div className="text-xs text-green-700 mb-1 truncate">
              {siteName.toLowerCase().replace(/\s/g, "")}.com
              {slug ? ` > posts > ${slug}` : ""}
            </div>
            <div className="text-lg text-blue-800 hover:underline cursor-pointer leading-snug mb-1 line-clamp-1">
              {metaTitle || "Page Title"}
            </div>
            <div className="text-sm text-gray-600 line-clamp-2">
              {metaDescription || "No description provided. Search engines will generate a snippet from the page content."}
            </div>
          </div>
        )}

        {/* Social card preview */}
        {activePreview === "social" && (
          <div className="rounded-lg border border-gray-200 overflow-hidden bg-white">
            {ogImage ? (
              <div className="w-full h-36 bg-gray-100">
                <img
                  src={ogImage}
                  alt="Social preview"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).parentElement!.innerHTML =
                      '<div class="w-full h-full flex items-center justify-center text-gray-400 text-sm">Image not available</div>';
                  }}
                />
              </div>
            ) : (
              <div className="w-full h-36 bg-gray-100 flex items-center justify-center">
                <span className="text-gray-400 text-sm">No OG image set</span>
              </div>
            )}
            <div className="p-3">
              <div className="text-xs text-gray-500 uppercase mb-1">
                {siteName.toLowerCase().replace(/\s/g, "")}.com
              </div>
              <div className="text-sm font-semibold text-gray-900 line-clamp-1">
                {metaTitle || "Page Title"}
              </div>
              <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                {metaDescription || "No description provided."}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
