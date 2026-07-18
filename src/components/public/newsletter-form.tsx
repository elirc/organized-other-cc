"use client";

import { useState, useCallback } from "react";

// ============================================================================
// Newsletter Subscribe Form (Client Component)
//
// A simple email subscription form for the blog sidebar.
// Submits to an API endpoint to create a Subscriber record.
// ============================================================================

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      if (!email.trim()) return;

      setStatus("loading");
      setMessage("");

      try {
        const res = await fetch("/api/public/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });

        if (res.ok) {
          setStatus("success");
          setMessage("You have been subscribed successfully!");
          setEmail("");
        } else {
          const data = await res.json().catch(() => ({}));
          setStatus("error");
          setMessage(data.error || "Something went wrong. Please try again.");
        }
      } catch {
        setStatus("error");
        setMessage("Network error. Please try again.");
      }
    },
    [email]
  );

  return (
    <div className="rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 p-6 border border-brand-200">
      <h3 className="text-lg font-semibold text-gray-900 mb-1">
        Stay Updated
      </h3>
      <p className="text-sm text-gray-600 mb-4">
        Get the latest posts delivered straight to your inbox.
      </p>

      {status === "success" ? (
        <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded-lg px-4 py-3 text-sm">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{message}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={status === "loading"}
            className="w-full inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {status === "loading" ? "Subscribing..." : "Subscribe"}
          </button>
          {status === "error" && message && (
            <p className="text-sm text-red-600">{message}</p>
          )}
          <p className="text-xs text-gray-500">
            No spam, ever. Unsubscribe at any time.
          </p>
        </form>
      )}
    </div>
  );
}
