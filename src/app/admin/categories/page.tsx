"use client";

import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import CategoryTree, {
  CategoryTreeNode,
} from "@/components/categories/category-tree";
import CategoryForm from "@/components/categories/category-form";
import {
  buildCategoryTree,
  flattenCategoryTree,
} from "@/lib/category-utils";

interface FlatCategory {
  id: string;
  siteId: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<FlatCategory[]>([]);
  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryTreeNode | null>(null);
  const [editingCategory, setEditingCategory] =
    useState<CategoryTreeNode | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<CategoryTreeNode | null>(
    null
  );

  // Fetch siteId from the first available site
  const [siteId, setSiteId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSiteId() {
      try {
        // Try to get siteId from existing categories or use a default approach
        // In production, this would come from context or URL params
        const res = await fetch("/api/categories?siteId=");
        if (!res.ok) {
          // If no siteId works, try to find one
          setSiteId("default");
        }
      } catch {
        setSiteId("default");
      }
    }
    // Use a simple default for now
    setSiteId("default");
  }, []);

  const fetchCategories = useCallback(async () => {
    if (!siteId) return;
    try {
      const res = await fetch(`/api/categories?siteId=${siteId}`);
      if (!res.ok) throw new Error("Failed to fetch categories");
      const data: FlatCategory[] = await res.json();
      setCategories(data);

      // Build tree from flat data
      const treeData = buildCategoryTree(
        data.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          parentId: c.parentId,
          sortOrder: c.sortOrder,
          postCount: c.postCount,
        }))
      );
      setTree(treeData);
    } catch {
      toast.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Get flat options for parent selector (with depth for indentation)
  const parentOptions = flattenCategoryTree(tree).map((c) => ({
    id: c.id,
    name: c.name,
    depth: c.depth,
  }));

  async function handleCreate(data: {
    name: string;
    slug: string;
    description: string;
    parentId: string | null;
  }) {
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, siteId }),
    });

    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error || "Failed to create category");
      return;
    }

    toast.success("Category created");
    setShowCreateForm(false);
    await fetchCategories();
  }

  async function handleUpdate(data: {
    name: string;
    slug: string;
    description: string;
    parentId: string | null;
  }) {
    if (!editingCategory) return;

    const res = await fetch(`/api/categories/${editingCategory.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error || "Failed to update category");
      return;
    }

    toast.success("Category updated");
    setEditingCategory(null);
    await fetchCategories();
  }

  async function handleDelete(category: CategoryTreeNode) {
    setDeleteConfirm(category);
  }

  async function confirmDelete() {
    if (!deleteConfirm) return;

    try {
      const res = await fetch(`/api/categories/${deleteConfirm.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete category");
      }

      const result = await res.json();
      let message = "Category deleted";
      if (result.childrenReassigned > 0) {
        message += ` (${result.childrenReassigned} subcategories moved)`;
      }
      toast.success(message);
      setDeleteConfirm(null);
      setSelectedCategory(null);
      setEditingCategory(null);
      await fetchCategories();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete category"
      );
    }
  }

  async function handleMove(categoryId: string, direction: "up" | "down") {
    const category = categories.find((c) => c.id === categoryId);
    if (!category) return;

    // Find siblings (categories with the same parentId)
    const siblings = categories
      .filter((c) => c.parentId === category.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const currentIndex = siblings.findIndex((s) => s.id === categoryId);
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= siblings.length) return;

    // Swap sort orders
    const currentOrder = category.sortOrder;
    const targetOrder = siblings[targetIndex].sortOrder;

    try {
      await Promise.all([
        fetch(`/api/categories/${categoryId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sortOrder:
              targetOrder === currentOrder
                ? currentOrder + (direction === "up" ? -1 : 1)
                : targetOrder,
          }),
        }),
        fetch(`/api/categories/${siblings[targetIndex].id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sortOrder: currentOrder }),
        }),
      ]);

      await fetchCategories();
    } catch {
      toast.error("Failed to reorder categories");
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-8">
          <div className="flex items-center justify-center gap-3 text-gray-500">
            <svg
              className="animate-spin w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            Loading categories...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500 mt-1">
            Organize your posts with hierarchical categories.
          </p>
        </div>
        <button
          onClick={() => {
            setShowCreateForm(!showCreateForm);
            setEditingCategory(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category tree */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-4 py-3 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900">
                Category Tree
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {categories.length}{" "}
                {categories.length === 1 ? "category" : "categories"} total
              </p>
            </div>
            <div className="p-2">
              <CategoryTree
                categories={tree}
                selectedId={
                  selectedCategory?.id || editingCategory?.id || null
                }
                onSelect={(id) => {
                  const node = findNodeInTree(tree, id);
                  setSelectedCategory(node || null);
                  setEditingCategory(null);
                }}
                onEdit={(category) => {
                  setEditingCategory(category);
                  setShowCreateForm(false);
                  setSelectedCategory(null);
                }}
                onDelete={handleDelete}
                onMove={handleMove}
              />
            </div>
          </div>
        </div>

        {/* Side panel: create/edit form or category details */}
        <div className="lg:col-span-1">
          {/* Create form */}
          {showCreateForm && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">
                New Category
              </h2>
              <CategoryForm
                parentOptions={parentOptions}
                onSubmit={handleCreate}
                onCancel={() => setShowCreateForm(false)}
              />
            </div>
          )}

          {/* Edit form */}
          {editingCategory && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">
                Edit Category
              </h2>
              <CategoryForm
                key={editingCategory.id}
                initialData={{
                  id: editingCategory.id,
                  name: editingCategory.name,
                  slug: editingCategory.slug,
                  description: editingCategory.description,
                  parentId: editingCategory.parentId,
                }}
                parentOptions={parentOptions}
                onSubmit={handleUpdate}
                onCancel={() => setEditingCategory(null)}
                isEditing
                excludeCategoryId={editingCategory.id}
              />
            </div>
          )}

          {/* Selected category details */}
          {selectedCategory && !editingCategory && !showCreateForm && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">
                Category Details
              </h2>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs font-medium text-gray-500">Name</dt>
                  <dd className="text-sm text-gray-900">
                    {selectedCategory.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-gray-500">Slug</dt>
                  <dd className="text-sm text-gray-900 font-mono">
                    {selectedCategory.slug}
                  </dd>
                </div>
                {selectedCategory.description && (
                  <div>
                    <dt className="text-xs font-medium text-gray-500">
                      Description
                    </dt>
                    <dd className="text-sm text-gray-900">
                      {selectedCategory.description}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs font-medium text-gray-500">Posts</dt>
                  <dd className="text-sm text-gray-900">
                    {selectedCategory.postCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-gray-500">
                    Subcategories
                  </dt>
                  <dd className="text-sm text-gray-900">
                    {selectedCategory.children.length}
                  </dd>
                </div>
              </dl>
              <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                <button
                  onClick={() => {
                    setEditingCategory(selectedCategory);
                    setSelectedCategory(null);
                  }}
                  className="flex-1 px-3 py-2 text-sm font-medium text-brand-700 bg-brand-50 rounded-lg hover:bg-brand-100 transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(selectedCategory)}
                  className="flex-1 px-3 py-2 text-sm font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* Empty state hint */}
          {!showCreateForm && !editingCategory && !selectedCategory && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-gray-500">
              <svg
                className="w-10 h-10 mx-auto mb-3 text-gray-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="text-sm">
                Select a category to view details, or click &quot;Add
                Category&quot; to create a new one.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Delete Category
            </h3>
            <p className="text-sm text-gray-600 mb-1">
              Are you sure you want to delete &quot;{deleteConfirm.name}
              &quot;?
            </p>
            {deleteConfirm.children.length > 0 && (
              <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg mb-3">
                This category has {deleteConfirm.children.length} subcategor
                {deleteConfirm.children.length === 1 ? "y" : "ies"} that will
                be moved to its parent.
              </p>
            )}
            {deleteConfirm.postCount > 0 && (
              <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg mb-3">
                {deleteConfirm.postCount}{" "}
                {deleteConfirm.postCount === 1 ? "post" : "posts"} will be
                uncategorized.
              </p>
            )}
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Helper to find a node in the tree by ID */
function findNodeInTree(
  nodes: CategoryTreeNode[],
  id: string
): CategoryTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeInTree(node.children, id);
    if (found) return found;
  }
  return null;
}
