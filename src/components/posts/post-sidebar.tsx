"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import toast from "react-hot-toast";

interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  children?: Category[];
}

interface Tag {
  id: string;
  name: string;
  slug: string;
}

interface MediaAsset {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  alt: string | null;
  filename: string;
}

interface PostSidebarProps {
  siteId: string;
  status: string;
  onStatusChange: (status: string) => void;
  selectedCategoryIds: string[];
  onCategoryChange: (ids: string[]) => void;
  selectedTagIds: string[];
  onTagChange: (ids: string[]) => void;
  tags: Tag[];
  featuredImage: MediaAsset | null;
  onFeaturedImageChange: (asset: MediaAsset | null) => void;
  onOpenMediaPicker: () => void;
  excerpt: string;
  onExcerptChange: (excerpt: string) => void;
  scheduledAt: string;
  onScheduledAtChange: (date: string) => void;
  metaTitle: string;
  onMetaTitleChange: (v: string) => void;
  metaDescription: string;
  onMetaDescriptionChange: (v: string) => void;
  ogImage: string;
  onOgImageChange: (v: string) => void;
  canonicalUrl: string;
  onCanonicalUrlChange: (v: string) => void;
  noIndex: boolean;
  onNoIndexChange: (v: boolean) => void;
  onPublish: () => void;
  onSaveDraft: () => void;
  isSubmitting: boolean;
}

export default function PostSidebar({
  siteId,
  status,
  onStatusChange,
  selectedCategoryIds,
  onCategoryChange,
  selectedTagIds,
  onTagChange,
  tags: existingTags,
  featuredImage,
  onFeaturedImageChange,
  onOpenMediaPicker,
  excerpt,
  onExcerptChange,
  scheduledAt,
  onScheduledAtChange,
  metaTitle,
  onMetaTitleChange,
  metaDescription,
  onMetaDescriptionChange,
  ogImage,
  onOgImageChange,
  canonicalUrl,
  onCanonicalUrlChange,
  noIndex,
  onNoIndexChange,
  onPublish,
  onSaveDraft,
  isSubmitting,
}: PostSidebarProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>(existingTags);
  const [tagInput, setTagInput] = useState("");
  const [tagSuggestions, setTagSuggestions] = useState<Tag[]>([]);
  const [seoOpen, setSeoOpen] = useState(false);
  const [showSchedule, setShowSchedule] = useState(status === "SCHEDULED");
  const tagInputRef = useRef<HTMLInputElement>(null);

  // Fetch categories
  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await fetch(
          `/api/categories?siteId=${siteId}&tree=true`
        );
        if (res.ok) {
          const data = await res.json();
          setCategories(data.categories || []);
        }
      } catch {
        // Categories may not be loaded yet
      }
    }
    if (siteId) loadCategories();
  }, [siteId]);

  // Fetch all tags for autocomplete
  useEffect(() => {
    async function loadTags() {
      try {
        const res = await fetch(`/api/tags?siteId=${siteId}`);
        if (res.ok) {
          const data = await res.json();
          setAllTags(data.tags || []);
        }
      } catch {
        // Tags may not be loaded yet
      }
    }
    if (siteId) loadTags();
  }, [siteId]);

  // Tag autocomplete
  useEffect(() => {
    if (tagInput.trim()) {
      const lower = tagInput.toLowerCase();
      const suggestions = allTags
        .filter(
          (t) =>
            t.name.toLowerCase().includes(lower) &&
            !selectedTagIds.includes(t.id)
        )
        .slice(0, 5);
      setTagSuggestions(suggestions);
    } else {
      setTagSuggestions([]);
    }
  }, [tagInput, allTags, selectedTagIds]);

  const addTag = useCallback(
    (tag: Tag) => {
      if (!selectedTagIds.includes(tag.id)) {
        onTagChange([...selectedTagIds, tag.id]);
      }
      setTagInput("");
      setTagSuggestions([]);
    },
    [selectedTagIds, onTagChange]
  );

  const removeTag = useCallback(
    (tagId: string) => {
      onTagChange(selectedTagIds.filter((id) => id !== tagId));
    },
    [selectedTagIds, onTagChange]
  );

  const createAndAddTag = useCallback(async () => {
    if (!tagInput.trim()) return;

    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tagInput.trim(), siteId }),
      });

      if (res.ok) {
        const newTag = await res.json();
        setAllTags((prev) => [...prev, newTag]);
        addTag(newTag);
      } else {
        toast.error("Failed to create tag");
      }
    } catch {
      toast.error("Failed to create tag");
    }
  }, [tagInput, siteId, addTag]);

  const handleTagKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (tagSuggestions.length > 0) {
        addTag(tagSuggestions[0]);
      } else if (tagInput.trim()) {
        createAndAddTag();
      }
    }
  };

  const toggleCategory = (categoryId: string) => {
    if (selectedCategoryIds.includes(categoryId)) {
      onCategoryChange(selectedCategoryIds.filter((id) => id !== categoryId));
    } else {
      onCategoryChange([...selectedCategoryIds, categoryId]);
    }
  };

  const renderCategoryTree = (cats: Category[], depth: number = 0) => {
    return cats.map((cat) => (
      <div key={cat.id}>
        <label
          className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-50 rounded px-1"
          style={{ paddingLeft: `${depth * 16 + 4}px` }}
        >
          <input
            type="checkbox"
            checked={selectedCategoryIds.includes(cat.id)}
            onChange={() => toggleCategory(cat.id)}
            className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="text-sm text-gray-700">{cat.name}</span>
        </label>
        {cat.children && cat.children.length > 0 && (
          <div>{renderCategoryTree(cat.children, depth + 1)}</div>
        )}
      </div>
    ));
  };

  const selectedTagObjects = allTags.filter((t) =>
    selectedTagIds.includes(t.id)
  );

  return (
    <div className="w-80 flex-shrink-0 space-y-6 overflow-y-auto max-h-[calc(100vh-80px)] p-4">
      {/* Publish Actions */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Publish</h3>

        {/* Status Selector */}
        <div className="mb-3">
          <label className="label">Status</label>
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="input"
          >
            <option value="DRAFT">Draft</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        {/* Schedule Date */}
        {(status === "SCHEDULED" || showSchedule) && (
          <div className="mb-3">
            <label className="label">Schedule For</label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => onScheduledAtChange(e.target.value)}
              className="input"
            />
          </div>
        )}

        {status !== "SCHEDULED" && !showSchedule && (
          <button
            type="button"
            onClick={() => {
              setShowSchedule(true);
              onStatusChange("SCHEDULED");
            }}
            className="text-sm text-brand-600 hover:text-brand-700 mb-3"
          >
            Schedule for later
          </button>
        )}

        <div className="flex gap-2 mt-3">
          <button
            onClick={onSaveDraft}
            disabled={isSubmitting}
            className="btn-secondary flex-1"
          >
            Save Draft
          </button>
          <button
            onClick={onPublish}
            disabled={isSubmitting}
            className="btn-primary flex-1"
          >
            {isSubmitting ? "Saving..." : status === "SCHEDULED" ? "Schedule" : "Publish"}
          </button>
        </div>
      </div>

      {/* Categories */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
        <div className="max-h-48 overflow-y-auto">
          {categories.length > 0 ? (
            renderCategoryTree(categories)
          ) : (
            <p className="text-sm text-gray-400">No categories available</p>
          )}
        </div>
      </div>

      {/* Tags */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Tags</h3>

        {/* Selected Tags */}
        {selectedTagObjects.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {selectedTagObjects.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
              >
                {tag.name}
                <button
                  onClick={() => removeTag(tag.id)}
                  className="text-brand-400 hover:text-brand-600"
                >
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Tag Input with Autocomplete */}
        <div className="relative">
          <input
            ref={tagInputRef}
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder="Add a tag..."
            className="input"
          />
          {tagSuggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-lg border border-gray-200 bg-white shadow-lg">
              {tagSuggestions.map((tag) => (
                <button
                  key={tag.id}
                  onClick={() => addTag(tag)}
                  className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  {tag.name}
                </button>
              ))}
            </div>
          )}
          {tagInput.trim() && tagSuggestions.length === 0 && (
            <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-lg border border-gray-200 bg-white shadow-lg">
              <button
                onClick={createAndAddTag}
                className="block w-full text-left px-3 py-2 text-sm text-brand-600 hover:bg-brand-50"
              >
                Create &quot;{tagInput.trim()}&quot;
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Featured Image */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">
          Featured Image
        </h3>
        {featuredImage ? (
          <div className="relative">
            <img
              src={featuredImage.thumbnailUrl || featuredImage.url}
              alt={featuredImage.alt || "Featured image"}
              className="w-full h-40 object-cover rounded-lg"
            />
            <button
              onClick={() => onFeaturedImageChange(null)}
              className="absolute top-2 right-2 p-1 rounded-full bg-white/80 hover:bg-white shadow"
            >
              <svg
                className="w-4 h-4 text-gray-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenMediaPicker}
            className="w-full h-32 rounded-lg border-2 border-dashed border-gray-300 hover:border-brand-400 flex flex-col items-center justify-center text-gray-400 hover:text-brand-500 transition-colors"
          >
            <svg
              className="w-8 h-8 mb-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span className="text-xs">Set featured image</span>
          </button>
        )}
      </div>

      {/* Excerpt */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Excerpt</h3>
        <textarea
          value={excerpt}
          onChange={(e) => onExcerptChange(e.target.value)}
          placeholder="Write a short excerpt..."
          rows={3}
          className="input resize-none"
        />
      </div>

      {/* SEO Section (Collapsible) */}
      <div className="card">
        <button
          onClick={() => setSeoOpen(!seoOpen)}
          className="w-full flex items-center justify-between p-4"
        >
          <h3 className="text-sm font-semibold text-gray-900">SEO Settings</h3>
          <svg
            className={`w-4 h-4 text-gray-400 transition-transform ${
              seoOpen ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {seoOpen && (
          <div className="px-4 pb-4 space-y-3">
            <div>
              <label className="label">Meta Title</label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => onMetaTitleChange(e.target.value)}
                placeholder="SEO title"
                className="input"
                maxLength={60}
              />
              <p className="text-xs text-gray-400 mt-1">
                {metaTitle.length}/60 characters
              </p>
            </div>

            <div>
              <label className="label">Meta Description</label>
              <textarea
                value={metaDescription}
                onChange={(e) => onMetaDescriptionChange(e.target.value)}
                placeholder="SEO description"
                rows={2}
                className="input resize-none"
                maxLength={160}
              />
              <p className="text-xs text-gray-400 mt-1">
                {metaDescription.length}/160 characters
              </p>
            </div>

            <div>
              <label className="label">OG Image URL</label>
              <input
                type="url"
                value={ogImage}
                onChange={(e) => onOgImageChange(e.target.value)}
                placeholder="https://..."
                className="input"
              />
            </div>

            <div>
              <label className="label">Canonical URL</label>
              <input
                type="url"
                value={canonicalUrl}
                onChange={(e) => onCanonicalUrlChange(e.target.value)}
                placeholder="https://..."
                className="input"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => onNoIndexChange(e.target.checked)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-sm text-gray-700">
                No Index (hide from search engines)
              </span>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
