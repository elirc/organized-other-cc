"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { format } from "date-fns";
import MediaGrid from "@/components/media/media-grid";
import MediaUpload from "@/components/media/media-upload";

interface MediaAsset {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  url: string;
  thumbnailUrl: string | null;
  alt: string | null;
  caption: string | null;
  createdAt: string;
  uploadedBy?: { id: string; name: string };
  folder?: { id: string; name: string } | null;
}

interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
  children: FolderNode[];
  _count?: { mediaAssets: number };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MediaPage() {
  const { data: session } = useSession();

  // State
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [folders, setFolders] = useState<FolderNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailAsset, setDetailAsset] = useState<MediaAsset | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [siteId, setSiteId] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  // Detail panel editing
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [savingDetail, setSavingDetail] = useState(false);

  // Fetch the user's site
  useEffect(() => {
    async function loadSite() {
      try {
        const res = await fetch("/api/sites");
        if (res.ok) {
          const data = await res.json();
          if (data.sites && data.sites.length > 0) {
            setSiteId(data.sites[0].id);
          }
        }
      } catch {
        // No sites available yet
      }
    }
    loadSite();
  }, []);

  // Fetch media assets
  const fetchAssets = useCallback(async () => {
    if (!siteId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ siteId, page: page.toString(), limit: "30" });
      if (search) params.set("search", search);
      if (typeFilter) params.set("mimeType", typeFilter);
      if (activeFolderId) params.set("folderId", activeFolderId);

      const res = await fetch(`/api/media?${params}`);
      if (res.ok) {
        const data = await res.json();
        setAssets(data.assets || []);
        setTotalPages(data.pagination?.totalPages || 0);
        setTotal(data.pagination?.total || 0);
      }
    } catch {
      toast.error("Failed to load media");
    } finally {
      setLoading(false);
    }
  }, [siteId, search, typeFilter, activeFolderId, page]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // Fetch folders
  const fetchFolders = useCallback(async () => {
    if (!siteId) return;
    try {
      const res = await fetch(`/api/media/folders?siteId=${siteId}`);
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders || []);
      }
    } catch {
      // Silently handle
    }
  }, [siteId]);

  useEffect(() => {
    fetchFolders();
  }, [fetchFolders]);

  const handleUploadComplete = useCallback(
    (asset: MediaAsset) => {
      setAssets((prev) => [asset, ...prev]);
      setShowUpload(false);
    },
    []
  );

  const handleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  const handleOpenDetail = useCallback((asset: MediaAsset) => {
    setDetailAsset(asset);
    setEditAlt(asset.alt || "");
    setEditCaption(asset.caption || "");
  }, []);

  const handleSaveDetail = async () => {
    if (!detailAsset) return;
    setSavingDetail(true);
    try {
      const res = await fetch(`/api/media/${detailAsset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alt: editAlt || null,
          caption: editCaption || null,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setAssets((prev) =>
          prev.map((a) =>
            a.id === detailAsset.id ? { ...a, alt: editAlt, caption: editCaption } : a
          )
        );
        setDetailAsset({ ...detailAsset, alt: editAlt, caption: editCaption });
        toast.success("Asset updated");
      } else {
        toast.error("Failed to update asset");
      }
    } catch {
      toast.error("Failed to update asset");
    } finally {
      setSavingDetail(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    if (!confirm("Are you sure you want to delete this file?")) return;

    try {
      const res = await fetch(`/api/media/${id}`, { method: "DELETE" });
      if (res.ok) {
        setAssets((prev) => prev.filter((a) => a.id !== id));
        if (detailAsset?.id === id) setDetailAsset(null);
        toast.success("File deleted");
      } else {
        toast.error("Failed to delete file");
      }
    } catch {
      toast.error("Failed to delete file");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} file(s)?`)) return;

    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/media/${id}`, { method: "DELETE" })
        )
      );
      setAssets((prev) => prev.filter((a) => !selectedIds.includes(a.id)));
      setSelectedIds([]);
      if (detailAsset && selectedIds.includes(detailAsset.id)) {
        setDetailAsset(null);
      }
      toast.success(`${selectedIds.length} file(s) deleted`);
    } catch {
      toast.error("Failed to delete some files");
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !siteId) return;

    try {
      const res = await fetch("/api/media/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFolderName.trim(),
          parentId: activeFolderId,
          siteId,
        }),
      });

      if (res.ok) {
        toast.success("Folder created");
        setNewFolderName("");
        setShowNewFolder(false);
        fetchFolders();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to create folder");
      }
    } catch {
      toast.error("Failed to create folder");
    }
  };

  const renderFolderTree = (nodes: FolderNode[], depth: number = 0) => {
    return nodes.map((folder) => (
      <div key={folder.id}>
        <button
          onClick={() =>
            setActiveFolderId(
              activeFolderId === folder.id ? null : folder.id
            )
          }
          className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-colors ${
            activeFolderId === folder.id
              ? "bg-brand-50 text-brand-700 font-medium"
              : "text-gray-700 hover:bg-gray-100"
          }`}
          style={{ paddingLeft: `${depth * 12 + 12}px` }}
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
            />
          </svg>
          <span className="truncate">{folder.name}</span>
          {folder._count && (
            <span className="text-xs text-gray-400 ml-auto">
              {folder._count.mediaAssets}
            </span>
          )}
        </button>
        {folder.children?.length > 0 && (
          <div>{renderFolderTree(folder.children, depth + 1)}</div>
        )}
      </div>
    ));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Media Library</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your images, videos, and files
            {total > 0 && (
              <span className="ml-2 text-gray-400">({total} files)</span>
            )}
          </p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="btn-primary"
        >
          <svg
            className="w-4 h-4 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          Upload
        </button>
      </div>

      {/* Upload Area (collapsible) */}
      {showUpload && (
        <div className="card p-6">
          <MediaUpload
            siteId={siteId}
            folderId={activeFolderId}
            onUploadComplete={handleUploadComplete}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex gap-6">
        {/* Folder Sidebar */}
        <div className="w-56 flex-shrink-0">
          <div className="card p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Folders
              </h3>
              <button
                onClick={() => setShowNewFolder(!showNewFolder)}
                className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                title="New folder"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
            </div>

            {showNewFolder && (
              <div className="mb-2 flex gap-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
                  placeholder="Folder name"
                  className="input text-xs py-1"
                  autoFocus
                />
                <button
                  onClick={handleCreateFolder}
                  className="btn-primary text-xs py-1 px-2"
                >
                  Add
                </button>
              </div>
            )}

            {/* All files */}
            <button
              onClick={() => setActiveFolderId(null)}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-colors ${
                !activeFolderId
                  ? "bg-brand-50 text-brand-700 font-medium"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
              <span>All Files</span>
            </button>

            {/* Folder Tree */}
            {folders.length > 0 && (
              <div className="mt-1">{renderFolderTree(folders)}</div>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex items-center gap-3 mb-4">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search files..."
              className="input max-w-xs"
            />

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="input w-auto"
            >
              <option value="">All Types</option>
              <option value="image">Images</option>
              <option value="video">Videos</option>
              <option value="document">Documents</option>
            </select>

            <div className="ml-auto flex items-center gap-2">
              {selectedIds.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  className="btn-danger text-xs"
                >
                  Delete ({selectedIds.length})
                </button>
              )}

              {/* View Mode Toggle */}
              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-2 transition-colors ${
                    viewMode === "grid"
                      ? "bg-brand-50 text-brand-600"
                      : "bg-white text-gray-400 hover:text-gray-600"
                  }`}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-2 transition-colors ${
                    viewMode === "list"
                      ? "bg-brand-50 text-brand-600"
                      : "bg-white text-gray-400 hover:text-gray-600"
                  }`}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Media Grid/List */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
              <span className="ml-3 text-sm text-gray-500">Loading media...</span>
            </div>
          ) : (
            <MediaGrid
              assets={assets}
              viewMode={viewMode}
              selectedIds={selectedIds}
              onSelect={handleSelect}
              onOpen={handleOpenDetail}
            />
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn-secondary text-sm"
              >
                Previous
              </button>
              <span className="text-sm text-gray-500">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="btn-secondary text-sm"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {/* Detail Panel */}
        {detailAsset && (
          <div className="w-80 flex-shrink-0">
            <div className="card sticky top-20">
              {/* Preview */}
              <div className="relative">
                {detailAsset.mimeType.startsWith("image/") ? (
                  <img
                    src={detailAsset.url}
                    alt={detailAsset.alt || detailAsset.originalName}
                    className="w-full h-48 object-contain bg-gray-100 rounded-t-xl"
                  />
                ) : (
                  <div className="w-full h-48 bg-gray-100 rounded-t-xl flex items-center justify-center">
                    <svg
                      className="w-16 h-16 text-gray-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                )}
                <button
                  onClick={() => setDetailAsset(null)}
                  className="absolute top-2 right-2 p-1 rounded-full bg-white/80 hover:bg-white shadow"
                >
                  <svg className="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* File Info */}
                <div>
                  <h3 className="font-medium text-gray-900 text-sm truncate">
                    {detailAsset.originalName}
                  </h3>
                  <div className="mt-1 text-xs text-gray-500 space-y-0.5">
                    <p>Type: {detailAsset.mimeType}</p>
                    <p>Size: {formatFileSize(detailAsset.size)}</p>
                    {detailAsset.width && detailAsset.height && (
                      <p>
                        Dimensions: {detailAsset.width} x {detailAsset.height}
                      </p>
                    )}
                    <p>
                      Uploaded:{" "}
                      {format(new Date(detailAsset.createdAt), "MMM d, yyyy")}
                    </p>
                    {detailAsset.uploadedBy && (
                      <p>By: {detailAsset.uploadedBy.name}</p>
                    )}
                  </div>
                </div>

                {/* URL */}
                <div>
                  <label className="label">URL</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={detailAsset.url}
                      readOnly
                      className="input text-xs"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          window.location.origin + detailAsset.url
                        );
                        toast.success("URL copied");
                      }}
                      className="btn-secondary px-2 flex-shrink-0"
                      title="Copy URL"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Alt Text */}
                <div>
                  <label className="label">Alt Text</label>
                  <input
                    type="text"
                    value={editAlt}
                    onChange={(e) => setEditAlt(e.target.value)}
                    placeholder="Describe this image..."
                    className="input"
                  />
                </div>

                {/* Caption */}
                <div>
                  <label className="label">Caption</label>
                  <textarea
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    placeholder="Optional caption..."
                    rows={2}
                    className="input resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveDetail}
                    disabled={savingDetail}
                    className="btn-primary flex-1 text-sm"
                  >
                    {savingDetail ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => handleDeleteAsset(detailAsset.id)}
                    className="btn-danger text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
