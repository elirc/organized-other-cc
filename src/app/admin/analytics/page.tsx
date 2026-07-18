"use client";

import { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, subDays } from "date-fns";
import StatsCard from "@/components/analytics/stats-card";
import ChartWrapper from "@/components/analytics/chart-wrapper";

interface AnalyticsData {
  viewsOverTime: { date: string; count: number }[];
  topContent: {
    postId: string;
    title: string;
    views: number;
    avgDuration: number;
    avgScrollDepth: number;
  }[];
  trafficSources: { source: string; count: number; percentage: number }[];
  readingTimeDistribution: { bracket: string; count: number }[];
  engagementByHour: { hour: number; count: number }[];
  summary: {
    totalViews: number;
    uniqueSessions: number;
    avgTimeOnPage: number;
    bounceRate: number;
  };
}

const SITE_ID = "default";

const COLORS = [
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#ea580c",
  "#16a34a",
  "#0891b2",
  "#4f46e5",
  "#c026d3",
];

const DATE_RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [dateRange, setDateRange] = useState(30);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      let dateFrom: string;
      let dateTo: string;

      if (showCustom && customFrom && customTo) {
        dateFrom = new Date(customFrom).toISOString();
        dateTo = new Date(customTo).toISOString();
      } else {
        dateFrom = subDays(new Date(), dateRange).toISOString();
        dateTo = new Date().toISOString();
      }

      const groupBy = dateRange > 60 ? "week" : "day";

      const params = new URLSearchParams({
        siteId: SITE_ID,
        dateFrom,
        dateTo,
        groupBy,
      });

      const res = await fetch(`/api/analytics?${params}`);
      if (res.ok) {
        const result = await res.json();
        setData(result);
      }
    } catch {
      // Silently handle fetch errors
    } finally {
      setLoading(false);
    }
  }, [dateRange, showCustom, customFrom, customTo]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const formatDuration = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-600 mt-1">
            Track your content performance and audience
          </p>
        </div>

        {/* Date range picker */}
        <div className="flex items-center gap-2">
          {DATE_RANGES.map((range) => (
            <button
              key={range.days}
              onClick={() => {
                setDateRange(range.days);
                setShowCustom(false);
              }}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
                !showCustom && dateRange === range.days
                  ? "bg-brand-600 text-white"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              {range.label}
            </button>
          ))}
          <button
            onClick={() => setShowCustom(!showCustom)}
            className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
              showCustom
                ? "bg-brand-600 text-white"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {/* Custom date range inputs */}
      {showCustom && (
        <div className="card p-4 flex items-end gap-4">
          <div>
            <label className="label">From</label>
            <input
              type="date"
              className="input"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="label">To</label>
            <input
              type="date"
              className="input"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
          <button onClick={fetchAnalytics} className="btn-primary">
            Apply
          </button>
        </div>
      )}

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          label="Total Views"
          value={loading ? "..." : (data?.summary.totalViews ?? 0).toLocaleString()}
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          }
        />
        <StatsCard
          label="Unique Sessions"
          value={loading ? "..." : (data?.summary.uniqueSessions ?? 0).toLocaleString()}
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          }
        />
        <StatsCard
          label="Avg Time on Page"
          value={loading ? "..." : formatDuration(data?.summary.avgTimeOnPage ?? 0)}
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatsCard
          label="Bounce Rate"
          value={loading ? "..." : `${data?.summary.bounceRate ?? 0}%`}
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          }
        />
      </div>

      {/* Views Over Time */}
      <ChartWrapper
        title="Views Over Time"
        loading={loading}
        isEmpty={!data?.viewsOverTime?.length}
      >
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data?.viewsOverTime || []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12 }}
              tickFormatter={(val) => {
                try {
                  return format(new Date(val), "MMM d");
                } catch {
                  return val;
                }
              }}
            />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip
              labelFormatter={(val) => {
                try {
                  return format(new Date(val as string), "MMM d, yyyy");
                } catch {
                  return String(val);
                }
              }}
              formatter={(value: number) => [value, "Views"]}
            />
            <Line
              type="monotone"
              dataKey="count"
              stroke="#2563eb"
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
              name="Views"
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartWrapper>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Content */}
        <ChartWrapper
          title="Top Content"
          loading={loading}
          isEmpty={!data?.topContent?.length}
          className="lg:col-span-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left text-xs font-medium text-gray-500 uppercase pb-3 pr-4">
                    #
                  </th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase pb-3 pr-4">
                    Title
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase pb-3 pr-4">
                    Views
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase pb-3 pr-4">
                    Avg Read Time
                  </th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase pb-3">
                    Avg Scroll
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data?.topContent || []).map((item, index) => (
                  <tr key={item.postId} className="hover:bg-gray-50">
                    <td className="py-3 pr-4 text-sm text-gray-400 font-medium">
                      {index + 1}
                    </td>
                    <td className="py-3 pr-4 text-sm text-gray-900 font-medium max-w-xs truncate">
                      {item.title}
                    </td>
                    <td className="py-3 pr-4 text-sm text-gray-700 text-right tabular-nums">
                      {item.views.toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 text-sm text-gray-700 text-right tabular-nums">
                      {formatDuration(item.avgDuration)}
                    </td>
                    <td className="py-3 text-sm text-gray-700 text-right tabular-nums">
                      {item.avgScrollDepth}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartWrapper>

        {/* Traffic Sources */}
        <ChartWrapper
          title="Traffic Sources"
          loading={loading}
          isEmpty={!data?.trafficSources?.length}
        >
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={data?.trafficSources?.slice(0, 8) || []}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                dataKey="count"
                nameKey="source"
                label={({ source, percentage }) =>
                  `${source.length > 15 ? source.slice(0, 15) + "..." : source} (${percentage}%)`
                }
                labelLine={{ stroke: "#9ca3af" }}
              >
                {(data?.trafficSources?.slice(0, 8) || []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number, name: string) => [value, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartWrapper>

        {/* Reading Time Distribution */}
        <ChartWrapper
          title="Reading Time Distribution"
          loading={loading}
          isEmpty={!data?.readingTimeDistribution?.some((d) => d.count > 0)}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.readingTimeDistribution || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="bracket" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: number) => [value, "Visitors"]} />
              <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} name="Visitors" />
            </BarChart>
          </ResponsiveContainer>
        </ChartWrapper>

        {/* Engagement by Hour */}
        <ChartWrapper
          title="Engagement by Hour"
          loading={loading}
          isEmpty={!data?.engagementByHour?.some((d) => d.count > 0)}
          className="lg:col-span-2"
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.engagementByHour || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 12 }}
                tickFormatter={(h) => `${h}:00`}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                labelFormatter={(h) => `${h}:00 - ${h}:59`}
                formatter={(value: number) => [value, "Views"]}
              />
              <Legend />
              <Bar dataKey="count" fill="#2563eb" radius={[3, 3, 0, 0]} name="Views" />
            </BarChart>
          </ResponsiveContainer>
        </ChartWrapper>
      </div>
    </div>
  );
}
