import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isToday,
} from "date-fns";

// ============================================================================
// Calendar Utility Functions
// ============================================================================

export interface CalendarDay {
  date: Date;
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface CalendarPost {
  id: string;
  title: string;
  slug: string;
  status: string;
  publishedAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  author: { id: string; name: string } | null;
}

/**
 * Generate an array of CalendarDay objects for a month view.
 * Includes padding days from previous and next months so the
 * grid always starts on Sunday and ends on Saturday.
 */
export function generateCalendarDays(year: number, month: number): CalendarDay[] {
  const monthDate = new Date(year, month, 1);
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);

  // Start from Sunday of the week containing the 1st
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  // End on Saturday of the week containing the last day
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  return days.map((date) => ({
    date,
    dateKey: format(date, "yyyy-MM-dd"),
    dayNumber: date.getDate(),
    isCurrentMonth: isSameMonth(date, monthDate),
    isToday: isToday(date),
  }));
}

/**
 * Group posts into a map keyed by YYYY-MM-DD date string.
 * Uses the most relevant date for each post: publishedAt for published,
 * scheduledAt for scheduled, or createdAt as fallback.
 */
export function groupPostsByDate(
  posts: CalendarPost[]
): Map<string, CalendarPost[]> {
  return posts.reduce((map, post) => {
    const dateStr = getPostDateKey(post);
    const existing = map.get(dateStr) || [];
    existing.push(post);
    map.set(dateStr, existing);
    return map;
  }, new Map<string, CalendarPost[]>());
}

/**
 * Get the date key (YYYY-MM-DD) for a post based on its status.
 */
function getPostDateKey(post: CalendarPost): string {
  if (post.status === "PUBLISHED" && post.publishedAt) {
    return post.publishedAt.slice(0, 10);
  }
  if (post.status === "SCHEDULED" && post.scheduledAt) {
    return post.scheduledAt.slice(0, 10);
  }
  return post.createdAt.slice(0, 10);
}

/**
 * Get the first and last moment of a month for database queries.
 */
export function getMonthRange(
  year: number,
  month: number
): { start: Date; end: Date } {
  const monthDate = new Date(year, month, 1);
  const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 0 });
  // Set end to end of day
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Format a date for locale-aware display using Intl.DateTimeFormat.
 */
export function formatCalendarDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

/**
 * Format month and year for the calendar header.
 */
export function formatMonthYear(year: number, month: number): string {
  const date = new Date(year, month, 1);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

/**
 * Get the status color class for a post pill.
 */
export function getStatusColor(status: string): {
  bg: string;
  text: string;
  dot: string;
} {
  switch (status) {
    case "PUBLISHED":
      return { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" };
    case "SCHEDULED":
      return { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-500" };
    case "DRAFT":
      return { bg: "bg-gray-50", text: "text-gray-600", dot: "bg-gray-400" };
    case "IN_REVIEW":
      return { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" };
    case "ARCHIVED":
      return { bg: "bg-slate-50", text: "text-slate-600", dot: "bg-slate-400" };
    default:
      return { bg: "bg-gray-50", text: "text-gray-600", dot: "bg-gray-400" };
  }
}
