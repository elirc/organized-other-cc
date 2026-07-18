"use client";

import { useState } from "react";

interface NewsletterPreviewProps {
  subject: string;
  htmlContent: string;
}

export default function NewsletterPreview({ subject, htmlContent }: NewsletterPreviewProps) {
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">Email Preview</h3>
        <div className="flex rounded-lg border border-gray-200 overflow-hidden">
          <button
            onClick={() => setViewMode("desktop")}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "desktop"
                ? "bg-brand-50 text-brand-700"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </button>
          <button
            onClick={() => setViewMode("mobile")}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "mobile"
                ? "bg-brand-50 text-brand-700"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Subject line preview */}
      <div className="rounded-lg border border-gray-200 p-3 bg-gray-50">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium text-gray-700">Subject:</span>
          <span className="text-gray-900">{subject || "No subject"}</span>
        </div>
      </div>

      {/* Email body preview */}
      <div
        className={`rounded-lg border border-gray-200 bg-white overflow-hidden mx-auto transition-all ${
          viewMode === "mobile" ? "max-w-sm" : "w-full"
        }`}
      >
        <div className="bg-gray-100 px-3 py-2 border-b border-gray-200 flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
          </div>
          <span className="text-xs text-gray-500 ml-2">Email Preview</span>
        </div>
        <div className="overflow-auto max-h-[500px]">
          {htmlContent ? (
            <iframe
              srcDoc={htmlContent}
              className={`w-full border-0 ${
                viewMode === "mobile" ? "h-[500px]" : "h-[500px]"
              }`}
              title="Newsletter Preview"
              sandbox="allow-same-origin"
            />
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
              No content to preview
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
