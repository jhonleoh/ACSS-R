import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';

type UploadResult = { url: string };

type Props = {
  value?: string;
  onChange?: (value: string) => void;
  onUploadImage?: (file: File) => Promise<UploadResult>;
  onUploadError?: (error: unknown) => void;
  placeholder?: string;
};

type ToolbarButtonProps = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
};

type FormatState = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  unorderedList: boolean;
  orderedList: boolean;
  justifyLeft: boolean;
  justifyCenter: boolean;
  justifyRight: boolean;
};

const EMPTY_FORMAT: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  unorderedList: false,
  orderedList: false,
  justifyLeft: false,
  justifyCenter: false,
  justifyRight: false,
};

function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLink(url: string): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(raw)) return raw;
  return `https://${raw}`;
}

function ToolbarButton({ icon: Icon, title, onClick, active = false, disabled = false }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={[
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm transition-all',
        active
          ? 'bg-sky-100 text-sky-700 ring-1 ring-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800/50'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200',
        disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
      ].join(' ')}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

function ToolbarDivider() {
  return <div className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" />;
}

export default function RichTextEditor({
  value = '',
  onChange,
  onUploadImage,
  onUploadError,
  placeholder = 'Start writing your lesson content...',
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initializedRef = useRef(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [savedSelection, setSavedSelection] = useState<Range | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formatState, setFormatState] = useState<FormatState>(EMPTY_FORMAT);

  const isEditableSelection = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return false;
    const anchor = sel.anchorNode;
    return Boolean(anchor && root.contains(anchor));
  }, []);

  const updateFormatState = useCallback(() => {
    if (!isEditableSelection()) {
      setFormatState(EMPTY_FORMAT);
      return;
    }

    setFormatState({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      strike: document.queryCommandState('strikeThrough'),
      unorderedList: document.queryCommandState('insertUnorderedList'),
      orderedList: document.queryCommandState('insertOrderedList'),
      justifyLeft: document.queryCommandState('justifyLeft'),
      justifyCenter: document.queryCommandState('justifyCenter'),
      justifyRight: document.queryCommandState('justifyRight'),
    });
  }, [isEditableSelection]);

  const handleInput = useCallback(() => {
    if (!editorRef.current || !onChange) return;
    onChange(editorRef.current.innerHTML);
  }, [onChange]);

  const execCommand = useCallback(
    (command: string, commandValue?: string) => {
      editorRef.current?.focus();
      document.execCommand(command, false, commandValue ?? undefined);
      handleInput();
      updateFormatState();
    },
    [handleInput, updateFormatState]
  );

  useEffect(() => {
    if (!editorRef.current || initializedRef.current) return;
    editorRef.current.innerHTML = value || '';
    initializedRef.current = true;
  }, [value]);

  useEffect(() => {
    if (!editorRef.current || !initializedRef.current) return;
    if (value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  useEffect(() => {
    const handler = () => updateFormatState();
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, [updateFormatState]);

  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      setSavedSelection(sel.getRangeAt(0).cloneRange());
    }
  }, []);

  const restoreSelection = useCallback(() => {
    if (!savedSelection) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(savedSelection);
  }, [savedSelection]);

  const uploadImageToEditor = useCallback(
    async (file: File) => {
      if (!onUploadImage) return;
      if (!file.type.startsWith('image/')) {
        onUploadError?.(new Error('Please select an image file.'));
        return;
      }

      setUploadingImage(true);
      try {
        const result = await onUploadImage(file);
        if (!result?.url) return;

        editorRef.current?.focus();
        document.execCommand(
          'insertHTML',
          false,
          `<img src="${escapeHtml(result.url)}" alt="${escapeHtml(file.name || 'Image')}" style="max-width: 100%; height: auto; border-radius: 8px; margin: 12px 0;" />`
        );
        handleInput();
      } catch (error: unknown) {
        onUploadError?.(error);
      } finally {
        setUploadingImage(false);
      }
    },
    [handleInput, onUploadError, onUploadImage]
  );

  const insertLink = useCallback(() => {
    const normalizedUrl = normalizeLink(linkUrl);
    if (!normalizedUrl) return;
    restoreSelection();
    const text = linkText.trim() || normalizedUrl;
    document.execCommand(
      'insertHTML',
      false,
      `<a href="${escapeHtml(normalizedUrl)}" target="_blank" rel="noopener noreferrer" style="color:#0284c7;text-decoration:underline;">${escapeHtml(text)}</a>`
    );
    setIsLinkModalOpen(false);
    setLinkUrl('');
    setLinkText('');
    handleInput();
  }, [handleInput, linkText, linkUrl, restoreSelection]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        document.execCommand('insertHTML', false, '&nbsp;&nbsp;&nbsp;&nbsp;');
        handleInput();
      }
    },
    [handleInput]
  );

  const handlePaste = useCallback(
    async (e: React.ClipboardEvent<HTMLDivElement>) => {
      if (!onUploadImage) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (!item.type.startsWith('image/')) continue;
        e.preventDefault();
        const file = item.getAsFile();
        if (file) await uploadImageToEditor(file);
        return;
      }
    },
    [onUploadImage, uploadImageToEditor]
  );

  const editorClass = useMemo(
    () =>
      'rte-editor min-h-[300px] max-h-[500px] overflow-y-auto px-4 py-3 text-sm text-slate-900 focus:outline-none dark:text-slate-100 ' +
      '[&_h1]:mb-3 [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-bold ' +
      '[&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-xl [&_h2]:font-bold ' +
      '[&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold ' +
      '[&_p]:mb-2 [&_p]:leading-relaxed ' +
      '[&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 ' +
      '[&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-6 ' +
      '[&_li]:mb-1 ' +
      '[&_blockquote]:my-3 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-4 [&_blockquote]:border-sky-400 [&_blockquote]:bg-sky-50 [&_blockquote]:py-2 [&_blockquote]:pl-4 [&_blockquote]:italic dark:[&_blockquote]:bg-sky-900/20 ' +
      '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:p-3 dark:[&_pre]:bg-slate-700 ' +
      '[&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs dark:[&_code]:bg-slate-700 ' +
      '[&_a]:text-sky-600 [&_a]:underline dark:[&_a]:text-sky-400 ' +
      '[&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg ' +
      '[&_hr]:my-4 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-700',
    []
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/50">
        <ToolbarButton icon={Bold} title="Bold (Ctrl+B)" onClick={() => execCommand('bold')} active={formatState.bold} />
        <ToolbarButton icon={Italic} title="Italic (Ctrl+I)" onClick={() => execCommand('italic')} active={formatState.italic} />
        <ToolbarButton icon={Underline} title="Underline (Ctrl+U)" onClick={() => execCommand('underline')} active={formatState.underline} />
        <ToolbarButton icon={Strikethrough} title="Strikethrough" onClick={() => execCommand('strikeThrough')} active={formatState.strike} />

        <ToolbarDivider />

        <ToolbarButton icon={Heading1} title="Heading 1" onClick={() => execCommand('formatBlock', 'h1')} />
        <ToolbarButton icon={Heading2} title="Heading 2" onClick={() => execCommand('formatBlock', 'h2')} />
        <ToolbarButton icon={Heading3} title="Heading 3" onClick={() => execCommand('formatBlock', 'h3')} />
        <ToolbarButton icon={Type} title="Paragraph" onClick={() => execCommand('formatBlock', 'p')} />

        <ToolbarDivider />

        <ToolbarButton icon={List} title="Bullet List" onClick={() => execCommand('insertUnorderedList')} active={formatState.unorderedList} />
        <ToolbarButton icon={ListOrdered} title="Numbered List" onClick={() => execCommand('insertOrderedList')} active={formatState.orderedList} />

        <ToolbarDivider />

        <ToolbarButton icon={AlignLeft} title="Align Left" onClick={() => execCommand('justifyLeft')} active={formatState.justifyLeft} />
        <ToolbarButton icon={AlignCenter} title="Align Center" onClick={() => execCommand('justifyCenter')} active={formatState.justifyCenter} />
        <ToolbarButton icon={AlignRight} title="Align Right" onClick={() => execCommand('justifyRight')} active={formatState.justifyRight} />

        <ToolbarDivider />

        <ToolbarButton icon={Quote} title="Blockquote" onClick={() => execCommand('formatBlock', 'blockquote')} />
        <ToolbarButton
          icon={Code}
          title="Code Block"
          onClick={() => {
            const selected = escapeHtml(window.getSelection()?.toString() || 'code here');
            editorRef.current?.focus();
            document.execCommand(
              'insertHTML',
              false,
              `<pre><code>${selected}</code></pre>`
            );
            handleInput();
          }}
        />
        <ToolbarButton icon={Minus} title="Horizontal Rule" onClick={() => execCommand('insertHorizontalRule')} />

        <ToolbarDivider />

        <ToolbarButton
          icon={uploadingImage ? Loader2 : ImageIcon}
          title={uploadingImage ? 'Uploading image...' : 'Upload image'}
          onClick={() => {
            if (uploadingImage) return;
            fileInputRef.current?.click();
          }}
          disabled={uploadingImage}
        />
        <ToolbarButton
          icon={LinkIcon}
          title="Insert Link"
          onClick={() => {
            saveSelection();
            setLinkText(window.getSelection()?.toString() || '');
            setIsLinkModalOpen(true);
          }}
        />

        <ToolbarDivider />

        <label
          title="Text Color"
          className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-all hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
        >
          <Palette className="h-4 w-4" aria-hidden="true" />
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={(e) => execCommand('foreColor', e.target.value)}
            defaultValue="#111827"
          />
        </label>
        <label
          title="Highlight Color"
          className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-all hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
        >
          <Highlighter className="h-4 w-4" aria-hidden="true" />
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={(e) => execCommand('hiliteColor', e.target.value)}
            defaultValue="#fef08a"
          />
        </label>

        <ToolbarDivider />

        <ToolbarButton icon={Undo2} title="Undo (Ctrl+Z)" onClick={() => execCommand('undo')} />
        <ToolbarButton icon={Redo2} title="Redo (Ctrl+Y)" onClick={() => execCommand('redo')} />
        <ToolbarButton icon={RemoveFormatting} title="Clear Formatting" onClick={() => execCommand('removeFormat')} />
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        className={editorClass}
        data-placeholder={placeholder}
      />

      <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
        Tip: Click image icon to upload to ImageKit, or paste images directly from clipboard.
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.currentTarget.value = '';
          if (file) await uploadImageToEditor(file);
        }}
      />

      {isLinkModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-slate-700">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Insert Link</h3>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">URL</label>
                <input
                  type="url"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  placeholder="https://example.com"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Display text (optional)</label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  placeholder="Link text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                className="rounded-lg bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600 dark:hover:bg-slate-600"
                onClick={() => {
                  setIsLinkModalOpen(false);
                  setLinkUrl('');
                  setLinkText('');
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
                onClick={insertLink}
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
