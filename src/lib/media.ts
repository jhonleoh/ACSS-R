export type ImageAssetRef = {
  file_id: string;
  url: string;
};

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

function asUrl(input: string): URL | null {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  try {
    return new URL(raw);
  } catch {
    // Common user input is youtube.com/... without protocol.
    try {
      return new URL(`https://${raw}`);
    } catch {
      return null;
    }
  }
}

export function extractYouTubeVideoId(input: string): string | null {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  if (YOUTUBE_ID_RE.test(raw)) return raw;

  const parsed = asUrl(raw);
  if (!parsed) return null;

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    return YOUTUBE_ID_RE.test(id) ? id : null;
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const watchId = parsed.searchParams.get('v') ?? '';
    if (YOUTUBE_ID_RE.test(watchId)) return watchId;

    const parts = parsed.pathname.split('/').filter(Boolean);
    const embedIndex = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (embedIndex >= 0) {
      const id = parts[embedIndex + 1] ?? '';
      return YOUTUBE_ID_RE.test(id) ? id : null;
    }
  }

  return null;
}

export function getYouTubeEmbedUrl(input: string | undefined): string | null {
  const id = extractYouTubeVideoId(String(input ?? '').trim());
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function extractMarkdownImageUrls(markdown: string): string[] {
  const text = String(markdown ?? '');
  const urls = new Set<string>();

  const markdownImg = /!\[[^\]]*]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const match of text.matchAll(markdownImg)) {
    const url = (match[1] ?? '').trim();
    if (url) urls.add(url);
  }

  const htmlImg = /<img[^>]*src=["']([^"']+)["'][^>]*>/gi;
  for (const match of text.matchAll(htmlImg)) {
    const url = (match[1] ?? '').trim();
    if (url) urls.add(url);
  }

  return Array.from(urls);
}

export function filterContentImageAssets(contentText: string, assets: ImageAssetRef[] | undefined): ImageAssetRef[] {
  const urls = new Set(extractMarkdownImageUrls(contentText));
  const list = Array.isArray(assets) ? assets : [];
  const byFileId = new Set<string>();
  const kept: ImageAssetRef[] = [];

  for (const asset of list) {
    const fileId = String(asset?.file_id ?? '').trim();
    const url = String(asset?.url ?? '').trim();
    if (!fileId || !url) continue;
    if (!urls.has(url)) continue;
    if (byFileId.has(fileId)) continue;
    byFileId.add(fileId);
    kept.push({ file_id: fileId, url });
  }

  return kept;
}

export function collectLearningOutcomeAssetIds(lo: {
  video_file_id?: string;
  content_images?: Array<{ file_id: string; url: string }>;
}): string[] {
  const ids = new Set<string>();
  if (lo.video_file_id) ids.add(String(lo.video_file_id).trim());
  for (const asset of lo.content_images ?? []) {
    const id = String(asset?.file_id ?? '').trim();
    if (id) ids.add(id);
  }
  return Array.from(ids);
}
