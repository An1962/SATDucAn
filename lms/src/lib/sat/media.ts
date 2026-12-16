import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DATA_IMG_RE = /src=(["'])(data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([A-Za-z0-9+/=]+))\1/gi;

// Extract base64 images >= 16 KB to local uploads/ directory to avoid bloating the DB
const EXTRACT_THRESHOLD_BYTES = 16 * 1024;

const EXT_MAP: Record<string, string> = {
  png: 'png',
  jpeg: 'jpg',
  jpg: 'jpg',
  webp: 'webp',
  gif: 'gif',
  'svg+xml': 'svg',
};

export async function extractBase64Images(html: string): Promise<string> {
  if (!html || !html.includes('data:image/')) return html;

  const matches = [...html.matchAll(DATA_IMG_RE)];
  if (!matches.length) return html;

  let result = html;
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  for (const m of matches) {
    const fullMatch = m[0];
    const quote = m[1];
    const mimeSub = m[3].toLowerCase();
    const b64 = m[4];
    const buffer = Buffer.from(b64, 'base64');

    if (buffer.byteLength < EXTRACT_THRESHOLD_BYTES) {
      continue;
    }

    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
    const ext = EXT_MAP[mimeSub] || 'png';
    const filename = `${hash}.${ext}`;
    const targetPath = path.join(UPLOADS_DIR, filename);

    try {
      await fs.access(targetPath);
    } catch {
      await fs.writeFile(targetPath, buffer);
    }

    result = result.replace(fullMatch, `src=${quote}/api/uploads/${filename}${quote}`);
  }

  return result;
}

export function getUploadsDir(): string {
  return UPLOADS_DIR;
}
