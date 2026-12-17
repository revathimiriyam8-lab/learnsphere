import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Underline,
} from 'lucide-react';
import { isSafeUrl, sanitizeHtml } from '../utils/sanitize';

interface RichTextEditorProps {
  editorKey?: string;
  value: string;
  onChange: (sanitizedHtml: string) => void;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ editorKey, value, onChange }) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>('');
  const lastKeyRef = useRef<string | undefined>(undefined);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const keyChanged = lastKeyRef.current !== editorKey;
    const cleaned = sanitizeHtml(value);

    // Only overwrite DOM when switching lessons or when value changed externally
    if (keyChanged || (cleaned !== lastEmittedRef.current && el.innerHTML !== cleaned)) {
      el.innerHTML = cleaned;
      lastEmittedRef.current = cleaned;
      lastKeyRef.current = editorKey;
    }
  }, [value, editorKey]);

  const emitChange = () => {
    if (!editorRef.current) return;
    const cleaned = sanitizeHtml(editorRef.current.innerHTML);
    lastEmittedRef.current = cleaned;
    onChange(cleaned);
  };

  const exec = (command: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, val);
    emitChange();
  };

  const applyLink = () => {
    setLinkError('');
    if (!isSafeUrl(linkUrl)) {
      setLinkError('Enter a valid http:// or https:// URL.');
      return;
    }
    exec('createLink', linkUrl.trim());
    setLinkOpen(false);
    setLinkUrl('https://');
  };

  return (
    <div className="border border-[#E5DDD0] rounded-xl bg-white overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 p-2 bg-[#F5EFE4] border-b border-[#E5DDD0]">
        <button
          type="button"
          onClick={() => exec('formatBlock', '<h2>')}
          title="Section Heading"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', '<h3>')}
          title="Subheading"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Heading3 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', '<p>')}
          title="Paragraph"
          className="px-2 py-1 text-xs font-semibold rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          P
        </button>
        <span className="w-px h-5 bg-[#D5CBBC] mx-1" aria-hidden="true" />
        <button
          type="button"
          onClick={() => exec('bold')}
          title="Bold"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('italic')}
          title="Italic"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('underline')}
          title="Underline"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Underline className="w-4 h-4" />
        </button>
        <span className="w-px h-5 bg-[#D5CBBC] mx-1" aria-hidden="true" />
        <button
          type="button"
          onClick={() => exec('insertUnorderedList')}
          title="Bullet List"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('insertOrderedList')}
          title="Numbered List"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', '<blockquote>')}
          title="Callout Blockquote"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Quote className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', '<pre>')}
          title="Code / Formula Block"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <Code className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setLinkOpen((o) => !o);
            setLinkError('');
          }}
          title="Insert Safe Link"
          className="p-1.5 rounded-md hover:bg-white text-[#172B24] cursor-pointer"
        >
          <LinkIcon className="w-4 h-4" />
        </button>
      </div>

      {linkOpen && (
        <div className="p-2.5 bg-[#EEF9F4] border-b border-[#C6E8D9] flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.org/reference"
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-md border border-[#C6E8D9] bg-white text-xs text-[#172B24]"
          />
          <button
            type="button"
            onClick={applyLink}
            className="px-3 py-1.5 rounded-md bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
          >
            Insert Link
          </button>
          <button
            type="button"
            onClick={() => setLinkOpen(false)}
            className="px-2.5 py-1.5 text-xs text-[#4D625A] cursor-pointer"
          >
            Cancel
          </button>
          {linkError && <p className="w-full text-xs text-[#A43F21]">{linkError}</p>}
        </div>
      )}

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        onBlur={emitChange}
        className="lesson-prose min-h-[260px] p-5 focus:outline-none text-sm"
      />
    </div>
  );
};
