import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100">
      <div className="text-center max-w-2xl px-4">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          CMS Platform
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          A modern content management system for creating, managing, and
          publishing content across multiple sites.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/admin" className="btn-primary text-lg px-8 py-3">
            Admin Dashboard
          </Link>
          <Link href="/blog" className="btn-secondary text-lg px-8 py-3">
            View Blog
          </Link>
        </div>
      </div>
    </div>
  );
}
