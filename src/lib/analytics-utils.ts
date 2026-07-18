import { format, startOfDay, startOfWeek, startOfMonth, getHours } from "date-fns";

interface PageViewRecord {
  id: string;
  postId: string | null;
  path: string;
  referrer: string | null;
  userAgent: string | null;
  ipHash: string;
  sessionId: string;
  duration: number | null;
  scrollDepth: number | null;
  createdAt: Date;
}

interface PostInfo {
  id: string;
  title: string;
}

/**
 * Group page views using .reduce() with date-fns formatting.
 */
export function aggregateViewsByPeriod(
  views: PageViewRecord[],
  period: "day" | "week" | "month"
): { date: string; count: number }[] {
  const formatMap = {
    day: (d: Date) => format(startOfDay(d), "yyyy-MM-dd"),
    week: (d: Date) => format(startOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd"),
    month: (d: Date) => format(startOfMonth(d), "yyyy-MM"),
  };

  const formatter = formatMap[period];

  const grouped = views.reduce<Record<string, number>>((acc, view) => {
    const key = formatter(new Date(view.createdAt));
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(grouped)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Reduce views to per-post stats, sort desc, slice top N.
 */
export function computeTopContent(
  views: PageViewRecord[],
  posts: PostInfo[],
  limit: number = 10
): { postId: string; title: string; views: number; avgDuration: number; avgScrollDepth: number }[] {
  const postMap = new Map(posts.map((p) => [p.id, p.title]));

  const stats = views
    .filter((v) => v.postId)
    .reduce<
      Record<string, { postId: string; totalViews: number; totalDuration: number; totalScroll: number; durationCount: number; scrollCount: number }>
    >((acc, view) => {
      const pid = view.postId!;
      if (!acc[pid]) {
        acc[pid] = {
          postId: pid,
          totalViews: 0,
          totalDuration: 0,
          totalScroll: 0,
          durationCount: 0,
          scrollCount: 0,
        };
      }
      acc[pid].totalViews += 1;
      if (view.duration != null) {
        acc[pid].totalDuration += view.duration;
        acc[pid].durationCount += 1;
      }
      if (view.scrollDepth != null) {
        acc[pid].totalScroll += view.scrollDepth;
        acc[pid].scrollCount += 1;
      }
      return acc;
    }, {});

  return Object.values(stats)
    .map((s) => ({
      postId: s.postId,
      title: postMap.get(s.postId) || "Unknown Post",
      views: s.totalViews,
      avgDuration: s.durationCount > 0 ? Math.round(s.totalDuration / s.durationCount) : 0,
      avgScrollDepth: s.scrollCount > 0 ? Math.round(s.totalScroll / s.scrollCount) : 0,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);
}

/**
 * Reduce by referrer domain, compute percentages with .map().
 */
export function computeTrafficSources(
  views: PageViewRecord[]
): { source: string; count: number; percentage: number }[] {
  const total = views.length;
  if (total === 0) return [];

  const counts = views.reduce<Record<string, number>>((acc, view) => {
    let source = "Direct";
    if (view.referrer) {
      try {
        const url = new URL(view.referrer);
        source = url.hostname;
      } catch {
        source = view.referrer;
      }
    }
    acc[source] = (acc[source] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(counts)
    .map(([source, count]) => ({
      source,
      count,
      percentage: Math.round((count / total) * 100 * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Complex reduction over views array for engagement metrics.
 */
export function computeEngagementMetrics(views: PageViewRecord[]): {
  bounceRate: number;
  avgTimeOnPage: number;
  avgScrollDepth: number;
  returningVisitors: number;
} {
  if (views.length === 0) {
    return { bounceRate: 0, avgTimeOnPage: 0, avgScrollDepth: 0, returningVisitors: 0 };
  }

  const bounces = views.filter((v) => v.duration != null && v.duration < 10).length;
  const withDuration = views.filter((v) => v.duration != null);
  const withScroll = views.filter((v) => v.scrollDepth != null);

  const totalDuration = withDuration.reduce((sum, v) => sum + (v.duration || 0), 0);
  const totalScroll = withScroll.reduce((sum, v) => sum + (v.scrollDepth || 0), 0);

  // Count returning visitors by finding sessions that appear more than once
  const sessionCounts = views.reduce<Record<string, number>>((acc, v) => {
    acc[v.sessionId] = (acc[v.sessionId] || 0) + 1;
    return acc;
  }, {});
  const returningVisitors = Object.values(sessionCounts).filter((c) => c > 1).length;

  return {
    bounceRate: Math.round((bounces / views.length) * 100 * 10) / 10,
    avgTimeOnPage: withDuration.length > 0 ? Math.round(totalDuration / withDuration.length) : 0,
    avgScrollDepth: withScroll.length > 0 ? Math.round(totalScroll / withScroll.length) : 0,
    returningVisitors,
  };
}

/**
 * Bucket durations into ranges (0-30s, 30-60s, 1-2m, 2-5m, 5m+) using .reduce().
 */
export function computeReadingTimeDistribution(
  views: PageViewRecord[]
): { bracket: string; count: number }[] {
  const brackets = [
    { label: "0-30s", min: 0, max: 30 },
    { label: "30-60s", min: 30, max: 60 },
    { label: "1-2m", min: 60, max: 120 },
    { label: "2-5m", min: 120, max: 300 },
    { label: "5m+", min: 300, max: Infinity },
  ];

  const counts = views
    .filter((v) => v.duration != null)
    .reduce<Record<string, number>>((acc, view) => {
      const duration = view.duration!;
      const bracket = brackets.find((b) => duration >= b.min && duration < b.max);
      const label = bracket?.label || "5m+";
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {});

  return brackets.map((b) => ({
    bracket: b.label,
    count: counts[b.label] || 0,
  }));
}

/**
 * Views grouped by hour of day. Shows when readers are most active.
 */
export function computeEngagementByHour(
  views: PageViewRecord[]
): { hour: number; count: number }[] {
  const hourCounts = views.reduce<Record<number, number>>((acc, view) => {
    const hour = getHours(new Date(view.createdAt));
    acc[hour] = (acc[hour] || 0) + 1;
    return acc;
  }, {});

  return Array.from({ length: 24 }, (_, i) => ({
    hour: i,
    count: hourCounts[i] || 0,
  }));
}

/**
 * Parse userAgent strings to categorize mobile/desktop/tablet.
 */
export function computeDeviceBreakdown(
  views: PageViewRecord[]
): { device: string; count: number; percentage: number }[] {
  const total = views.length;
  if (total === 0) return [];

  const counts = views.reduce<Record<string, number>>((acc, view) => {
    const ua = (view.userAgent || "").toLowerCase();
    let device = "Desktop";
    if (/tablet|ipad/i.test(ua)) {
      device = "Tablet";
    } else if (/mobile|iphone|android.*mobile/i.test(ua)) {
      device = "Mobile";
    }
    acc[device] = (acc[device] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(counts)
    .map(([device, count]) => ({
      device,
      count,
      percentage: Math.round((count / total) * 100 * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Orchestrates all above functions, returns complete report object.
 */
export function generateAnalyticsReport(
  views: PageViewRecord[],
  posts: PostInfo[]
): {
  viewsOverTime: ReturnType<typeof aggregateViewsByPeriod>;
  topContent: ReturnType<typeof computeTopContent>;
  trafficSources: ReturnType<typeof computeTrafficSources>;
  engagement: ReturnType<typeof computeEngagementMetrics>;
  readingTimeDistribution: ReturnType<typeof computeReadingTimeDistribution>;
  engagementByHour: ReturnType<typeof computeEngagementByHour>;
  deviceBreakdown: ReturnType<typeof computeDeviceBreakdown>;
} {
  return {
    viewsOverTime: aggregateViewsByPeriod(views, "day"),
    topContent: computeTopContent(views, posts),
    trafficSources: computeTrafficSources(views),
    engagement: computeEngagementMetrics(views),
    readingTimeDistribution: computeReadingTimeDistribution(views),
    engagementByHour: computeEngagementByHour(views),
    deviceBreakdown: computeDeviceBreakdown(views),
  };
}
