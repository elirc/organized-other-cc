"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import ModerationActions from "@/components/comments/moderation-actions";

interface CommentData {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  authorEmail: string;
  authorUrl: string | null;
  content: string;
  status: string;
  ipAddress: string | null;
  createdAt: string;
  updatedAt: string;
  post: {
    id: string;
    title: string;
    slug: string;
    siteId: string;
  };
  author: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  } | null;
  replyCount: number;
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "SPAM" | "TRASH";

export default function CommentsPage() {
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [stats, setStats] = useState<Record<string, number>>({
    total: 0,
    PENDING: 0,
    APPROVED: 0,
    SPAM: 0,
    TRASH: 0,
  });

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Inline reply
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const siteId = "default";

  const fetchComments = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        siteId,
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery) params.set("search", searchQuery);

      const res = await fetch(`/api/comments?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch comments");

      const data = await res.json();
      setComments(data.comments);
      setPagination(data.pagination);
      setStats(data.stats);
    } catch {
      toast.error("Failed to load comments");
    } finally {
      setLoading(false);
    }
  }, [siteId, statusFilter, searchQuery, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // Reset page when filter changes
  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [statusFilter, searchQuery]);

  async function handleModerate(
    commentId: string,
    action: string,
    reason?: string
  ) {
    try {
      const res = await fetch(`/api/comments/${commentId}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to moderate comment");
      }

      toast.success(
        `Comment ${action === "approve" ? "approved" : action === "spam" ? "marked as spam" : "trashed"}`
      );
      await fetchComments();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to moderate comment"
      );
    }
  }

  async function handleDelete(commentId: string) {
    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete comment");
      }

      toast.success("Comment deleted permanently");
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
      await fetchComments();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete comment"
      );
    }
  }

  async function handleBulkModerate(action: string) {
    if (selectedIds.size === 0) return;

    setBulkProcessing(true);
    try {
      const promises = Array.from(selectedIds).map((id) =>
        fetch(`/api/comments/${id}/moderate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        })
      );

      await Promise.all(promises);
      toast.success(
        `${selectedIds.size} comments ${action === "approve" ? "approved" : action === "spam" ? "marked as spam" : "trashed"}`
      );
      setSelectedIds(new Set());
      await fetchComments();
    } catch {
      toast.error("Failed to moderate some comments");
    } finally {
      setBulkProcessing(false);
    }
  }

  async function handleReply(commentId: string) {
    if (!replyContent.trim()) return;

    setReplySubmitting(true);
    try {
      const comment = comments.find((c) => c.id === commentId);
      if (!comment) return;

      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: comment.postId,
          parentId: commentId,
          content: replyContent.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to post reply");
      }

      toast.success("Reply posted");
      setReplyingTo(null);
      setReplyContent("");
      await fetchComments();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post reply"
      );
    } finally {
      setReplySubmitting(false);
    }
  }

  function toggleSelect(commentId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === comments.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(comments.map((c) => c.id)));
    }
  }

  const statusTabs: { key: StatusFilter; label: string; countKey: string }[] =
    [
      { key: "ALL", label: "All", countKey: "total" },
      { key: "PENDING", label: "Pending", countKey: "PENDING" },
      { key: "APPROVED", label: "Approved", countKey: "APPROVED" },
      { key: "SPAM", label: "Spam", countKey: "SPAM" },
      { key: "TRASH", label: "Trash", countKey: "TRASH" },
    ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Comments</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review and moderate user comments
          </p>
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
            Loading comments...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Comments</h1>
        <p className="text-sm text-gray-500 mt-1">
          Review and moderate user comments
        </p>
      </div>

      {/* Status tabs */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="border-b border-gray-200 px-4">
          <nav className="flex gap-0 -mb-px overflow-x-auto">
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  statusFilter === tab.key
                    ? "border-brand-600 text-brand-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {tab.label}
                {stats[tab.countKey] > 0 && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 text-xs font-medium rounded-full ${
                      statusFilter === tab.key
                        ? "bg-brand-100 text-brand-700"
                        : tab.key === "PENDING"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {stats[tab.countKey]}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Search bar and bulk actions */}
        <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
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
              placeholder="Search comments, authors..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">
                {selectedIds.size} selected
              </span>
              <button
                onClick={() => handleBulkModerate("approve")}
                disabled={bulkProcessing}
                className="px-3 py-1.5 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 disabled:opacity-50 transition-colors"
              >
                Approve
              </button>
              <button
                onClick={() => handleBulkModerate("spam")}
                disabled={bulkProcessing}
                className="px-3 py-1.5 text-xs font-medium text-orange-700 bg-orange-50 border border-orange-200 rounded-lg hover:bg-orange-100 disabled:opacity-50 transition-colors"
              >
                Spam
              </button>
              <button
                onClick={() => handleBulkModerate("trash")}
                disabled={bulkProcessing}
                className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
              >
                Trash
              </button>
            </div>
          )}
        </div>

        {/* Comments list */}
        {comments.length === 0 ? (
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
                d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
              />
            </svg>
            <p className="text-sm">
              {searchQuery
                ? "No comments match your search."
                : statusFilter !== "ALL"
                ? `No ${statusFilter.toLowerCase()} comments.`
                : "No comments yet."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {/* Select all header */}
            <div className="px-4 py-2 bg-gray-50 flex items-center gap-3">
              <input
                type="checkbox"
                checked={
                  selectedIds.size === comments.length && comments.length > 0
                }
                onChange={toggleSelectAll}
                className="w-4 h-4 text-brand-600 border-gray-300 rounded focus:ring-brand-500"
              />
              <span className="text-xs text-gray-500">Select all</span>
            </div>

            {comments.map((comment) => {
              const initial = comment.authorName.charAt(0).toUpperCase();
              const statusColors: Record<string, string> = {
                PENDING: "bg-yellow-100 text-yellow-800",
                APPROVED: "bg-green-100 text-green-800",
                SPAM: "bg-red-100 text-red-800",
                TRASH: "bg-gray-100 text-gray-800",
              };

              return (
                <div
                  key={comment.id}
                  className={`px-4 py-4 ${
                    selectedIds.has(comment.id) ? "bg-brand-50/50" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Checkbox */}
                    <input
                      type="checkbox"
                      checked={selectedIds.has(comment.id)}
                      onChange={() => toggleSelect(comment.id)}
                      className="mt-1 w-4 h-4 text-brand-600 border-gray-300 rounded focus:ring-brand-500"
                    />

                    {/* Avatar */}
                    <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center">
                      <span className="text-sm font-semibold text-gray-600">
                        {initial}
                      </span>
                    </div>

                    {/* Comment content */}
                    <div className="flex-1 min-w-0">
                      {/* Header */}
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <span className="text-sm font-semibold text-gray-900">
                          {comment.authorName}
                        </span>
                        <span className="text-xs text-gray-400">
                          {comment.authorEmail}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            statusColors[comment.status] || ""
                          }`}
                        >
                          {comment.status}
                        </span>
                        {comment.replyCount > 0 && (
                          <span className="text-xs text-gray-400">
                            {comment.replyCount}{" "}
                            {comment.replyCount === 1 ? "reply" : "replies"}
                          </span>
                        )}
                      </div>

                      {/* Post link */}
                      <div className="text-xs text-gray-500 mb-2">
                        on{" "}
                        <span className="font-medium text-gray-700">
                          {comment.post.title}
                        </span>
                        {" -- "}
                        {format(
                          new Date(comment.createdAt),
                          "MMM d, yyyy 'at' h:mm a"
                        )}
                      </div>

                      {/* Content preview */}
                      <p className="text-sm text-gray-700 whitespace-pre-wrap break-words mb-3">
                        {comment.content.length > 300
                          ? comment.content.slice(0, 300) + "..."
                          : comment.content}
                      </p>

                      {/* Actions row */}
                      <div className="flex items-center gap-3 flex-wrap">
                        <ModerationActions
                          commentId={comment.id}
                          currentStatus={comment.status}
                          onModerate={handleModerate}
                          onDelete={handleDelete}
                          compact
                        />

                        <button
                          onClick={() => {
                            setReplyingTo(
                              replyingTo === comment.id ? null : comment.id
                            );
                            setReplyContent("");
                          }}
                          className="text-xs font-medium text-gray-500 hover:text-brand-600 transition-colors"
                        >
                          {replyingTo === comment.id ? "Cancel" : "Reply"}
                        </button>
                      </div>

                      {/* Inline reply form */}
                      {replyingTo === comment.id && (
                        <div className="mt-3 space-y-2">
                          <textarea
                            value={replyContent}
                            onChange={(e) => setReplyContent(e.target.value)}
                            placeholder={`Reply to ${comment.authorName}...`}
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 resize-none"
                            autoFocus
                          />
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleReply(comment.id)}
                              disabled={
                                replySubmitting || !replyContent.trim()
                              }
                              className="px-3 py-1.5 bg-brand-600 text-white text-xs font-medium rounded-lg hover:bg-brand-700 disabled:opacity-50 transition-colors"
                            >
                              {replySubmitting ? "Posting..." : "Post Reply"}
                            </button>
                            <button
                              onClick={() => {
                                setReplyingTo(null);
                                setReplyContent("");
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
              {Math.min(
                pagination.page * pagination.limit,
                pagination.total
              )}{" "}
              of {pagination.total} comments
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setPagination((prev) => ({
                    ...prev,
                    page: prev.page - 1,
                  }))
                }
                disabled={pagination.page <= 1}
                className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <span className="text-sm text-gray-600">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                onClick={() =>
                  setPagination((prev) => ({
                    ...prev,
                    page: prev.page + 1,
                  }))
                }
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
