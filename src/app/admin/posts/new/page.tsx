"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import PostSidebar from "@/components/posts/post-sidebar";
import MediaPickerModal from "@/components/media/media-picker-modal";

interface MediaAsset {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  alt: string | null;
  filename: string;
}

export default function NewPostPage() {
  const { data: session } = useSession();
  const router = useRouter();

  // Post state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<any>({ type: "doc", content: [] });
  const [excerpt, setExcerpt] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [featuredImage, setFeaturedImage] = useState<MediaAsset | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [siteId, setSiteId] = useState("");

  // SEO state
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [ogImage, setOgImage] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [noIndex, setNoIndex] = useState(false);

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Auto-save refs
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const savedPostIdRef = useRef<string | null>(null);
  const typingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch the user's site
  useEffect(() => {
    async function loadSite() {
      try {
        const res = await fetch("/api/sites");
        if (res.ok) {
          const data = await res.json();
          if (data.sites && data.sites.length > 0) {
            setSiteId(data.sites[0].id);
          }
        }
      } catch {
        // No sites yet
      }
    }
    loadSite();
  }, []);

  // Auto-save: every 30 seconds if dirty
  useEffect(() => {
    autoSaveTimerRef.current = setInterval(() => {
      if (isDirty && title.trim()) {
        handleAutoSave();
      }
    }, 30000);

    return () => {
      if (autoSaveTimerRef.current) clearInterval(autoSaveTimerRef.current);
    };
  }, [isDirty, title, content, excerpt]);

  // Auto-save: 5 seconds after stop typing
  useEffect(() => {
    if (isDirty && title.trim()) {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        handleAutoSave();
      }, 5000);
    }

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [title, content, excerpt]);

  const markDirty = useCallback(() => {
    setIsDirty(true);
  }, []);

  const handleAutoSave = useCallback(async () => {
    if (!title.trim() || !siteId) return;

    try {
      if (savedPostIdRef.current) {
        // Update existing draft
        const res = await fetch(`/api/posts/${savedPostIdRef.current}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: "DRAFT",
          }),
        });

        if (res.ok) {
          setLastSaved(new Date());
          setIsDirty(false);
        }
      } else {
        // Create new draft
        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: "DRAFT",
            categoryIds: selectedCategoryIds,
            tagIds: selectedTagIds,
            featuredImageId: featuredImage?.id || null,
            siteId,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          savedPostIdRef.current = data.id;
          setLastSaved(new Date());
          setIsDirty(false);
        }
      }
    } catch {
      // Silent auto-save failure
    }
  }, [title, content, excerpt, siteId, selectedCategoryIds, selectedTagIds, featuredImage]);

  const handleSaveDraft = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    setIsSubmitting(true);
    try {
      if (savedPostIdRef.current) {
        const res = await fetch(`/api/posts/${savedPostIdRef.current}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: "DRAFT",
            categoryIds: selectedCategoryIds,
            tagIds: selectedTagIds,
            featuredImageId: featuredImage?.id || null,
            meta: buildMetaArray(),
          }),
        });

        if (res.ok) {
          toast.success("Draft saved");
          setLastSaved(new Date());
          setIsDirty(false);
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to save draft");
        }
      } else {
        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: "DRAFT",
            categoryIds: selectedCategoryIds,
            tagIds: selectedTagIds,
            featuredImageId: featuredImage?.id || null,
            siteId,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          savedPostIdRef.current = data.id;
          toast.success("Draft saved");
          setLastSaved(new Date());
          setIsDirty(false);
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to save draft");
        }
      }
    } catch {
      toast.error("Failed to save draft");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    setIsSubmitting(true);
    try {
      const publishStatus =
        status === "SCHEDULED" && scheduledAt ? "SCHEDULED" : "PUBLISHED";

      if (savedPostIdRef.current) {
        const res = await fetch(`/api/posts/${savedPostIdRef.current}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: publishStatus,
            categoryIds: selectedCategoryIds,
            tagIds: selectedTagIds,
            featuredImageId: featuredImage?.id || null,
            scheduledAt: scheduledAt || null,
            meta: buildMetaArray(),
          }),
        });

        if (res.ok) {
          toast.success(
            publishStatus === "SCHEDULED" ? "Post scheduled" : "Post published"
          );
          router.push("/admin/posts");
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to publish");
        }
      } else {
        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            excerpt: excerpt || null,
            status: publishStatus,
            categoryIds: selectedCategoryIds,
            tagIds: selectedTagIds,
            featuredImageId: featuredImage?.id || null,
            scheduledAt: scheduledAt || null,
            siteId,
          }),
        });

        if (res.ok) {
          toast.success(
            publishStatus === "SCHEDULED" ? "Post scheduled" : "Post published"
          );
          router.push("/admin/posts");
        } else {
          const data = await res.json();
          toast.error(data.error || "Failed to publish");
        }
      }
    } catch {
      toast.error("Failed to publish");
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildMetaArray = () => {
    const meta: { key: string; value: string }[] = [];
    if (metaTitle) meta.push({ key: "meta_title", value: metaTitle });
    if (metaDescription)
      meta.push({ key: "meta_description", value: metaDescription });
    if (ogImage) meta.push({ key: "og_image", value: ogImage });
    if (canonicalUrl) meta.push({ key: "canonical_url", value: canonicalUrl });
    if (noIndex) meta.push({ key: "no_index", value: "true" });
    return meta;
  };

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/admin/posts" className="btn-ghost p-2">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Create New Post
            </h1>
            {lastSaved && (
              <p className="text-xs text-gray-400 mt-0.5">
                Last saved:{" "}
                {lastSaved.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Editor + Sidebar Layout */}
      <div className="flex gap-6">
        {/* Main Editor Area */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Title Input */}
          <div className="card p-4">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              placeholder="Post title..."
              className="w-full text-3xl font-bold text-gray-900 border-0 outline-none bg-transparent placeholder:text-gray-300"
            />
          </div>

          {/* Block Editor Area */}
          <div className="card p-6">
            <div className="tiptap-editor">
              <div className="min-h-[400px]">
                {/* This is where the block editor component will be mounted.
                    Import from @/components/editor/block-editor when available.
                    For now, provide a textarea fallback. */}
                <textarea
                  value={
                    typeof content === "object" && content.textContent
                      ? content.textContent
                      : ""
                  }
                  onChange={(e) => {
                    setContent({
                      type: "doc",
                      content: [
                        {
                          type: "paragraph",
                          content: e.target.value
                            ? [{ type: "text", text: e.target.value }]
                            : [],
                        },
                      ],
                      textContent: e.target.value,
                    });
                    markDirty();
                  }}
                  placeholder="Start writing your post content here... (The rich block editor will be mounted here by the editor agent.)"
                  className="w-full min-h-[400px] border-0 outline-none resize-none bg-transparent text-gray-800 leading-relaxed placeholder:text-gray-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <PostSidebar
          siteId={siteId}
          status={status}
          onStatusChange={setStatus}
          selectedCategoryIds={selectedCategoryIds}
          onCategoryChange={(ids) => {
            setSelectedCategoryIds(ids);
            markDirty();
          }}
          selectedTagIds={selectedTagIds}
          onTagChange={(ids) => {
            setSelectedTagIds(ids);
            markDirty();
          }}
          tags={[]}
          featuredImage={featuredImage}
          onFeaturedImageChange={(asset) => {
            setFeaturedImage(asset);
            markDirty();
          }}
          onOpenMediaPicker={() => setMediaPickerOpen(true)}
          excerpt={excerpt}
          onExcerptChange={(val) => {
            setExcerpt(val);
            markDirty();
          }}
          scheduledAt={scheduledAt}
          onScheduledAtChange={setScheduledAt}
          metaTitle={metaTitle}
          onMetaTitleChange={setMetaTitle}
          metaDescription={metaDescription}
          onMetaDescriptionChange={setMetaDescription}
          ogImage={ogImage}
          onOgImageChange={setOgImage}
          canonicalUrl={canonicalUrl}
          onCanonicalUrlChange={setCanonicalUrl}
          noIndex={noIndex}
          onNoIndexChange={setNoIndex}
          onPublish={handlePublish}
          onSaveDraft={handleSaveDraft}
          isSubmitting={isSubmitting}
        />
      </div>

      {/* Media Picker Modal */}
      <MediaPickerModal
        isOpen={mediaPickerOpen}
        siteId={siteId}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(asset) => {
          setFeaturedImage(asset);
          markDirty();
        }}
        accept="image/*"
      />
    </div>
  );
}
