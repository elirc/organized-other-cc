"use client";

import { useState, useRef, useCallback } from "react";
import toast from "react-hot-toast";

interface MediaUploadProps {
  siteId: string;
  folderId?: string | null;
  onUploadComplete: (asset: any) => void;
}

interface UploadingFile {
  id: string;
  file: File;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

export default function MediaUpload({
  siteId,
  folderId,
  onUploadComplete,
}: MediaUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      const uploadId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      setUploadingFiles((prev) => [
        ...prev,
        { id: uploadId, file, progress: 0, status: "uploading" },
      ]);

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("siteId", siteId);
        if (folderId) {
          formData.append("folderId", folderId);
        }

        // Simulate progress for UX (XMLHttpRequest not available in this context)
        const progressInterval = setInterval(() => {
          setUploadingFiles((prev) =>
            prev.map((f) =>
              f.id === uploadId && f.progress < 90
                ? { ...f, progress: f.progress + 10 }
                : f
            )
          );
        }, 200);

        const res = await fetch("/api/media", {
          method: "POST",
          body: formData,
        });

        clearInterval(progressInterval);

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.error || "Upload failed");
        }

        const asset = await res.json();

        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId ? { ...f, progress: 100, status: "done" } : f
          )
        );

        // Remove from uploading list after short delay
        setTimeout(() => {
          setUploadingFiles((prev) => prev.filter((f) => f.id !== uploadId));
        }, 1500);

        onUploadComplete(asset);
        toast.success(`${file.name} uploaded successfully`);
      } catch (error) {
        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId
              ? {
                  ...f,
                  status: "error",
                  error: error instanceof Error ? error.message : "Upload failed",
                }
              : f
          )
        );
        toast.error(`Failed to upload ${file.name}`);
      }
    },
    [siteId, folderId, onUploadComplete]
  );

  const handleFiles = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      fileArray.forEach((file) => uploadFile(file));
    },
    [uploadFile]
  );

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  return (
    <div>
      {/* Drop zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
          isDragging
            ? "border-brand-500 bg-brand-50"
            : "border-gray-300 hover:border-brand-400 hover:bg-gray-50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />

        <svg
          className={`mx-auto w-12 h-12 mb-3 ${
            isDragging ? "text-brand-500" : "text-gray-400"
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>

        <p className="text-sm font-medium text-gray-700">
          {isDragging ? "Drop files here" : "Drag and drop files here"}
        </p>
        <p className="text-xs text-gray-400 mt-1">or click to browse</p>
      </div>

      {/* Upload Progress */}
      {uploadingFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          {uploadingFiles.map((uf) => (
            <div
              key={uf.id}
              className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-700 truncate">
                  {uf.file.name}
                </p>
                <div className="mt-1 h-1.5 w-full rounded-full bg-gray-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      uf.status === "error"
                        ? "bg-red-500"
                        : uf.status === "done"
                        ? "bg-green-500"
                        : "bg-brand-500"
                    }`}
                    style={{ width: `${uf.progress}%` }}
                  />
                </div>
              </div>
              <span className="text-xs text-gray-500 flex-shrink-0">
                {uf.status === "error"
                  ? "Failed"
                  : uf.status === "done"
                  ? "Done"
                  : `${uf.progress}%`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
