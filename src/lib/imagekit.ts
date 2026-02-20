export type ImageKitUploadResult = {
  fileId: string;
  url: string;
  name: string;
  fileType: string;
};

const IMAGEKIT_UPLOAD_API = 'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_DELETE_API_BASE = 'https://api.imagekit.io/v1/files';

function getImageKitPrivateKey(): string {
  const key = String(import.meta.env.VITE_IMAGEKIT_PRIVATE_KEY ?? '').trim();
  if (!key) {
    throw new Error('Missing VITE_IMAGEKIT_PRIVATE_KEY in .env.local');
  }
  return key;
}

function imageKitAuthHeader(): string {
  // ImageKit REST API uses private key as the Basic auth username.
  return `Basic ${btoa(`${getImageKitPrivateKey()}:`)}`;
}

function normalizeFileName(name: string): string {
  const base = String(name ?? '').trim();
  if (!base) return `upload-${Date.now()}`;
  return base.replace(/\s+/g, '-');
}

export async function uploadFileToImageKit(
  file: File,
  options?: {
    folder?: string;
    tags?: string[];
  }
): Promise<ImageKitUploadResult> {
  const form = new FormData();
  form.append('file', file);
  form.append('fileName', normalizeFileName(file.name));

  const folder = String(options?.folder ?? '').trim();
  if (folder) form.append('folder', folder);

  const tags = (options?.tags ?? []).map((t) => String(t).trim()).filter(Boolean);
  if (tags.length > 0) form.append('tags', tags.join(','));

  const res = await fetch(IMAGEKIT_UPLOAD_API, {
    method: 'POST',
    headers: { Authorization: imageKitAuthHeader() },
    body: form,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String(payload?.message ?? payload?.error ?? 'ImageKit upload failed.'));
  }

  const fileId = String(payload?.fileId ?? '').trim();
  const url = String(payload?.url ?? '').trim();
  if (!fileId || !url) {
    throw new Error('ImageKit upload succeeded but response is missing fileId/url.');
  }

  return {
    fileId,
    url,
    name: String(payload?.name ?? ''),
    fileType: String(payload?.fileType ?? ''),
  };
}

export async function deleteImageKitFile(fileId: string): Promise<void> {
  const id = String(fileId ?? '').trim();
  if (!id) return;

  const res = await fetch(`${IMAGEKIT_DELETE_API_BASE}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: imageKitAuthHeader() },
  });

  if (res.ok) return;

  const payload = await res.json().catch(() => ({}));
  const code = Number(payload?.code ?? 0);
  const message = String(payload?.message ?? payload?.error ?? 'ImageKit delete failed.');

  // Ignore "file not found" so cleanup remains idempotent.
  if (res.status === 404 || code === 404 || code === 4004) return;

  throw new Error(message);
}
