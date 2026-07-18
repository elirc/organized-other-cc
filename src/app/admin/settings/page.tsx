"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";

interface SEOConfigData {
  id?: string;
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultOgImage: string;
  googleAnalyticsId: string;
  robots: string;
  customHeadTags: string;
}

interface RedirectData {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
  createdAt: string;
}

const SITE_ID = "default";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"seo" | "redirects">("seo");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-1">
          Configure your site SEO and redirect settings
        </p>
      </div>

      {/* Quick links */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin/settings/api-keys"
          className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:shadow-sm transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
          API Keys
        </Link>
        <Link
          href="/admin/profile"
          className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:shadow-sm transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          Profile & Account
        </Link>
        <Link
          href="/admin/sites"
          className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:shadow-sm transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
          </svg>
          Site Management
        </Link>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          <button
            onClick={() => setActiveTab("seo")}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "seo"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            SEO Settings
          </button>
          <button
            onClick={() => setActiveTab("redirects")}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "redirects"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Redirects
          </button>
        </nav>
      </div>

      {activeTab === "seo" ? <SEOSettingsTab /> : <RedirectsTab />}
    </div>
  );
}

function SEOSettingsTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<SEOConfigData>({
    defaultTitle: "",
    titleTemplate: "%s | Site Name",
    defaultDescription: "",
    defaultOgImage: "",
    googleAnalyticsId: "",
    robots: "index, follow",
    customHeadTags: "",
  });

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch(`/api/seo/config?siteId=${SITE_ID}`);
      if (res.ok) {
        const data = await res.json();
        setConfig({
          id: data.id,
          defaultTitle: data.defaultTitle || "",
          titleTemplate: data.titleTemplate || "%s | Site Name",
          defaultDescription: data.defaultDescription || "",
          defaultOgImage: data.defaultOgImage || "",
          googleAnalyticsId: data.googleAnalyticsId || "",
          robots: data.robots || "index, follow",
          customHeadTags: data.customHeadTags || "",
        });
      }
    } catch {
      toast.error("Failed to load SEO settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/seo/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: SITE_ID,
          ...config,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save");
      }

      toast.success("SEO settings saved");
    } catch {
      toast.error("Failed to save SEO settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-12 text-center">
        <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-400">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="p-6 space-y-6">
        {/* Default Title */}
        <div>
          <label className="label">Default Title</label>
          <input
            type="text"
            className="input"
            value={config.defaultTitle}
            onChange={(e) =>
              setConfig((c) => ({ ...c, defaultTitle: e.target.value }))
            }
            placeholder="My Blog"
          />
          <p className="text-xs text-gray-400 mt-1">
            Used when no specific page title is set
          </p>
        </div>

        {/* Title Template */}
        <div>
          <label className="label">Title Template</label>
          <input
            type="text"
            className="input"
            value={config.titleTemplate}
            onChange={(e) =>
              setConfig((c) => ({ ...c, titleTemplate: e.target.value }))
            }
            placeholder="%s | Site Name"
          />
          <p className="text-xs text-gray-400 mt-1">
            Use %s as a placeholder for the page title (e.g. &quot;%s | My Blog&quot;)
          </p>
        </div>

        {/* Default Description */}
        <div>
          <label className="label">Default Description</label>
          <textarea
            className="input resize-none"
            rows={3}
            value={config.defaultDescription}
            onChange={(e) =>
              setConfig((c) => ({ ...c, defaultDescription: e.target.value }))
            }
            placeholder="A brief description of your site for search engines"
          />
        </div>

        {/* Default OG Image */}
        <div>
          <label className="label">Default OG Image</label>
          <input
            type="url"
            className="input"
            value={config.defaultOgImage}
            onChange={(e) =>
              setConfig((c) => ({ ...c, defaultOgImage: e.target.value }))
            }
            placeholder="https://example.com/default-og-image.jpg"
          />
          <p className="text-xs text-gray-400 mt-1">
            Default social share image when posts don&apos;t have one
          </p>
          {config.defaultOgImage && (
            <div className="mt-2 rounded-lg overflow-hidden border border-gray-200 max-w-xs">
              <img
                src={config.defaultOgImage}
                alt="Default OG"
                className="w-full h-24 object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          )}
        </div>

        {/* Google Analytics ID */}
        <div>
          <label className="label">Google Analytics ID</label>
          <input
            type="text"
            className="input"
            value={config.googleAnalyticsId}
            onChange={(e) =>
              setConfig((c) => ({ ...c, googleAnalyticsId: e.target.value }))
            }
            placeholder="G-XXXXXXXXXX"
          />
        </div>

        {/* Robots */}
        <div>
          <label className="label">Robots.txt Content</label>
          <textarea
            className="input font-mono text-sm resize-none"
            rows={4}
            value={config.robots}
            onChange={(e) =>
              setConfig((c) => ({ ...c, robots: e.target.value }))
            }
            placeholder="index, follow"
          />
        </div>

        {/* Custom Head Tags */}
        <div>
          <label className="label">Custom Head Tags</label>
          <textarea
            className="input font-mono text-sm resize-none"
            rows={4}
            value={config.customHeadTags}
            onChange={(e) =>
              setConfig((c) => ({ ...c, customHeadTags: e.target.value }))
            }
            placeholder='<meta name="custom-tag" content="value" />'
          />
          <p className="text-xs text-gray-400 mt-1">
            Raw HTML to inject into the &lt;head&gt; of every page
          </p>
        </div>
      </div>

      {/* Save Button */}
      <div className="border-t border-gray-200 px-6 py-4 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Saving...
            </span>
          ) : (
            "Save Settings"
          )}
        </button>
      </div>
    </div>
  );
}

function RedirectsTab() {
  const [redirects, setRedirects] = useState<RedirectData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newRedirect, setNewRedirect] = useState({
    fromPath: "",
    toPath: "",
    statusCode: 301,
  });
  const [creating, setCreating] = useState(false);

  const fetchRedirects = useCallback(async () => {
    try {
      const res = await fetch(`/api/seo/redirects?siteId=${SITE_ID}`);
      if (res.ok) {
        const data = await res.json();
        setRedirects(data);
      }
    } catch {
      toast.error("Failed to load redirects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRedirects();
  }, [fetchRedirects]);

  const handleCreate = async () => {
    if (!newRedirect.fromPath || !newRedirect.toPath) {
      toast.error("Both paths are required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/seo/redirects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: SITE_ID,
          ...newRedirect,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create redirect");
      }

      toast.success("Redirect created");
      setNewRedirect({ fromPath: "", toPath: "", statusCode: 301 });
      setShowForm(false);
      fetchRedirects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create redirect");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this redirect?")) return;

    try {
      const res = await fetch("/api/seo/redirects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        throw new Error("Failed to delete");
      }

      toast.success("Redirect deleted");
      fetchRedirects();
    } catch {
      toast.error("Failed to delete redirect");
    }
  };

  if (loading) {
    return (
      <div className="card p-12 text-center">
        <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-400">Loading redirects...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary"
        >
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
          Add Redirect
        </button>
      </div>

      {/* Add redirect form */}
      {showForm && (
        <div className="card p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-900">New Redirect</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">From Path</label>
              <input
                type="text"
                className="input"
                value={newRedirect.fromPath}
                onChange={(e) =>
                  setNewRedirect((r) => ({ ...r, fromPath: e.target.value }))
                }
                placeholder="/old-page"
              />
            </div>
            <div>
              <label className="label">To Path</label>
              <input
                type="text"
                className="input"
                value={newRedirect.toPath}
                onChange={(e) =>
                  setNewRedirect((r) => ({ ...r, toPath: e.target.value }))
                }
                placeholder="/new-page"
              />
            </div>
            <div>
              <label className="label">Status Code</label>
              <select
                className="input"
                value={newRedirect.statusCode}
                onChange={(e) =>
                  setNewRedirect((r) => ({
                    ...r,
                    statusCode: parseInt(e.target.value, 10),
                  }))
                }
              >
                <option value={301}>301 - Permanent</option>
                <option value={302}>302 - Temporary</option>
                <option value={307}>307 - Temporary (Strict)</option>
                <option value={308}>308 - Permanent (Strict)</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCreate}
              disabled={creating}
              className="btn-primary"
            >
              {creating ? "Creating..." : "Create Redirect"}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Redirects table */}
      <div className="card overflow-hidden">
        {redirects.length === 0 ? (
          <div className="p-12 text-center">
            <svg
              className="w-10 h-10 mx-auto text-gray-300 mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
            <p className="text-sm text-gray-500">No redirects configured</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  From
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  To
                </th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Status
                </th>
                <th className="text-right text-xs font-medium text-gray-500 uppercase px-5 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {redirects.map((redirect) => (
                <tr key={redirect.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <code className="text-sm text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                      {redirect.fromPath}
                    </code>
                  </td>
                  <td className="px-5 py-3">
                    <code className="text-sm text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                      {redirect.toPath}
                    </code>
                  </td>
                  <td className="px-5 py-3">
                    <span className="badge bg-blue-100 text-blue-700">
                      {redirect.statusCode}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => handleDelete(redirect.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                    >
                      Delete
                    </button>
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
