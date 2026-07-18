"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import NewsletterPreview from "@/components/newsletters/newsletter-preview";

interface Newsletter {
  id: string;
  subject: string;
  status: string;
  htmlContent: string;
  textContent: string | null;
  postId: string | null;
  sentAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  post: { id: string; title: string; slug: string } | null;
  sendCount: number;
  stats: {
    sent: number;
    opened: number;
    clicked: number;
    failed: number;
    bounced: number;
  };
}

interface Subscriber {
  id: string;
  email: string;
  name: string | null;
  status: string;
  subscribedAt: string;
  unsubscribedAt: string | null;
}

interface PostOption {
  id: string;
  title: string;
  slug: string;
  status: string;
}

const SITE_ID = "default";

export default function NewslettersPage() {
  const [activeTab, setActiveTab] = useState<"newsletters" | "subscribers">("newsletters");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Newsletters</h1>
          <p className="text-gray-600 mt-1">
            Manage email newsletters and subscribers
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          <button
            onClick={() => setActiveTab("newsletters")}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "newsletters"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Newsletters
          </button>
          <button
            onClick={() => setActiveTab("subscribers")}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "subscribers"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Subscribers
          </button>
        </nav>
      </div>

      {activeTab === "newsletters" ? <NewslettersTab /> : <SubscribersTab />}
    </div>
  );
}

function NewslettersTab() {
  const [newsletters, setNewsletters] = useState<Newsletter[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);
  const [showPreview, setShowPreview] = useState<Newsletter | null>(null);
  const [posts, setPosts] = useState<PostOption[]>([]);

  // Compose form state
  const [composeMode, setComposeMode] = useState<"post" | "custom">("post");
  const [selectedPostId, setSelectedPostId] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [customHtml, setCustomHtml] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchNewsletters = useCallback(async () => {
    try {
      const res = await fetch(`/api/newsletters?siteId=${SITE_ID}`);
      if (res.ok) {
        const data = await res.json();
        setNewsletters(data);
      }
    } catch {
      toast.error("Failed to load newsletters");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPosts = useCallback(async () => {
    try {
      const res = await fetch(`/api/posts?siteId=${SITE_ID}&status=PUBLISHED&limit=50`);
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    fetchNewsletters();
    fetchPosts();
  }, [fetchNewsletters, fetchPosts]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const body: Record<string, string> = { siteId: SITE_ID };

      if (composeMode === "post") {
        if (!selectedPostId) {
          toast.error("Please select a post");
          setCreating(false);
          return;
        }
        body.postId = selectedPostId;
      } else {
        if (!customSubject || !customHtml) {
          toast.error("Subject and content are required");
          setCreating(false);
          return;
        }
        body.subject = customSubject;
        body.htmlContent = customHtml;
      }

      const res = await fetch("/api/newsletters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create newsletter");
      }

      toast.success("Newsletter created");
      setShowCompose(false);
      setSelectedPostId("");
      setCustomSubject("");
      setCustomHtml("");
      fetchNewsletters();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create newsletter");
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async (id: string) => {
    if (!confirm("Are you sure you want to send this newsletter to all active subscribers?")) {
      return;
    }

    try {
      const res = await fetch(`/api/newsletters/${id}/send`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send");
      }

      const result = await res.json();
      toast.success(`Newsletter sent to ${result.sent} subscribers`);
      fetchNewsletters();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send newsletter");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this newsletter?")) return;

    try {
      const res = await fetch(`/api/newsletters/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete");
      }
      toast.success("Newsletter deleted");
      fetchNewsletters();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete newsletter");
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      DRAFT: "bg-gray-100 text-gray-700",
      SCHEDULED: "bg-blue-100 text-blue-700",
      SENDING: "bg-yellow-100 text-yellow-700",
      SENT: "bg-green-100 text-green-700",
    };
    return (
      <span className={`badge ${styles[status] || "bg-gray-100 text-gray-700"}`}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="card p-12 text-center">
        <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-400">Loading newsletters...</p>
      </div>
    );
  }

  // Preview mode
  if (showPreview) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setShowPreview(null)}
          className="btn-secondary"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Newsletters
        </button>
        <NewsletterPreview
          subject={showPreview.subject}
          htmlContent={showPreview.htmlContent}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowCompose(!showCompose)}
          className="btn-primary"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Newsletter
        </button>
      </div>

      {/* Compose form */}
      {showCompose && (
        <div className="card p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-900">
            Create Newsletter
          </h3>

          {/* Mode selection */}
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="composeMode"
                checked={composeMode === "post"}
                onChange={() => setComposeMode("post")}
                className="text-brand-600"
              />
              <span className="text-sm text-gray-700">From Post</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="composeMode"
                checked={composeMode === "custom"}
                onChange={() => setComposeMode("custom")}
                className="text-brand-600"
              />
              <span className="text-sm text-gray-700">Custom</span>
            </label>
          </div>

          {composeMode === "post" ? (
            <div>
              <label className="label">Select Post</label>
              <select
                className="input"
                value={selectedPostId}
                onChange={(e) => setSelectedPostId(e.target.value)}
              >
                <option value="">Choose a post...</option>
                {posts.map((post) => (
                  <option key={post.id} value={post.id}>
                    {post.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="label">Subject</label>
                <input
                  type="text"
                  className="input"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="Newsletter subject line"
                />
              </div>
              <div>
                <label className="label">HTML Content</label>
                <textarea
                  className="input font-mono text-sm resize-none"
                  rows={8}
                  value={customHtml}
                  onChange={(e) => setCustomHtml(e.target.value)}
                  placeholder="<h1>Hello!</h1><p>Newsletter content here...</p>"
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={handleCreate}
              disabled={creating}
              className="btn-primary"
            >
              {creating ? "Creating..." : "Create Newsletter"}
            </button>
            <button
              onClick={() => setShowCompose(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Newsletters list */}
      <div className="card overflow-hidden">
        {newsletters.length === 0 ? (
          <div className="p-12 text-center">
            <svg className="w-10 h-10 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <p className="text-sm text-gray-500">No newsletters created yet</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Subject
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Status
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Sent Date
                </th>
                <th className="text-center text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Sent
                </th>
                <th className="text-center text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Opened
                </th>
                <th className="text-center text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Clicked
                </th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {newsletters.map((nl) => (
                <tr key={nl.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <div className="text-sm font-medium text-gray-900 max-w-xs truncate">
                      {nl.subject}
                    </div>
                    {nl.post && (
                      <div className="text-xs text-gray-400 mt-0.5">
                        From post: {nl.post.title}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3">{getStatusBadge(nl.status)}</td>
                  <td className="px-5 py-3 text-sm text-gray-600">
                    {nl.sentAt
                      ? format(new Date(nl.sentAt), "MMM d, yyyy HH:mm")
                      : nl.scheduledAt
                        ? `Scheduled: ${format(new Date(nl.scheduledAt), "MMM d, yyyy HH:mm")}`
                        : "--"}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-700 text-center tabular-nums">
                    {nl.stats.sent}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-700 text-center tabular-nums">
                    {nl.stats.opened}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-700 text-center tabular-nums">
                    {nl.stats.clicked}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setShowPreview(nl)}
                        className="text-brand-600 hover:text-brand-800 text-sm font-medium"
                      >
                        Preview
                      </button>
                      {(nl.status === "DRAFT" || nl.status === "SCHEDULED") && (
                        <>
                          <button
                            onClick={() => handleSend(nl.id)}
                            className="text-green-600 hover:text-green-800 text-sm font-medium"
                          >
                            Send
                          </button>
                          <button
                            onClick={() => handleDelete(nl.id)}
                            className="text-red-600 hover:text-red-800 text-sm font-medium"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function SubscribersTab() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        siteId: SITE_ID,
        page: String(page),
        limit: "20",
      });
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/subscribers?${params}`);
      if (res.ok) {
        const data = await res.json();
        setSubscribers(data.subscribers);
        setTotalPages(data.pagination.totalPages);
        setTotal(data.pagination.total);
      }
    } catch {
      toast.error("Failed to load subscribers");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchSubscribers();
  }, [fetchSubscribers]);

  const handleUnsubscribe = async (email: string) => {
    if (!confirm(`Unsubscribe ${email}?`)) return;

    try {
      const res = await fetch("/api/subscribers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: SITE_ID, email }),
      });

      if (!res.ok) throw new Error("Failed");

      toast.success("Subscriber unsubscribed");
      fetchSubscribers();
    } catch {
      toast.error("Failed to unsubscribe");
    }
  };

  const handleExport = () => {
    const csv = [
      ["Email", "Name", "Status", "Subscribed At"].join(","),
      ...subscribers.map((s) =>
        [
          s.email,
          s.name || "",
          s.status,
          s.subscribedAt,
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      ACTIVE: "bg-green-100 text-green-700",
      UNSUBSCRIBED: "bg-gray-100 text-gray-700",
      BOUNCED: "bg-red-100 text-red-700",
    };
    return (
      <span className={`badge ${styles[status] || "bg-gray-100 text-gray-700"}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            type="text"
            className="input"
            placeholder="Search subscribers..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="input w-auto"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="UNSUBSCRIBED">Unsubscribed</option>
          <option value="BOUNCED">Bounced</option>
        </select>
        <button onClick={handleExport} className="btn-secondary whitespace-nowrap">
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Export CSV
        </button>
      </div>

      {/* Total count */}
      <p className="text-sm text-gray-500">{total} subscriber{total !== 1 ? "s" : ""}</p>

      {/* Subscribers table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-400">Loading subscribers...</p>
          </div>
        ) : subscribers.length === 0 ? (
          <div className="p-12 text-center">
            <svg className="w-10 h-10 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <p className="text-sm text-gray-500">No subscribers found</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Email
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Name
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Status
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Subscribed
                </th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {subscribers.map((sub) => (
                <tr key={sub.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 text-sm text-gray-900 font-medium">
                    {sub.email}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-600">
                    {sub.name || "--"}
                  </td>
                  <td className="px-5 py-3">{getStatusBadge(sub.status)}</td>
                  <td className="px-5 py-3 text-sm text-gray-600">
                    {format(new Date(sub.subscribedAt), "MMM d, yyyy")}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {sub.status === "ACTIVE" && (
                      <button
                        onClick={() => handleUnsubscribe(sub.email)}
                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                      >
                        Unsubscribe
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn-secondary"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn-secondary"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
