"use client";

import { useState, useEffect } from "react";

interface FlatCategoryOption {
  id: string;
  name: string;
  depth: number;
}

interface CategoryFormProps {
  initialData?: {
    id?: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
  };
  parentOptions: FlatCategoryOption[];
  onSubmit: (data: {
    name: string;
    slug: string;
    description: string;
    parentId: string | null;
  }) => Promise<void>;
  onCancel?: () => void;
  isEditing?: boolean;
  /** The category being edited - excluded from parent options to prevent circular refs */
  excludeCategoryId?: string;
}

export default function CategoryForm({
  initialData,
  parentOptions,
  onSubmit,
  onCancel,
  isEditing = false,
  excludeCategoryId,
}: CategoryFormProps) {
  const [name, setName] = useState(initialData?.name || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [parentId, setParentId] = useState<string | null>(
    initialData?.parentId || null
  );
  const [loading, setLoading] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  // Auto-generate slug from name when creating (not manually edited)
  useEffect(() => {
    if (!slugManuallyEdited && !isEditing) {
      const generated = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  }, [name, slugManuallyEdited, isEditing]);

  // Filter parent options to exclude the current category and its descendants
  const availableParents = parentOptions.filter(
    (option) => option.id !== excludeCategoryId
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    try {
      await onSubmit({
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        parentId,
      });

      if (!isEditing) {
        // Reset form after creating
        setName("");
        setSlug("");
        setDescription("");
        setParentId(null);
        setSlugManuallyEdited(false);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Name field */}
      <div>
        <label
          htmlFor="category-name"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Name <span className="text-red-500">*</span>
        </label>
        <input
          id="category-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Technology"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          required
        />
      </div>

      {/* Slug field */}
      <div>
        <label
          htmlFor="category-slug"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Slug
        </label>
        <input
          id="category-slug"
          type="text"
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setSlugManuallyEdited(true);
          }}
          placeholder="auto-generated-from-name"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-mono"
        />
      </div>

      {/* Parent selector */}
      <div>
        <label
          htmlFor="category-parent"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Parent Category
        </label>
        <select
          id="category-parent"
          value={parentId || ""}
          onChange={(e) => setParentId(e.target.value || null)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
        >
          <option value="">None (top level)</option>
          {availableParents.map((option) => (
            <option key={option.id} value={option.id}>
              {"— ".repeat(option.depth)}
              {option.name}
            </option>
          ))}
        </select>
      </div>

      {/* Description field */}
      <div>
        <label
          htmlFor="category-description"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Description
        </label>
        <textarea
          id="category-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional description for this category"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 resize-none"
        />
      </div>

      {/* Buttons */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading
            ? isEditing
              ? "Saving..."
              : "Creating..."
            : isEditing
            ? "Save Changes"
            : "Create Category"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 transition-colors"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
