"use client";

import { type CalendarPost, getStatusColor, formatCalendarDate } from "@/lib/calendar-utils";
import Link from "next/link";

interface CalendarDayDetailProps {
  date: Date;
  posts: CalendarPost[];
  onClose: () => void;
  onReschedule: (postId: string, newDate: string) => void;
}

export default function CalendarDayDetail({
  date,
  posts,
  onClose,
  onReschedule,
}: CalendarDayDetailProps) {
  const formattedDate = formatCalendarDate(date);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {formattedDate}
            </h2>
            <p className="text-sm text-gray-500">
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Posts list */}
        <div className="flex-1 overflow-y-auto">
          {posts.length === 0 ? (
            <div className="p-8 text-center">
              <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500 text-sm">
                No posts on this day.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {posts.map((post) => {
                const colors = getStatusColor(post.status);
                return (
                  <div
                    key={post.id}
                    className="px-6 py-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/admin/posts/${post.id}/edit`}
                          className="text-sm font-medium text-gray-900 hover:text-blue-600 transition-colors"
                        >
                          {post.title}
                        </Link>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${colors.bg} ${colors.text}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                            {post.status.replace("_", " ")}
                          </span>
                          {post.author && (
                            <span className="text-xs text-gray-500">
                              by {post.author.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Link
                          href={`/admin/posts/${post.id}/edit`}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          title="Edit post"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </Link>
                        <RescheduleButton
                          postId={post.id}
                          onReschedule={onReschedule}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RescheduleButton({
  postId,
  onReschedule,
}: {
  postId: string;
  onReschedule: (postId: string, newDate: string) => void;
}) {
  function handleClick() {
    const input = document.createElement("input");
    input.type = "datetime-local";
    input.style.position = "fixed";
    input.style.top = "-9999px";
    document.body.appendChild(input);
    input.addEventListener("change", () => {
      if (input.value) {
        onReschedule(postId, new Date(input.value).toISOString());
      }
      document.body.removeChild(input);
    });
    input.addEventListener("blur", () => {
      setTimeout(() => {
        if (document.body.contains(input)) {
          document.body.removeChild(input);
        }
      }, 200);
    });
    input.showPicker?.();
    input.click();
  }

  return (
    <button
      onClick={handleClick}
      className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
      title="Reschedule"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    </button>
  );
}
