"use client";

import { format } from "date-fns";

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

interface MediaGridProps {
  assets: MediaAsset[];
  viewMode: "grid" | "list";
  selectedIds: string[];
  onSelect: (id: string) => void;
  onOpen: (asset: MediaAsset) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith("image/")) {
    return (
      <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
  }
  if (mimeType.startsWith("video/")) {
    return (
      <svg className="w-8 h-8 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    );
  }
  return (
    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  );
}

export default function MediaGrid({
  assets,
  viewMode,
  selectedIds,
  onSelect,
  onOpen,
}: MediaGridProps) {
  if (assets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p className="text-lg font-medium">No media files</p>
        <p className="text-sm mt-1">Upload files to get started</p>
      </div>
    );
  }

  if (viewMode === "list") {
    return (
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10">
                &nbsp;
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                File
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Size
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Uploaded by
              </th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => (
              <tr
                key={asset.id}
                className={`hover:bg-gray-50 cursor-pointer transition-colors ${
                  selectedIds.includes(asset.id)
                    ? "bg-brand-50"
                    : ""
                }`}
                onClick={() => onOpen(asset)}
              >
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(asset.id)}
                    onChange={() => onSelect(asset.id)}
                    className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {asset.mimeType.startsWith("image/") && asset.thumbnailUrl ? (
                      <img
                        src={asset.thumbnailUrl}
                        alt={asset.alt || asset.originalName}
                        className="w-10 h-10 rounded object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center">
                        {getFileIcon(asset.mimeType)}
                      </div>
                    )}
                    <span className="text-sm font-medium text-gray-900 truncate max-w-xs">
                      {asset.originalName}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-500">{asset.mimeType}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-500">
                    {formatFileSize(asset.size)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-500">
                    {format(new Date(asset.createdAt), "MMM d, yyyy")}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-500">
                    {asset.uploadedBy?.name || "Unknown"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Grid view
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {assets.map((asset) => (
        <div
          key={asset.id}
          className={`group relative card overflow-hidden cursor-pointer transition-all hover:shadow-md ${
            selectedIds.includes(asset.id)
              ? "ring-2 ring-brand-500"
              : ""
          }`}
          onClick={() => onOpen(asset)}
        >
          {/* Selection checkbox */}
          <div
            className="absolute top-2 left-2 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(asset.id)}
              onChange={() => onSelect(asset.id)}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 bg-white/80"
            />
          </div>

          {/* Preview */}
          <div className="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden">
            {asset.mimeType.startsWith("image/") ? (
              <img
                src={asset.thumbnailUrl || asset.url}
                alt={asset.alt || asset.originalName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center">
                {getFileIcon(asset.mimeType)}
                <span className="text-xs text-gray-400 mt-1 uppercase">
                  {asset.mimeType.split("/")[1]?.slice(0, 4)}
                </span>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="p-2">
            <p className="text-xs font-medium text-gray-700 truncate">
              {asset.originalName}
            </p>
            <p className="text-xs text-gray-400">
              {formatFileSize(asset.size)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
