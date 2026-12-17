import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DATA_IMG_RE = /src=(["'])(data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([A-Za-z0-9+/=]+))\1/gi;

// Extract base64 images >= 16 KB to Supabase Storage (or local uploads/ in dev)
const EXTRACT_THRESHOLD_BYTES = 16 * 1024;

const EXT_MAP: Record<string, { ext: string; mime: string }> = {
  png: { ext: 'png', mime: 'image/png' },
  jpeg: { ext: 'jpg', mime: 'image/jpeg' },
  jpg: { ext: 'jpg', mime: 'image/jpeg' },
  webp: { ext: 'webp', mime: 'image/webp' },
  gif: { ext: 'gif', mime: 'image/gif' },
  'svg+xml': { ext: 'svg', mime: 'image/svg+xml' },
  pdf: { ext: 'pdf', mime: 'application/pdf' },
};

async function uploadToSupabaseStorage(
  buffer: Buffer,
  filename: string,
  contentType: string,
): Promise<string | null> {
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'sat-media';

  if (!supabaseUrl || !serviceKey) return null;

  const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${bucket}/${filename}`;
  const res = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      'Content-Type': contentType,
      'x-upsert': 'true',
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${filename}`;
}

export async function storeMediaBuffer(
  buffer: Buffer,
  ext: string,
  contentType: string,
): Promise<{ url: string; storage: 'supabase' | 'local' | 'inline' }> {
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const filename = `${hash}.${safeExt}`;

  const supabasePublicUrl = await uploadToSupabaseStorage(buffer, filename, contentType);
  if (supabasePublicUrl) {
    return { url: supabasePublicUrl, storage: 'supabase' };
  }

  // Try local filesystem in dev; gracefully fall back to inline data URI on read-only serverless FS (e.g. Vercel)
  try {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const targetPath = path.join(UPLOADS_DIR, filename);
    try {
      await fs.access(targetPath);
    } catch {
      await fs.writeFile(targetPath, buffer);
    }
    return { url: `/api/uploads/${filename}`, storage: 'local' };
  } catch {
    return {
      url: `data:${contentType};base64,${buffer.toString('base64')}`,
      storage: 'inline',
    };
  }
}

export async function extractBase64Images(html: string): Promise<string> {
  if (!html || !html.includes('data:image/')) return html;

  const matches = [...html.matchAll(DATA_IMG_RE)];
  if (!matches.length) return html;

  let result = html;
  for (const m of matches) {
    const fullMatch = m[0];
    const quote = m[1];
    const mimeSub = m[3].toLowerCase();
    const b64 = m[4];
    const buffer = Buffer.from(b64, 'base64');

    if (buffer.byteLength < EXTRACT_THRESHOLD_BYTES) {
      continue;
    }

    const meta = EXT_MAP[mimeSub] || { ext: 'png', mime: 'image/png' };
    const { url } = await storeMediaBuffer(buffer, meta.ext, meta.mime);
    result = result.replace(fullMatch, `src=${quote}${url}${quote}`);
  }

  return result;
}

export function getUploadsDir(): string {
  return UPLOADS_DIR;
}
