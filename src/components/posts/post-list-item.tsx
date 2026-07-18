"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { format } from "date-fns";

interface PostListItemProps {
  post: {
    id: string;
    title: string;
    slug: string;
    status: string;
    readingTime: number;
    publishedAt: string | null;
    createdAt: string;
    author: { id: string; name: string; avatarUrl?: string | null };
    categories: { id: string; name: string; slug: string }[];
    tags: { id: string; name: string; slug: string }[];
  };
  selected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
}

const statusBadgeClass: Record<string, string> = {
  DRAFT: "badge-draft",
  IN_REVIEW: "badge-review",
  SCHEDULED: "badge-scheduled",
  PUBLISHED: "badge-published",
  ARCHIVED: "badge-archived",
};

const statusLabel: Record<string, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In Review",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export default function PostListItem({
  post,
  selected,
  onSelect,
  onDelete,
  onDuplicate,
  onStatusChange,
}: PostListItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const displayDate = post.publishedAt
    ? format(new Date(post.publishedAt), "MMM d, yyyy")
    : format(new Date(post.createdAt), "MMM d, yyyy");

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(post.id, e.target.checked)}
          className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
        />
      </td>
      <td className="px-4 py-3">
        <div>
          <Link
            href={`/admin/posts/${post.id}/edit`}
            className="font-medium text-gray-900 hover:text-brand-600 transition-colors"
          >
            {post.title}
          </Link>
          <p className="text-xs text-gray-500 mt-0.5">
            {post.readingTime} min read
          </p>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="text-sm text-gray-600">{post.author.name}</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {post.categories.slice(0, 3).map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
            >
              {cat.name}
            </span>
          ))}
          {post.categories.length > 3 && (
            <span className="text-xs text-gray-400">
              +{post.categories.length - 3}
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <span className={statusBadgeClass[post.status] || "badge-draft"}>
          {statusLabel[post.status] || post.status}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="text-sm text-gray-500">{displayDate}</span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1 rounded-md hover:bg-gray-100 transition-colors"
          >
            <svg
              className="w-5 h-5 text-gray-400"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-10 mt-1 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
              <Link
                href={`/admin/posts/${post.id}/edit`}
                className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                onClick={() => setMenuOpen(false)}
              >
                Edit
              </Link>
              <Link
                href={`/blog/${post.slug}`}
                className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                target="_blank"
                onClick={() => setMenuOpen(false)}
              >
                View
              </Link>
              <button
                onClick={() => {
                  onDuplicate(post.id);
                  setMenuOpen(false);
                }}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Duplicate
              </button>
              <hr className="my-1" />
              {post.status !== "PUBLISHED" && (
                <button
                  onClick={() => {
                    onStatusChange(post.id, "PUBLISHED");
                    setMenuOpen(false);
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                >
                  Publish
                </button>
              )}
              {post.status !== "ARCHIVED" && (
                <button
                  onClick={() => {
                    onStatusChange(post.id, "ARCHIVED");
                    setMenuOpen(false);
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-yellow-700 hover:bg-yellow-50"
                >
                  Archive
                </button>
              )}
              <button
                onClick={() => {
                  onDelete(post.id);
                  setMenuOpen(false);
                }}
                className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}
