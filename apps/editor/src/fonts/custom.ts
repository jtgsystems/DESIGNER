import { db } from '../io/db';
import { registerDynamicFont, unregisterDynamicFont } from './fonts';

// User supplied fonts: stored in IndexedDB and registered with FontFace + the
// live font registry so the canvas, measuring, font picker, brand kit and SVG/
// PNG/PDF exports all render them offline with full fidelity.

interface CustomFont {
  family: string;
  bytes: Uint8Array;
  mime?: string;
}

const FONT_MIME: Record<string, { mime: string; format: string }> = {
  woff2: { mime: 'font/woff2', format: 'woff2' },
  woff: { mime: 'font/woff', format: 'woff' },
  otf: { mime: 'font/otf', format: 'opentype' },
  ttf: { mime: 'font/ttf', format: 'truetype' },
};

function detectFontType(nameOrMime: string, bytes: Uint8Array): { mime: string; format: string } {
  // Check WOFF2 / WOFF / OTF magic headers first so legacy stored fonts work too.
  if (bytes.length >= 4) {
    const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (tag === 'wOF2') return FONT_MIME.woff2;
    if (tag === 'wOFF') return FONT_MIME.woff;
    if (tag === 'OTTO') return FONT_MIME.otf;
  }
  const ext = nameOrMime.toLowerCase().match(/\.(woff2|woff|otf|ttf)$/)?.[1];
  if (ext && FONT_MIME[ext]) return FONT_MIME[ext];
  if (nameOrMime.includes('woff2')) return FONT_MIME.woff2;
  if (nameOrMime.includes('woff')) return FONT_MIME.woff;
  if (nameOrMime.includes('otf') || nameOrMime.includes('opentype')) return FONT_MIME.otf;
  return FONT_MIME.ttf;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

let registered = false;

export async function registerCustomFonts() {
  if (registered) return;
  registered = true;
  const all = await db.all<CustomFont>('settings');
  for (const { key, value } of all) {
    if (!key.startsWith('font:')) continue;
    await registerFace(value.family, value.bytes, value.mime);
  }
}

async function registerFace(family: string, bytes: Uint8Array, mimeHint?: string) {
  const { mime, format } = detectFontType(mimeHint ?? '', bytes);
  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined' && document.fonts) {
    const face = new FontFace(family, bytes as unknown as ArrayBuffer, { weight: '100 900' });
    await face.load();
    document.fonts.add(face);
  }
  let cachedCss: string | null = null;
  registerDynamicFont(
    {
      family,
      category: 'sans',
      weights: [400, 500, 600, 700],
      italic: false,
      source: 'custom',
      foundry: 'Custom',
      tag: 'Uploaded font',
    },
    async () => {
      if (!cachedCss) {
        const b64 = bytesToBase64(bytes);
        cachedCss = `@font-face { font-family: '${family.replace(/'/g, "\\'")}'; src: url('data:${mime};base64,${b64}') format('${format}'); font-weight: 100 900; font-style: normal; }`;
      }
      return cachedCss;
    },
  );
}

export async function addCustomFont(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const family = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]+/g, ' ').trim();
  const { mime } = detectFontType(file.name, bytes);
  await registerFace(family, bytes, mime);
  await db.set('settings', `font:${family}`, { family, bytes, mime });
  return family;
}

export async function removeCustomFont(family: string) {
  await db.del('settings', `font:${family}`);
  unregisterDynamicFont(family);
}

export async function listCustomFonts() {
  const all = await db.all<CustomFont>('settings');
  return all.filter((r) => r.key.startsWith('font:')).map((r) => r.value.family);
}
