"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";

interface CommentFormProps {
  postId: string;
  parentId?: string;
  replyToName?: string;
  onSubmit: (data: {
    content: string;
    authorName: string;
    authorEmail: string;
    authorUrl?: string;
  }) => Promise<void>;
  onCancel?: () => void;
  loading?: boolean;
  compact?: boolean;
}

export default function CommentForm({
  postId,
  parentId,
  replyToName,
  onSubmit,
  onCancel,
  loading = false,
  compact = false,
}: CommentFormProps) {
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;

  const [content, setContent] = useState("");
  const [authorName, setAuthorName] = useState(session?.user?.name || "");
  const [authorEmail, setAuthorEmail] = useState(session?.user?.email || "");
  const [authorUrl, setAuthorUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!content.trim()) {
      setError("Please enter a comment.");
      return;
    }

    if (!isLoggedIn && (!authorName.trim() || !authorEmail.trim())) {
      setError("Name and email are required.");
      return;
    }

    try {
      await onSubmit({
        content: content.trim(),
        authorName: authorName.trim() || session?.user?.name || "",
        authorEmail: authorEmail.trim() || session?.user?.email || "",
        authorUrl: authorUrl.trim() || undefined,
      });
      setContent("");
      if (!isLoggedIn) {
        setAuthorUrl("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit comment.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Reply-to indicator */}
      {replyToName && (
        <div className="flex items-center gap-2 text-sm text-gray-500">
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
              d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
            />
          </svg>
          <span>
            Replying to <strong>{replyToName}</strong>
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-gray-400 hover:text-gray-600 ml-1"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {/* Author fields (only shown for anonymous users) */}
      {!isLoggedIn && (
        <div className={compact ? "space-y-2" : "grid grid-cols-1 sm:grid-cols-3 gap-3"}>
          <div>
            <label
              htmlFor={`comment-name-${parentId || "root"}`}
              className="block text-xs font-medium text-gray-700 mb-1"
            >
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id={`comment-name-${parentId || "root"}`}
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
          <div>
            <label
              htmlFor={`comment-email-${parentId || "root"}`}
              className="block text-xs font-medium text-gray-700 mb-1"
            >
              Email <span className="text-red-500">*</span>
            </label>
            <input
              id={`comment-email-${parentId || "root"}`}
              type="email"
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
              placeholder="your@email.com"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
          <div>
            <label
              htmlFor={`comment-url-${parentId || "root"}`}
              className="block text-xs font-medium text-gray-700 mb-1"
            >
              Website
            </label>
            <input
              id={`comment-url-${parentId || "root"}`}
              type="url"
              value={authorUrl}
              onChange={(e) => setAuthorUrl(e.target.value)}
              placeholder="https://your-site.com"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
        </div>
      )}

      {/* Comment textarea */}
      <div>
        <label
          htmlFor={`comment-content-${parentId || "root"}`}
          className={compact ? "sr-only" : "block text-xs font-medium text-gray-700 mb-1"}
        >
          Comment
        </label>
        <textarea
          id={`comment-content-${parentId || "root"}`}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            replyToName
              ? `Reply to ${replyToName}...`
              : "Write a comment..."
          }
          rows={compact ? 3 : 4}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 resize-none"
        />
      </div>

      {/* Error message */}
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      {/* Submit button */}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={loading || !content.trim()}
          className="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading
            ? "Posting..."
            : replyToName
            ? "Post Reply"
            : "Post Comment"}
        </button>
        {onCancel && !replyToName && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Privacy notice */}
      {!compact && (
        <p className="text-xs text-gray-400">
          Your email address will not be published publicly. Comments are
          moderated before appearing.
        </p>
      )}
    </form>
  );
}
