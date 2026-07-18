"use client";

import { type CalendarDay, type CalendarPost, getStatusColor } from "@/lib/calendar-utils";

interface CalendarGridProps {
  days: CalendarDay[];
  postsByDate: Map<string, CalendarPost[]>;
  onDayClick: (day: CalendarDay) => void;
  onPostClick: (post: CalendarPost) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarGrid({
  days,
  postsByDate,
  onDayClick,
  onPostClick,
}: CalendarGridProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-2 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar days grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
        {days.map((day) => {
          const posts = postsByDate.get(day.dateKey) || [];
          return (
            <CalendarCell
              key={day.dateKey}
              day={day}
              posts={posts}
              onDayClick={onDayClick}
              onPostClick={onPostClick}
            />
          );
        })}
      </div>
    </div>
  );
}

interface CalendarCellProps {
  day: CalendarDay;
  posts: CalendarPost[];
  onDayClick: (day: CalendarDay) => void;
  onPostClick: (post: CalendarPost) => void;
}

function CalendarCell({ day, posts, onDayClick, onPostClick }: CalendarCellProps) {
  const maxVisible = 3;
  const visiblePosts = posts.slice(0, maxVisible);
  const remaining = posts.length - maxVisible;

  return (
    <div
      className={`min-h-[120px] p-1.5 cursor-pointer transition-colors group ${
        day.isCurrentMonth
          ? "bg-white hover:bg-gray-50"
          : "bg-gray-50/50 hover:bg-gray-100/50"
      }`}
      onClick={() => onDayClick(day)}
    >
      {/* Day number */}
      <div className="flex items-center justify-between mb-1">
        <span
          className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-medium transition-colors ${
            day.isToday
              ? "bg-blue-600 text-white"
              : day.isCurrentMonth
              ? "text-gray-900 group-hover:bg-gray-200"
              : "text-gray-400"
          }`}
        >
          {day.dayNumber}
        </span>
        {posts.length > 0 && (
          <span className="text-[10px] text-gray-400 font-medium">
            {posts.length}
          </span>
        )}
      </div>

      {/* Post pills */}
      <div className="space-y-0.5">
        {visiblePosts.map((post) => {
          const colors = getStatusColor(post.status);
          return (
            <button
              key={post.id}
              onClick={(e) => {
                e.stopPropagation();
                onPostClick(post);
              }}
              className={`w-full text-left px-1.5 py-0.5 rounded text-[11px] leading-tight truncate flex items-center gap-1 ${colors.bg} ${colors.text} hover:opacity-80 transition-opacity`}
              title={`${post.title} (${post.status})`}
            >
              <span className={`flex-shrink-0 w-1.5 h-1.5 rounded-full ${colors.dot}`} />
              <span className="truncate">{post.title}</span>
            </button>
          );
        })}
        {remaining > 0 && (
          <p className="text-[10px] text-gray-400 px-1.5 font-medium">
            +{remaining} more
          </p>
        )}
      </div>
    </div>
  );
}
