'use client';

import { useEditor, EditorContent, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Youtube from '@tiptap/extension-youtube';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Typography from '@tiptap/extension-typography';
import { common, createLowlight } from 'lowlight';

import EditorToolbar from './editor-toolbar';
import EditorBubbleMenu from './editor-bubble-menu';
import { PullQuote } from './extensions/pull-quote';
import { EmbedBlock } from './extensions/embed-block';

/* ------------------------------------------------------------------ */
/*  Configure lowlight with common languages                          */
/* ------------------------------------------------------------------ */

const lowlight = createLowlight(common);

/* ------------------------------------------------------------------ */
/*  Props                                                             */
/* ------------------------------------------------------------------ */

interface BlockEditorProps {
  content?: JSONContent;
  onChange?: (json: JSONContent) => void;
  editable?: boolean;
  placeholder?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export default function BlockEditor({
  content,
  onChange,
  editable = true,
  placeholder = 'Start writing your content...',
}: BlockEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: {
          depth: 100,
        },
        // Disable the default code block in favour of CodeBlockLowlight
        codeBlock: false,
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'rounded-lg max-w-full h-auto',
        },
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          class: 'text-brand-600 underline hover:text-brand-800',
          rel: 'noopener noreferrer nofollow',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      CodeBlockLowlight.configure({
        lowlight,
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: 'border-collapse table-auto w-full',
        },
      }),
      TableRow,
      TableCell,
      TableHeader,
      Youtube.configure({
        HTMLAttributes: {
          class: 'rounded-lg overflow-hidden',
        },
        inline: false,
        ccLanguage: 'en',
      }),
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
        alignments: ['left', 'center', 'right', 'justify'],
        defaultAlignment: 'left',
      }),
      Highlight.configure({
        multicolor: false,
      }),
      Typography,
      PullQuote,
      EmbedBlock,
    ],
    content: content || {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [],
        },
      ],
    },
    editable,
    onUpdate: ({ editor: currentEditor }) => {
      onChange?.(currentEditor.getJSON());
    },
    editorProps: {
      attributes: {
        class:
          'prose prose-lg max-w-none px-8 py-6 min-h-[400px] focus:outline-none',
      },
    },
  });

  if (!editor) {
    return (
      <div className="border border-gray-200 rounded-lg bg-white">
        <div className="h-12 bg-gray-50 border-b border-gray-200 rounded-t-lg animate-pulse" />
        <div className="px-8 py-6 min-h-[400px]">
          <div className="space-y-3">
            <div className="h-4 bg-gray-100 rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-gray-100 rounded w-1/2 animate-pulse" />
            <div className="h-4 bg-gray-100 rounded w-5/6 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-gray-200 rounded-lg bg-white shadow-sm">
      {/* -- Editor Styles -- */}
      <style>{`
        /* Placeholder styling */
        .ProseMirror p.is-editor-empty:first-child::before {
          color: #9ca3af;
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }

        /* Prose typography base */
        .ProseMirror {
          line-height: 1.75;
          color: #1f2937;
        }

        .ProseMirror > * + * {
          margin-top: 0.75em;
        }

        /* Headings */
        .ProseMirror h1 {
          font-size: 2em;
          font-weight: 700;
          line-height: 1.2;
          margin-top: 1.5em;
          margin-bottom: 0.5em;
          color: #111827;
        }

        .ProseMirror h2 {
          font-size: 1.5em;
          font-weight: 600;
          line-height: 1.3;
          margin-top: 1.25em;
          margin-bottom: 0.5em;
          color: #111827;
        }

        .ProseMirror h3 {
          font-size: 1.25em;
          font-weight: 600;
          line-height: 1.4;
          margin-top: 1em;
          margin-bottom: 0.5em;
          color: #111827;
        }

        /* Paragraphs */
        .ProseMirror p {
          margin-bottom: 0.75em;
        }

        /* Lists */
        .ProseMirror ul {
          list-style-type: disc;
          padding-left: 1.5em;
          margin-bottom: 0.75em;
        }

        .ProseMirror ol {
          list-style-type: decimal;
          padding-left: 1.5em;
          margin-bottom: 0.75em;
        }

        .ProseMirror li {
          margin-bottom: 0.25em;
        }

        .ProseMirror li > p {
          margin-bottom: 0.25em;
        }

        /* Blockquote */
        .ProseMirror blockquote {
          border-left: 4px solid #3b82f6;
          padding-left: 1em;
          margin-left: 0;
          margin-right: 0;
          color: #4b5563;
          font-style: italic;
        }

        /* Pull quote */
        .ProseMirror .pull-quote {
          border-left: 4px solid #8b5cf6;
          border-right: 4px solid #8b5cf6;
          padding: 1em 1.5em;
          margin: 1.5em 0;
          text-align: center;
          font-size: 1.25em;
          font-style: italic;
          color: #4b5563;
          background-color: #f9fafb;
          border-radius: 4px;
        }

        /* Code */
        .ProseMirror code {
          background-color: #f3f4f6;
          border-radius: 4px;
          padding: 0.2em 0.4em;
          font-size: 0.875em;
          font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
          color: #dc2626;
        }

        .ProseMirror pre {
          background-color: #1f2937;
          color: #e5e7eb;
          border-radius: 8px;
          padding: 1em;
          overflow-x: auto;
          margin: 1em 0;
        }

        .ProseMirror pre code {
          background: none;
          color: inherit;
          padding: 0;
          font-size: 0.875em;
          border-radius: 0;
        }

        /* Code block syntax highlighting */
        .ProseMirror pre .hljs-comment,
        .ProseMirror pre .hljs-quote {
          color: #9ca3af;
        }

        .ProseMirror pre .hljs-keyword,
        .ProseMirror pre .hljs-selector-tag,
        .ProseMirror pre .hljs-addition {
          color: #c084fc;
        }

        .ProseMirror pre .hljs-string,
        .ProseMirror pre .hljs-doctag,
        .ProseMirror pre .hljs-meta .hljs-string {
          color: #86efac;
        }

        .ProseMirror pre .hljs-number,
        .ProseMirror pre .hljs-literal {
          color: #fbbf24;
        }

        .ProseMirror pre .hljs-name,
        .ProseMirror pre .hljs-section,
        .ProseMirror pre .hljs-selector-class {
          color: #60a5fa;
        }

        .ProseMirror pre .hljs-title,
        .ProseMirror pre .hljs-attr {
          color: #fbbf24;
        }

        .ProseMirror pre .hljs-variable,
        .ProseMirror pre .hljs-template-variable,
        .ProseMirror pre .hljs-type {
          color: #f87171;
        }

        .ProseMirror pre .hljs-built_in {
          color: #67e8f9;
        }

        /* Horizontal rule */
        .ProseMirror hr {
          border: none;
          border-top: 2px solid #e5e7eb;
          margin: 1.5em 0;
        }

        /* Images */
        .ProseMirror img {
          max-width: 100%;
          height: auto;
          border-radius: 8px;
          margin: 1em 0;
        }

        /* Tables */
        .ProseMirror table {
          border-collapse: collapse;
          width: 100%;
          margin: 1em 0;
          overflow: hidden;
          border-radius: 4px;
        }

        .ProseMirror th,
        .ProseMirror td {
          border: 1px solid #d1d5db;
          padding: 0.5em 0.75em;
          text-align: left;
          vertical-align: top;
          position: relative;
          min-width: 80px;
        }

        .ProseMirror th {
          background-color: #f9fafb;
          font-weight: 600;
          color: #374151;
        }

        .ProseMirror td > *,
        .ProseMirror th > * {
          margin-bottom: 0;
        }

        /* Selected table cells */
        .ProseMirror .selectedCell::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(59, 130, 246, 0.1);
          pointer-events: none;
          z-index: 2;
        }

        /* YouTube embeds */
        .ProseMirror div[data-youtube-video] {
          margin: 1em 0;
        }

        .ProseMirror div[data-youtube-video] iframe {
          border-radius: 8px;
        }

        /* Embed blocks */
        .ProseMirror .embed-block {
          margin: 1em 0;
          border-radius: 8px;
          overflow: hidden;
        }

        /* Mark / highlight */
        .ProseMirror mark {
          background-color: #fef08a;
          border-radius: 2px;
          padding: 0 2px;
        }

        /* Links */
        .ProseMirror a {
          color: #2563eb;
          text-decoration: underline;
          cursor: pointer;
        }

        .ProseMirror a:hover {
          color: #1d4ed8;
        }

        /* Strong */
        .ProseMirror strong {
          font-weight: 700;
        }

        /* Selection */
        .ProseMirror ::selection {
          background: rgba(59, 130, 246, 0.2);
        }

        /* Column resize handle for tables */
        .ProseMirror .column-resize-handle {
          position: absolute;
          right: -2px;
          top: 0;
          bottom: 0;
          width: 4px;
          background-color: #3b82f6;
          cursor: col-resize;
          z-index: 10;
        }

        .ProseMirror.resize-cursor {
          cursor: col-resize;
        }
      `}</style>

      {/* -- Toolbar -- */}
      {editable && <EditorToolbar editor={editor} />}

      {/* -- Bubble Menu -- */}
      {editable && <EditorBubbleMenu editor={editor} />}

      {/* -- Editor Content -- */}
      <EditorContent editor={editor} />
    </div>
  );
}
