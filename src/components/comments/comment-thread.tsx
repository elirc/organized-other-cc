"use client";

import { useState } from "react";
import { format } from "date-fns";
import CommentForm from "./comment-form";

export interface ThreadedCommentData {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  authorEmail: string;
  authorUrl: string | null;
  content: string;
  status: string;
  createdAt: string;
  children: ThreadedCommentData[];
}

interface CommentThreadProps {
  comments: ThreadedCommentData[];
  postId: string;
  isAdmin?: boolean;
  onReply?: (parentId: string, content: string, authorName: string, authorEmail: string) => Promise<void>;
  onModerate?: (commentId: string, action: string) => Promise<void>;
  maxDepth?: number;
}

function CommentItem({
  comment,
  postId,
  depth,
  isAdmin,
  onReply,
  onModerate,
  maxDepth,
}: {
  comment: ThreadedCommentData;
  postId: string;
  depth: number;
  isAdmin?: boolean;
  onReply?: (parentId: string, content: string, authorName: string, authorEmail: string) => Promise<void>;
  onModerate?: (commentId: string, action: string) => Promise<void>;
  maxDepth: number;
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replying, setReplying] = useState(false);

  const initial = comment.authorName.charAt(0).toUpperCase();
  const formattedDate = format(new Date(comment.createdAt), "MMM d, yyyy 'at' h:mm a");

  const statusBadge: Record<string, { label: string; className: string }> = {
    PENDING: { label: "Pending", className: "bg-yellow-100 text-yellow-800" },
    APPROVED: { label: "Approved", className: "bg-green-100 text-green-800" },
    SPAM: { label: "Spam", className: "bg-red-100 text-red-800" },
    TRASH: { label: "Trash", className: "bg-gray-100 text-gray-800" },
  };

  async function handleReply(data: { content: string; authorName: string; authorEmail: string }) {
    if (!onReply) return;
    setReplying(true);
    try {
      await onReply(comment.id, data.content, data.authorName, data.authorEmail);
      setShowReplyForm(false);
    } finally {
      setReplying(false);
    }
  }

  return (
    <div
      className={depth > 0 ? "ml-6 sm:ml-10 border-l-2 border-gray-100 pl-4" : ""}
    >
      <div className="py-4">
        <div className="flex items-start gap-3">
          {/* Avatar placeholder */}
          <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center">
            <span className="text-sm font-semibold text-gray-600">
              {initial}
            </span>
          </div>

          <div className="flex-1 min-w-0">
            {/* Header: author + date + status */}
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <span className="text-sm font-semibold text-gray-900">
                {comment.authorUrl ? (
                  <a
                    href={comment.authorUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="hover:text-brand-600"
                  >
                    {comment.authorName}
                  </a>
                ) : (
                  comment.authorName
                )}
              </span>
              <span className="text-xs text-gray-500">{formattedDate}</span>

              {isAdmin && statusBadge[comment.status] && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    statusBadge[comment.status].className
                  }`}
                >
                  {statusBadge[comment.status].label}
                </span>
              )}
            </div>

            {/* Content */}
            <div className="text-sm text-gray-700 whitespace-pre-wrap break-words">
              {comment.content}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 mt-2">
              {depth < maxDepth && onReply && (
                <button
                  type="button"
                  onClick={() => setShowReplyForm(!showReplyForm)}
                  className="text-xs font-medium text-gray-500 hover:text-brand-600 transition-colors"
                >
                  {showReplyForm ? "Cancel reply" : "Reply"}
                </button>
              )}

              {isAdmin && onModerate && (
                <>
                  {comment.status !== "APPROVED" && (
                    <button
                      type="button"
                      onClick={() => onModerate(comment.id, "approve")}
                      className="text-xs font-medium text-green-600 hover:text-green-700 transition-colors"
                    >
                      Approve
                    </button>
                  )}
                  {comment.status !== "SPAM" && (
                    <button
                      type="button"
                      onClick={() => onModerate(comment.id, "spam")}
                      className="text-xs font-medium text-orange-600 hover:text-orange-700 transition-colors"
                    >
                      Spam
                    </button>
                  )}
                  {comment.status !== "TRASH" && (
                    <button
                      type="button"
                      onClick={() => onModerate(comment.id, "trash")}
                      className="text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
                    >
                      Trash
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Reply form */}
            {showReplyForm && (
              <div className="mt-3">
                <CommentForm
                  postId={postId}
                  parentId={comment.id}
                  replyToName={comment.authorName}
                  onSubmit={handleReply}
                  onCancel={() => setShowReplyForm(false)}
                  loading={replying}
                  compact
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Children (recursive rendering) */}
      {comment.children.length > 0 && (
        <div>
          {comment.children.map((child) => (
            <CommentItem
              key={child.id}
              comment={child}
              postId={postId}
              depth={depth + 1}
              isAdmin={isAdmin}
              onReply={onReply}
              onModerate={onModerate}
              maxDepth={maxDepth}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CommentThread({
  comments,
  postId,
  isAdmin = false,
  onReply,
  onModerate,
  maxDepth = 4,
}: CommentThreadProps) {
  if (comments.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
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
        <p className="text-sm">No comments yet</p>
        <p className="text-xs text-gray-400 mt-1">
          Be the first to leave a comment.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          postId={postId}
          depth={0}
          isAdmin={isAdmin}
          onReply={onReply}
          onModerate={onModerate}
          maxDepth={maxDepth}
        />
      ))}
    </div>
  );
}
