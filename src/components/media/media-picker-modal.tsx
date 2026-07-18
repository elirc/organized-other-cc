"use client";

import { useState, useEffect, useCallback } from "react";
import MediaGrid from "./media-grid";
import MediaUpload from "./media-upload";

interface MediaAsset {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl: string | null;
  alt: string | null;
  createdAt: string;
  uploadedBy?: { id: string; name: string };
}

interface MediaPickerModalProps {
  isOpen: boolean;
  siteId: string;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  accept?: string; // e.g., "image/*"
}

export default function MediaPickerModal({
  isOpen,
  siteId,
  onClose,
  onSelect,
  accept,
}: MediaPickerModalProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"library" | "upload">("library");

  const fetchAssets = useCallback(async () => {
    if (!siteId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ siteId, limit: "50" });
      if (search) params.set("search", search);
      if (accept === "image/*") params.set("mimeType", "image");

      const res = await fetch(`/api/media?${params}`);
      if (res.ok) {
        const data = await res.json();
        setAssets(data.assets || []);
      }
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, [siteId, search, accept]);

  useEffect(() => {
    if (isOpen) {
      fetchAssets();
      setSelectedId(null);
    }
  }, [isOpen, fetchAssets]);

  const handleUploadComplete = useCallback(
    (asset: MediaAsset) => {
      setAssets((prev) => [asset, ...prev]);
      setActiveTab("library");
    },
    []
  );

  const handleConfirm = useCallback(() => {
    const selected = assets.find((a) => a.id === selectedId);
    if (selected) {
      onSelect(selected);
      onClose();
    }
  }, [assets, selectedId, onSelect, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[80vh] flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Media Library
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-gray-100 transition-colors"
          >
            <svg
              className="w-5 h-5 text-gray-400"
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

        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-6">
          <button
            onClick={() => setActiveTab("library")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === "library"
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Media Library
          </button>
          <button
            onClick={() => setActiveTab("upload")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === "upload"
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Upload New
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "upload" ? (
            <MediaUpload
              siteId={siteId}
              onUploadComplete={handleUploadComplete}
            />
          ) : (
            <>
              {/* Search */}
              <div className="mb-4">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search media..."
                  className="input"
                />
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <MediaGrid
                  assets={assets}
                  viewMode="grid"
                  selectedIds={selectedId ? [selectedId] : []}
                  onSelect={(id) =>
                    setSelectedId(id === selectedId ? null : id)
                  }
                  onOpen={(asset) => setSelectedId(asset.id)}
                />
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200">
          <button onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedId}
            className="btn-primary"
          >
            Select
          </button>
        </div>
      </div>
    </div>
  );
}
