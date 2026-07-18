"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface TagOption {
  id: string;
  name: string;
  slug: string;
  postCount: number;
}

interface TagInputProps {
  selectedTagIds: string[];
  onChange: (tagIds: string[]) => void;
  siteId: string;
}

export default function TagInput({
  selectedTagIds,
  onChange,
  siteId,
}: TagInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<TagOption[]>([]);
  const [selectedTags, setSelectedTags] = useState<TagOption[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch selected tags on mount and when selectedTagIds change
  useEffect(() => {
    async function fetchSelectedTags() {
      if (selectedTagIds.length === 0) {
        setSelectedTags([]);
        return;
      }
      try {
        const res = await fetch(`/api/tags?siteId=${siteId}`);
        if (res.ok) {
          const allTags: TagOption[] = await res.json();
          const selected = allTags.filter((t) =>
            selectedTagIds.includes(t.id)
          );
          setSelectedTags(selected);
        }
      } catch {
        // Silently fail - tags will show as IDs
      }
    }
    fetchSelectedTags();
  }, [selectedTagIds, siteId]);

  // Debounced search for autocomplete
  const searchTags = useCallback(
    async (query: string) => {
      if (query.length === 0) {
        setSuggestions([]);
        setShowDropdown(false);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(
          `/api/tags?siteId=${siteId}&search=${encodeURIComponent(query)}`
        );
        if (res.ok) {
          const results: TagOption[] = await res.json();
          // Filter out already-selected tags
          const filtered = results.filter(
            (tag) => !selectedTagIds.includes(tag.id)
          );
          setSuggestions(filtered);
          setShowDropdown(true);
          setHighlightedIndex(-1);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    },
    [siteId, selectedTagIds]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      searchTags(inputValue);
    }, 200);
    return () => clearTimeout(timer);
  }, [inputValue, searchTags]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Add an existing tag
  function addTag(tag: TagOption) {
    const newIds = [...selectedTagIds, tag.id];
    onChange(newIds);
    setSelectedTags((prev) => [...prev, tag]);
    setInputValue("");
    setSuggestions([]);
    setShowDropdown(false);
    inputRef.current?.focus();
  }

  // Create and add a new tag
  async function createAndAddTag(name: string) {
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, siteId }),
      });

      if (res.ok) {
        const newTag = await res.json();
        if (!selectedTagIds.includes(newTag.id)) {
          const newIds = [...selectedTagIds, newTag.id];
          onChange(newIds);
          setSelectedTags((prev) => [
            ...prev,
            {
              id: newTag.id,
              name: newTag.name,
              slug: newTag.slug,
              postCount: newTag.postCount,
            },
          ]);
        }
      }
    } catch {
      // Failed to create tag
    }

    setInputValue("");
    setSuggestions([]);
    setShowDropdown(false);
    inputRef.current?.focus();
  }

  // Remove a tag
  function removeTag(tagId: string) {
    const newIds = selectedTagIds.filter((id) => id !== tagId);
    onChange(newIds);
    setSelectedTags((prev) => prev.filter((t) => t.id !== tagId));
  }

  // Keyboard navigation
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
        addTag(suggestions[highlightedIndex]);
      } else if (inputValue.trim()) {
        // Check if exact match exists in suggestions
        const exactMatch = suggestions.find(
          (s) => s.name.toLowerCase() === inputValue.trim().toLowerCase()
        );
        if (exactMatch) {
          addTag(exactMatch);
        } else {
          createAndAddTag(inputValue.trim());
        }
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    } else if (
      e.key === "Backspace" &&
      inputValue === "" &&
      selectedTags.length > 0
    ) {
      // Remove last tag when pressing backspace on empty input
      removeTag(selectedTags[selectedTags.length - 1].id);
    }
  }

  return (
    <div className="relative">
      {/* Selected tags as chips + input */}
      <div
        className="flex flex-wrap items-center gap-1.5 p-2 border border-gray-300 rounded-lg bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 min-h-[42px] cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {selectedTags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-brand-50 text-brand-700 text-xs font-medium rounded-full border border-brand-200"
          >
            {tag.name}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeTag(tag.id);
              }}
              className="text-brand-400 hover:text-brand-600 focus:outline-none"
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (inputValue.length > 0) setShowDropdown(true);
          }}
          placeholder={
            selectedTags.length === 0
              ? "Type to search or create tags..."
              : "Add more tags..."
          }
          className="flex-1 min-w-[120px] text-sm bg-transparent border-none outline-none placeholder-gray-400"
        />
      </div>

      {/* Autocomplete dropdown */}
      {showDropdown && (suggestions.length > 0 || inputValue.trim()) && (
        <div
          ref={dropdownRef}
          className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto"
        >
          {suggestions.map((tag, index) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => addTag(tag)}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm text-left transition-colors ${
                index === highlightedIndex
                  ? "bg-brand-50 text-brand-700"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <span>{tag.name}</span>
              <span className="text-xs text-gray-400">
                {tag.postCount} {tag.postCount === 1 ? "post" : "posts"}
              </span>
            </button>
          ))}

          {/* Option to create a new tag if input doesn't match existing */}
          {inputValue.trim() &&
            !suggestions.some(
              (s) =>
                s.name.toLowerCase() === inputValue.trim().toLowerCase()
            ) && (
              <button
                type="button"
                onClick={() => createAndAddTag(inputValue.trim())}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left text-brand-600 hover:bg-brand-50 transition-colors border-t border-gray-100 ${
                  highlightedIndex === suggestions.length
                    ? "bg-brand-50"
                    : ""
                }`}
              >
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
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Create &quot;{inputValue.trim()}&quot;
              </button>
            )}
        </div>
      )}

      {/* Loading indicator */}
      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <svg
            className="animate-spin w-4 h-4 text-gray-400"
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
        </div>
      )}
    </div>
  );
}
