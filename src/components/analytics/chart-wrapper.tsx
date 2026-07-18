"use client";

interface ChartWrapperProps {
  title: string;
  loading?: boolean;
  isEmpty?: boolean;
  children: React.ReactNode;
  className?: string;
}

export default function ChartWrapper({
  title,
  loading = false,
  isEmpty = false,
  children,
  className = "",
}: ChartWrapperProps) {
  return (
    <div className={`card p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-gray-900 mb-4">{title}</h3>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
            <p className="text-sm text-gray-400">Loading data...</p>
          </div>
        </div>
      ) : isEmpty ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <svg
              className="w-10 h-10 mx-auto text-gray-300 mb-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
            <p className="text-sm text-gray-400">No data available</p>
          </div>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
