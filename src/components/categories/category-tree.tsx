"use client";

import { useState } from "react";

export interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  postCount: number;
  children: CategoryTreeNode[];
}

interface CategoryTreeProps {
  categories: CategoryTreeNode[];
  onSelect?: (categoryId: string) => void;
  onEdit?: (category: CategoryTreeNode) => void;
  onDelete?: (category: CategoryTreeNode) => void;
  onMove?: (categoryId: string, direction: "up" | "down") => void;
  selectedId?: string | null;
  level?: number;
}

function CategoryTreeItem({
  category,
  onSelect,
  onEdit,
  onDelete,
  onMove,
  selectedId,
  level = 0,
}: {
  category: CategoryTreeNode;
  onSelect?: (categoryId: string) => void;
  onEdit?: (category: CategoryTreeNode) => void;
  onDelete?: (category: CategoryTreeNode) => void;
  onMove?: (categoryId: string, direction: "up" | "down") => void;
  selectedId?: string | null;
  level: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = category.children.length > 0;
  const isSelected = selectedId === category.id;

  return (
    <div>
      <div
        className={`group flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-colors ${
          isSelected
            ? "bg-brand-50 border border-brand-200"
            : "hover:bg-gray-50 border border-transparent"
        }`}
        style={{ paddingLeft: `${level * 24 + 12}px` }}
        onClick={() => onSelect?.(category.id)}
      >
        {/* Expand/collapse toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 transition-colors ${
            !hasChildren ? "invisible" : ""
          }`}
        >
          <svg
            className={`w-4 h-4 transition-transform ${
              expanded ? "rotate-90" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>

        {/* Category icon */}
        <svg
          className="w-4 h-4 text-gray-400 flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
          />
        </svg>

        {/* Name */}
        <span className="flex-1 text-sm font-medium text-gray-900 truncate">
          {category.name}
        </span>

        {/* Post count badge */}
        <span className="flex-shrink-0 text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
          {category.postCount} {category.postCount === 1 ? "post" : "posts"}
        </span>

        {/* Actions - visible on hover */}
        <div className="flex-shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onMove && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(category.id, "up");
                }}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
                title="Move up"
              >
                <svg
                  className="w-3.5 h-3.5"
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
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(category.id, "down");
                }}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
                title="Move down"
              >
                <svg
                  className="w-3.5 h-3.5"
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
              </button>
            </>
          )}
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(category);
              }}
              className="p-1 text-gray-400 hover:text-brand-600 rounded"
              title="Edit category"
            >
              <svg
                className="w-3.5 h-3.5"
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
          )}
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(category);
              }}
              className="p-1 text-gray-400 hover:text-red-600 rounded"
              title="Delete category"
            >
              <svg
                className="w-3.5 h-3.5"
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
          )}
        </div>
      </div>

      {/* Children (recursive rendering) */}
      {hasChildren && expanded && (
        <div>
          {category.children.map((child) => (
            <CategoryTreeItem
              key={child.id}
              category={child}
              onSelect={onSelect}
              onEdit={onEdit}
              onDelete={onDelete}
              onMove={onMove}
              selectedId={selectedId}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CategoryTree({
  categories,
  onSelect,
  onEdit,
  onDelete,
  onMove,
  selectedId,
  level = 0,
}: CategoryTreeProps) {
  if (categories.length === 0) {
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
            d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
          />
        </svg>
        <p className="text-sm">No categories yet</p>
        <p className="text-xs text-gray-400 mt-1">
          Create your first category to organize your posts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {categories.map((category) => (
        <CategoryTreeItem
          key={category.id}
          category={category}
          onSelect={onSelect}
          onEdit={onEdit}
          onDelete={onDelete}
          onMove={onMove}
          selectedId={selectedId}
          level={level}
        />
      ))}
    </div>
  );
}
