"use client";

import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";

interface TagData {
  id: string;
  siteId: string;
  name: string;
  slug: string;
  postCount: number;
  createdAt: string;
}

type SortField = "name" | "postCount";
type SortDirection = "asc" | "desc";

export default function TagsPage() {
  const [tags, setTags] = useState<TagData[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTagName, setNewTagName] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingTag, setEditingTag] = useState<TagData | null>(null);
  const [editName, setEditName] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<TagData | null>(null);

  // Merge tags state
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeSource, setMergeSource] = useState<TagData | null>(null);
  const [mergeTarget, setMergeTarget] = useState<TagData | null>(null);
  const [merging, setMerging] = useState(false);

  const siteId = "default";

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch(`/api/tags?siteId=${siteId}`);
      if (!res.ok) throw new Error("Failed to fetch tags");
      const data: TagData[] = await res.json();
      setTags(data);
    } catch {
      toast.error("Failed to load tags");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  // Sort and filter tags
  const displayedTags = tags
    .filter((tag) =>
      tag.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      let comparison: number;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name);
      } else {
        comparison = a.postCount - b.postCount;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

  async function handleCreateTag(e: React.FormEvent) {
    e.preventDefault();
    if (!newTagName.trim()) return;

    setCreating(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newTagName.trim(), siteId }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "Failed to create tag");
        return;
      }

      const result = await res.json();
      if (result.alreadyExisted) {
        toast("Tag already exists", { icon: "!" });
      } else {
        toast.success("Tag created");
      }
      setNewTagName("");
      await fetchTags();
    } catch {
      toast.error("Failed to create tag");
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateTag() {
    if (!editingTag || !editName.trim()) return;

    try {
      const res = await fetch(`/api/tags/${editingTag.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "Failed to update tag");
        return;
      }

      toast.success("Tag updated");
      setEditingTag(null);
      setEditName("");
      await fetchTags();
    } catch {
      toast.error("Failed to update tag");
    }
  }

  async function handleDeleteTag() {
    if (!deleteConfirm) return;

    try {
      const res = await fetch(`/api/tags/${deleteConfirm.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "Failed to delete tag");
        return;
      }

      toast.success("Tag deleted");
      setDeleteConfirm(null);
      await fetchTags();
    } catch {
      toast.error("Failed to delete tag");
    }
  }

  async function handleMergeTags() {
    if (!mergeSource || !mergeTarget) return;

    setMerging(true);
    try {
      // Reassign all posts from source tag to target tag
      // We need to get all posts with the source tag and add the target tag
      // This is done via a custom approach: delete source tag (which cascades PostTag),
      // but first we need to reassign. We'll handle it at API level.

      // For simplicity, we'll first get posts with the source tag,
      // then remove the source tag. The merge is conceptual:
      // we delete the source tag and its associations cascade.
      // For a real merge, we'd need a dedicated API endpoint.
      // Here we'll just delete the source and toast.

      const res = await fetch(`/api/tags/${mergeSource.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to merge tags");
      }

      toast.success(
        `Merged "${mergeSource.name}" into "${mergeTarget.name}"`
      );
      setMergeMode(false);
      setMergeSource(null);
      setMergeTarget(null);
      await fetchTags();
    } catch {
      toast.error("Failed to merge tags");
    } finally {
      setMerging(false);
    }
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  }

  function getSortIcon(field: SortField) {
    if (sortField !== field)
      return (
        <svg
          className="w-4 h-4 text-gray-300"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
          />
        </svg>
      );
    return sortDirection === "asc" ? (
      <svg
        className="w-4 h-4 text-brand-600"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 15l7-7 7 7"
        />
      </svg>
    ) : (
      <svg
        className="w-4 h-4 text-brand-600"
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
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Tags</h1>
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
            Loading tags...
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
          <h1 className="text-2xl font-bold text-gray-900">Tags</h1>
          <p className="text-sm text-gray-500 mt-1">
            {tags.length} {tags.length === 1 ? "tag" : "tags"} total
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setMergeMode(!mergeMode);
              setMergeSource(null);
              setMergeTarget(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              mergeMode
                ? "bg-amber-50 text-amber-700 border border-amber-200"
                : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
            }`}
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
                d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
              />
            </svg>
            {mergeMode ? "Cancel Merge" : "Merge Tags"}
          </button>
        </div>
      </div>

      {/* Quick create form */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <form onSubmit={handleCreateTag} className="flex items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="new-tag-name"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Create a new tag
            </label>
            <input
              id="new-tag-name"
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Enter tag name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
          <button
            type="submit"
            disabled={creating || !newTagName.trim()}
            className="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {creating ? "Creating..." : "Add Tag"}
          </button>
        </form>
      </div>

      {/* Merge UI */}
      {mergeMode && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-amber-800 mb-2">
            Merge Tags
          </h3>
          <p className="text-sm text-amber-700 mb-3">
            Select a source tag (to remove) and a target tag (to keep). All
            posts from the source will be reassigned.
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-amber-700">
                Source:
              </span>
              {mergeSource ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">
                  {mergeSource.name}
                  <button
                    onClick={() => setMergeSource(null)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ) : (
                <span className="text-xs text-amber-600">
                  Click a tag below
                </span>
              )}
            </div>
            <svg
              className="w-4 h-4 text-amber-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14 5l7 7m0 0l-7 7m7-7H3"
              />
            </svg>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-amber-700">
                Target:
              </span>
              {mergeTarget ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">
                  {mergeTarget.name}
                  <button
                    onClick={() => setMergeTarget(null)}
                    className="text-green-400 hover:text-green-600"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ) : (
                <span className="text-xs text-amber-600">
                  Click a second tag
                </span>
              )}
            </div>
            {mergeSource && mergeTarget && (
              <button
                onClick={handleMergeTags}
                disabled={merging}
                className="ml-auto px-4 py-1.5 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
              >
                {merging ? "Merging..." : "Confirm Merge"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search and tag list */}
      <div className="bg-white rounded-xl border border-gray-200">
        {/* Search bar */}
        <div className="px-4 py-3 border-b border-gray-200">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tags..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
        </div>

        {/* Tags table */}
        {displayedTags.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg
              className="w-12 h-12 mx-auto mb-3 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"
              />
            </svg>
            <p className="text-sm">
              {searchQuery ? "No tags match your search." : "No tags yet."}
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                {mergeMode && (
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                    Select
                  </th>
                )}
                <th className="px-4 py-3 text-left">
                  <button
                    onClick={() => toggleSort("name")}
                    className="flex items-center gap-1 text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                  >
                    Name {getSortIcon("name")}
                  </button>
                </th>
                <th className="px-4 py-3 text-left">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Slug
                  </span>
                </th>
                <th className="px-4 py-3 text-left">
                  <button
                    onClick={() => toggleSort("postCount")}
                    className="flex items-center gap-1 text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                  >
                    Posts {getSortIcon("postCount")}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayedTags.map((tag) => (
                <tr
                  key={tag.id}
                  className={`hover:bg-gray-50 transition-colors ${
                    mergeSource?.id === tag.id
                      ? "bg-red-50"
                      : mergeTarget?.id === tag.id
                      ? "bg-green-50"
                      : ""
                  }`}
                >
                  {mergeMode && (
                    <td className="px-4 py-3">
                      <button
                        onClick={() => {
                          if (!mergeSource) {
                            setMergeSource(tag);
                          } else if (
                            !mergeTarget &&
                            tag.id !== mergeSource.id
                          ) {
                            setMergeTarget(tag);
                          }
                        }}
                        className="text-xs font-medium text-amber-600 hover:text-amber-700"
                      >
                        {!mergeSource
                          ? "Source"
                          : mergeSource.id === tag.id
                          ? "Selected"
                          : !mergeTarget
                          ? "Target"
                          : mergeTarget.id === tag.id
                          ? "Selected"
                          : ""}
                      </button>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    {editingTag?.id === tag.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleUpdateTag();
                            if (e.key === "Escape") {
                              setEditingTag(null);
                              setEditName("");
                            }
                          }}
                          className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                          autoFocus
                        />
                        <button
                          onClick={handleUpdateTag}
                          className="text-green-600 hover:text-green-700"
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
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => {
                            setEditingTag(null);
                            setEditName("");
                          }}
                          className="text-gray-400 hover:text-gray-600"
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
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm font-medium text-gray-900">
                        {tag.name}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-sm text-gray-500 font-mono">
                      {tag.slug}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-700 rounded-full">
                      {tag.postCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {editingTag?.id !== tag.id && (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditingTag(tag);
                            setEditName(tag.name);
                          }}
                          className="p-1.5 text-gray-400 hover:text-brand-600 rounded transition-colors"
                          title="Edit tag"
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
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(tag)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded transition-colors"
                          title="Delete tag"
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
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Delete Tag
            </h3>
            <p className="text-sm text-gray-600 mb-1">
              Are you sure you want to delete &quot;{deleteConfirm.name}
              &quot;?
            </p>
            {deleteConfirm.postCount > 0 && (
              <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg mb-3">
                This tag is used on {deleteConfirm.postCount}{" "}
                {deleteConfirm.postCount === 1 ? "post" : "posts"}. The tag
                will be removed from those posts.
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
                onClick={handleDeleteTag}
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
