import { useRef, useState } from 'react';

type UploadResult = { url: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  onUploadImage?: (file: File) => Promise<UploadResult>;
  onUploadError?: (error: unknown) => void;
  rows?: number;
  placeholder?: string;
};

const TOOL_BUTTON =
  'rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700';

export default function MarkdownEditor({
  value,
  onChange,
  onUploadImage,
  onUploadError,
  rows = 8,
  placeholder = 'Write lesson content here...',
}: Props) {
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const withSelection = (fn: (start: number, end: number, current: string, selected: string) => { next: string; focusStart: number; focusEnd: number }) => {
    const textArea = textRef.current;
    const current = value ?? '';
    const start = textArea?.selectionStart ?? current.length;
    const end = textArea?.selectionEnd ?? current.length;
    const selected = current.slice(start, end);
    const { next, focusStart, focusEnd } = fn(start, end, current, selected);
    onChange(next);

    requestAnimationFrame(() => {
      if (!textArea) return;
      textArea.focus();
      textArea.setSelectionRange(focusStart, focusEnd);
    });
  };

  const surround = (prefix: string, suffix: string, fallback: string) => {
    withSelection((start, end, current, selected) => {
      const body = selected || fallback;
      const next = `${current.slice(0, start)}${prefix}${body}${suffix}${current.slice(end)}`;
      const focusStart = start + prefix.length;
      const focusEnd = focusStart + body.length;
      return { next, focusStart, focusEnd };
    });
  };

  const prefixLines = (prefix: string, fallback: string) => {
    withSelection((start, end, current, selected) => {
      const body = selected || fallback;
      const lines = body.split('\n').map((line) => `${prefix}${line}`);
      const nextBody = lines.join('\n');
      const next = `${current.slice(0, start)}${nextBody}${current.slice(end)}`;
      return { next, focusStart: start, focusEnd: start + nextBody.length };
    });
  };

  const insertAtCursor = (snippet: string, fallback: string) => {
    withSelection((start, end, current, selected) => {
      const body = selected || fallback;
      const next = `${current.slice(0, start)}${snippet.replace('{content}', body)}${current.slice(end)}`;
      const caret = start + snippet.indexOf('{content}');
      const contentStart = caret >= start ? caret : start;
      return { next, focusStart: contentStart, focusEnd: contentStart + body.length };
    });
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file || !onUploadImage) return;
    setUploading(true);
    try {
      const result = await onUploadImage(file);
      if (result?.url) {
        insertAtCursor(`![Image](${result.url})`, 'image description');
      }
    } catch (error: unknown) {
      onUploadError?.(error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-slate-50/60 dark:border-slate-700/60 dark:bg-slate-900/50">
      <div className="flex flex-wrap gap-1 border-b border-slate-200/70 p-2 dark:border-slate-700/60">
        <button type="button" className={TOOL_BUTTON} onClick={() => prefixLines('## ', 'Heading')}>
          H2
        </button>
        <button type="button" className={TOOL_BUTTON} onClick={() => surround('**', '**', 'bold text')}>
          Bold
        </button>
        <button type="button" className={TOOL_BUTTON} onClick={() => surround('*', '*', 'italic text')}>
          Italic
        </button>
        <button type="button" className={TOOL_BUTTON} onClick={() => prefixLines('- ', 'list item')}>
          Bullet
        </button>
        <button type="button" className={TOOL_BUTTON} onClick={() => prefixLines('1. ', 'list item')}>
          Numbered
        </button>
        <button type="button" className={TOOL_BUTTON} onClick={() => prefixLines('> ', 'quoted note')}>
          Quote
        </button>
        <button
          type="button"
          className={TOOL_BUTTON}
          onClick={() => insertAtCursor('```\n{content}\n```', 'code block')}
        >
          Code
        </button>
        <button
          type="button"
          className={TOOL_BUTTON}
          onClick={() => insertAtCursor('[{content}](https://example.com)', 'link text')}
        >
          Link
        </button>

        {onUploadImage ? (
          <label className={`${TOOL_BUTTON} cursor-pointer`}>
            {uploading ? 'Uploading…' : 'Upload Image'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0] ?? null;
                e.currentTarget.value = '';
                await handleImageUpload(file);
              }}
            />
          </label>
        ) : null}
      </div>

      <textarea
        ref={textRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        className="input-field min-h-[220px] !rounded-none !bg-transparent !font-mono !text-xs !ring-0"
      />
    </div>
  );
}
