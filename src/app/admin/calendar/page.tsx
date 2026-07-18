"use client";

import { useState, useEffect, useCallback } from "react";
import CalendarGrid from "@/components/admin/calendar-grid";
import CalendarDayDetail from "@/components/admin/calendar-day-detail";
import {
  generateCalendarDays,
  groupPostsByDate,
  getMonthRange,
  formatMonthYear,
  type CalendarDay,
  type CalendarPost,
} from "@/lib/calendar-utils";
import { getCurrentSiteId } from "@/lib/site-context";
import Link from "next/link";

export default function CalendarPage() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  const days = generateCalendarDays(year, month);
  const postsByDate = groupPostsByDate(posts);

  const fetchPosts = useCallback(async () => {
    setIsLoading(true);
    const siteId = getCurrentSiteId();
    if (!siteId) {
      setIsLoading(false);
      return;
    }

    try {
      const { start, end } = getMonthRange(year, month);
      const params = new URLSearchParams({
        siteId,
        start: start.toISOString(),
        end: end.toISOString(),
      });

      const res = await fetch(`/api/calendar?${params}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setPosts(data.posts || []);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  function goToPreviousMonth() {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  }

  function goToNextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  }

  function goToToday() {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
  }

  function handleDayClick(day: CalendarDay) {
    setSelectedDay(day);
  }

  function handlePostClick(post: CalendarPost) {
    window.location.href = `/admin/posts/${post.id}/edit`;
  }

  async function handleReschedule(postId: string, newDate: string) {
    const siteId = getCurrentSiteId();
    if (!siteId) return;

    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: newDate,
          status: "SCHEDULED",
        }),
      });

      if (!res.ok) throw new Error("Failed to reschedule");
      fetchPosts();
      setSelectedDay(null);
    } catch {
      alert("Failed to reschedule the post.");
    }
  }

  const selectedDayPosts = selectedDay
    ? postsByDate.get(selectedDay.dateKey) || []
    : [];

  // Status legend items
  const statusLegend = [
    { label: "Published", color: "bg-emerald-500" },
    { label: "Scheduled", color: "bg-blue-500" },
    { label: "Draft", color: "bg-gray-400" },
    { label: "In Review", color: "bg-amber-500" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Editorial Calendar
          </h1>
          <p className="text-gray-600 mt-1">
            Plan and schedule your content
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowScheduleModal(true)}
            className="btn-primary"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Schedule Post
          </button>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={goToPreviousMonth}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            title="Previous month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={goToNextMonth}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            title="Next month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <h2 className="text-lg font-semibold text-gray-900 ml-2">
            {formatMonthYear(year, month)}
          </h2>
        </div>

        <div className="flex items-center gap-4">
          {/* Status legend */}
          <div className="hidden md:flex items-center gap-3">
            {statusLegend.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                <span className="text-xs text-gray-500">{item.label}</span>
              </div>
            ))}
          </div>

          <button
            onClick={goToToday}
            className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Today
          </button>
        </div>
      </div>

      {/* Calendar grid */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8">
          <div className="flex items-center justify-center gap-3">
            <svg className="w-5 h-5 animate-spin text-gray-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-gray-500">Loading calendar...</span>
          </div>
        </div>
      ) : (
        <CalendarGrid
          days={days}
          postsByDate={postsByDate}
          onDayClick={handleDayClick}
          onPostClick={handlePostClick}
        />
      )}

      {/* Day detail modal */}
      {selectedDay && (
        <CalendarDayDetail
          date={selectedDay.date}
          posts={selectedDayPosts}
          onClose={() => setSelectedDay(null)}
          onReschedule={handleReschedule}
        />
      )}

      {/* Schedule post modal */}
      {showScheduleModal && (
        <SchedulePostModal
          onClose={() => setShowScheduleModal(false)}
          onScheduled={() => {
            setShowScheduleModal(false);
            fetchPosts();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule Post Modal
// ---------------------------------------------------------------------------

function SchedulePostModal({
  onClose,
  onScheduled,
}: {
  onClose: () => void;
  onScheduled: () => void;
}) {
  const [drafts, setDrafts] = useState<CalendarPost[]>([]);
  const [selectedPostId, setSelectedPostId] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDrafts();
  }, []);

  async function fetchDrafts() {
    const siteId = getCurrentSiteId();
    if (!siteId) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/posts?siteId=${siteId}&status=DRAFT&limit=50`
      );
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setDrafts(data.posts || []);
    } catch {
      // Silently handle
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPostId || !scheduledDate) return;

    setError("");
    setIsSaving(true);

    try {
      const res = await fetch(`/api/posts/${selectedPostId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: new Date(scheduledDate).toISOString(),
          status: "SCHEDULED",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to schedule post");
      }

      onScheduled();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Schedule a Post</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Select a draft post and choose a date and time
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Post
            </label>
            {isLoading ? (
              <div className="text-sm text-gray-500">Loading drafts...</div>
            ) : drafts.length === 0 ? (
              <div className="text-sm text-gray-500">
                No draft posts available.{" "}
                <Link href="/admin/posts/new" className="text-blue-600 hover:underline">
                  Create one first.
                </Link>
              </div>
            ) : (
              <select
                value={selectedPostId}
                onChange={(e) => setSelectedPostId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                required
              >
                <option value="">Choose a draft...</option>
                {drafts.map((post) => (
                  <option key={post.id} value={post.id}>
                    {post.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Schedule Date & Time
            </label>
            <input
              type="datetime-local"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !selectedPostId || !scheduledDate}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? "Scheduling..." : "Schedule Post"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
