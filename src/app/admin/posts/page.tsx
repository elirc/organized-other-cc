"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import PostListItem from "@/components/posts/post-list-item";

interface PostItem {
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
}

interface PostsResponse {
  posts: PostItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "IN_REVIEW", label: "In Review" },
  { key: "SCHEDULED", label: "Scheduled" },
  { key: "PUBLISHED", label: "Published" },
  { key: "ARCHIVED", label: "Archived" },
] as const;

export default function PostsListPage() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [activeStatus, setActiveStatus] = useState<string>(
    searchParams.get("status") || "all"
  );
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [siteId, setSiteId] = useState<string>("");

  // Fetch the user's site
  useEffect(() => {
    async function loadSite() {
      try {
        const res = await fetch("/api/sites");
        if (res.ok) {
          const data = await res.json();
          if (data.sites && data.sites.length > 0) {
            setSiteId(data.sites[0].id);
          }
        }
      } catch {
        // No sites available yet
      }
    }
    loadSite();
  }, []);

  // Fetch posts
  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (siteId) params.set("siteId", siteId);
      if (activeStatus !== "all") params.set("status", activeStatus);
      if (searchQuery) params.set("search", searchQuery);
      params.set("sortBy", sortBy);
      params.set("order", sortOrder);
      params.set("page", page.toString());
      params.set("limit", limit.toString());

      const res = await fetch(`/api/posts?${params}`);
      if (res.ok) {
        const data: PostsResponse = await res.json();
        setPosts(data.posts);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      } else {
        toast.error("Failed to load posts");
      }
    } catch {
      toast.error("Failed to load posts");
    } finally {
      setLoading(false);
    }
  }, [siteId, activeStatus, searchQuery, sortBy, sortOrder, page, limit]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // Fetch status counts
  useEffect(() => {
    async function loadCounts() {
      if (!siteId) return;
      try {
        const statuses = [
          "DRAFT",
          "IN_REVIEW",
          "SCHEDULED",
          "PUBLISHED",
          "ARCHIVED",
        ];
        const counts: Record<string, number> = {};
        let totalCount = 0;

        await Promise.all(
          statuses.map(async (status) => {
            const res = await fetch(
              `/api/posts?siteId=${siteId}&status=${status}&limit=1`
            );
            if (res.ok) {
              const data = await res.json();
              counts[status] = data.pagination.total;
              totalCount += data.pagination.total;
            }
          })
        );
        counts["all"] = totalCount;
        setStatusCounts(counts);
      } catch {
        // Silently handle
      }
    }
    loadCounts();
  }, [siteId]);

  const handleDelete = useCallback(
    async (id: string) => {
      if (!confirm("Are you sure you want to delete this post?")) return;

      try {
        const res = await fetch(`/api/posts/${id}`, { method: "DELETE" });
        if (res.ok) {
          toast.success("Post deleted");
          fetchPosts();
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to delete post");
        }
      } catch {
        toast.error("Failed to delete post");
      }
    },
    [fetchPosts]
  );

  const handleDuplicate = useCallback(
    async (id: string) => {
      try {
        const postRes = await fetch(`/api/posts/${id}`);
        if (!postRes.ok) {
          toast.error("Failed to load post for duplication");
          return;
        }
        const post = await postRes.json();

        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `${post.title} (Copy)`,
            content: post.content,
            excerpt: post.excerpt,
            status: "DRAFT",
            categoryIds: post.categories?.map((c: any) => c.id) || [],
            tagIds: post.tags?.map((t: any) => t.id) || [],
            featuredImageId: post.featuredImageId,
            siteId: post.siteId,
          }),
        });

        if (res.ok) {
          toast.success("Post duplicated");
          fetchPosts();
        } else {
          toast.error("Failed to duplicate post");
        }
      } catch {
        toast.error("Failed to duplicate post");
      }
    },
    [fetchPosts]
  );

  const handleStatusChange = useCallback(
    async (id: string, newStatus: string) => {
      try {
        const res = await fetch(`/api/posts/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });

        if (res.ok) {
          toast.success(`Post status changed to ${newStatus.toLowerCase().replace("_", " ")}`);
          fetchPosts();
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to update status");
        }
      } catch {
        toast.error("Failed to update status");
      }
    },
    [fetchPosts]
  );

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    if (
      !confirm(`Are you sure you want to delete ${selectedIds.length} post(s)?`)
    )
      return;

    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/posts/${id}`, { method: "DELETE" })
        )
      );
      toast.success(`${selectedIds.length} post(s) deleted`);
      setSelectedIds([]);
      fetchPosts();
    } catch {
      toast.error("Failed to delete some posts");
    }
  }, [selectedIds, fetchPosts]);

  const handleBulkStatusChange = useCallback(
    async (newStatus: string) => {
      if (selectedIds.length === 0) return;

      try {
        await Promise.all(
          selectedIds.map((id) =>
            fetch(`/api/posts/${id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: newStatus }),
            })
          )
        );
        toast.success(
          `${selectedIds.length} post(s) updated to ${newStatus.toLowerCase().replace("_", " ")}`
        );
        setSelectedIds([]);
        fetchPosts();
      } catch {
        toast.error("Failed to update some posts");
      }
    },
    [selectedIds, fetchPosts]
  );

  const handleSelectPost = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((pid) => pid !== id)
    );
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? posts.map((p) => p.id) : []);
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  const SortIcon = ({ field }: { field: string }) => (
    <svg
      className={`w-3 h-3 ml-1 inline ${
        sortBy === field ? "text-brand-600" : "text-gray-300"
      }`}
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      {sortBy === field && sortOrder === "asc" ? (
        <path
          fillRule="evenodd"
          d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
          clipRule="evenodd"
        />
      ) : (
        <path
          fillRule="evenodd"
          d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
          clipRule="evenodd"
        />
      )}
    </svg>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Posts</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your blog posts and articles
          </p>
        </div>
        <Link href="/admin/posts/new" className="btn-primary">
          <svg
            className="w-4 h-4 mr-2"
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
          New Post
        </Link>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveStatus(tab.key);
              setPage(1);
            }}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeStatus === tab.key
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.label}
            {statusCounts[tab.key] !== undefined && (
              <span className="ml-1.5 text-xs text-gray-400">
                ({statusCounts[tab.key]})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search & Bulk Actions */}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search posts..."
            className="input max-w-sm"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {selectedIds.length} selected
            </span>
            <select
              onChange={(e) => {
                if (e.target.value) handleBulkStatusChange(e.target.value);
                e.target.value = "";
              }}
              className="input w-auto"
              defaultValue=""
            >
              <option value="" disabled>
                Change status...
              </option>
              <option value="DRAFT">Draft</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <button onClick={handleBulkDelete} className="btn-danger text-xs">
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Posts Table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-4 py-3 text-left w-10">
                <input
                  type="checkbox"
                  checked={
                    posts.length > 0 && selectedIds.length === posts.length
                  }
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort("title")}
                  className="text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Title
                  <SortIcon field="title" />
                </button>
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Author
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Categories
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort("publishedAt")}
                  className="text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Date
                  <SortIcon field="publishedAt" />
                </button>
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center">
                  <div className="flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                    <span className="ml-3 text-sm text-gray-500">
                      Loading posts...
                    </span>
                  </div>
                </td>
              </tr>
            ) : posts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center">
                  <svg
                    className="w-12 h-12 mx-auto text-gray-300 mb-4"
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
                  <p className="text-gray-500">No posts found</p>
                  <Link
                    href="/admin/posts/new"
                    className="text-sm text-brand-600 hover:text-brand-700 mt-2 inline-block"
                  >
                    Create your first post
                  </Link>
                </td>
              </tr>
            ) : (
              posts.map((post) => (
                <PostListItem
                  key={post.id}
                  post={post}
                  selected={selectedIds.includes(post.id)}
                  onSelect={handleSelectPost}
                  onDelete={handleDelete}
                  onDuplicate={handleDuplicate}
                  onStatusChange={handleStatusChange}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Showing {(page - 1) * limit + 1} to{" "}
            {Math.min(page * limit, total)} of {total} posts
          </p>
          <div className="flex gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary text-sm"
            >
              Previous
            </button>
            {Array.from(
              { length: Math.min(5, totalPages) },
              (_, i) => {
                const startPage = Math.max(
                  1,
                  Math.min(page - 2, totalPages - 4)
                );
                const pageNum = startPage + i;
                if (pageNum > totalPages) return null;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                      pageNum === page
                        ? "bg-brand-600 text-white"
                        : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              }
            )}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="btn-secondary text-sm"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
