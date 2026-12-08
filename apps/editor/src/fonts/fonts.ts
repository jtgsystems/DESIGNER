import googleList from './google-fonts.json';
import studioList from './studio-fonts.json';

export type FontCategory = 'sans' | 'serif' | 'display' | 'hand' | 'mono';
export type FontSource = 'studio' | 'google' | 'custom';

export interface BundledFace {
  file: string;
  weight: string;
  style: string;
  unicodeRange?: string;
}

export interface FontInfo {
  family: string;
  category: FontCategory;
  weights: number[];
  italic: boolean;
  source: FontSource;
  foundry?: string;
  tag?: string;
  faces?: BundledFace[];
}

interface RawStudioFont {
  family: string;
  category: FontCategory;
  weights: number[];
  italic: boolean;
  foundry: string;
  tag: string;
  faces: BundledFace[];
}

export const STUDIO_FONTS: FontInfo[] = (studioList as RawStudioFont[]).map((f) => ({
  family: f.family,
  category: f.category,
  weights: f.weights,
  italic: f.italic,
  source: 'studio' as const,
  foundry: f.foundry,
  tag: f.tag,
  faces: f.faces,
}));

const studioNames = new Set(STUDIO_FONTS.map((f) => f.family));

const GOOGLE_FONTS: FontInfo[] = (googleList as [string, FontCategory, number[], number][])
  .filter(([family]) => !studioNames.has(family))
  .map(([family, category, weights, italic]) => ({
    family,
    category,
    weights,
    italic: !!italic,
    source: 'google' as const,
  }));

// Curated offline Studio fonts come first so the best display, editorial and
// neo-grotesk families are immediately reachable without scrolling past thousands
// of Google Fonts entries.
export const FONTS: FontInfo[] = [...STUDIO_FONTS, ...GOOGLE_FONTS];

const byFamily = new Map<string, FontInfo>(FONTS.map((f) => [f.family, f]));
const dynamicCssProviders = new Map<string, () => Promise<string>>();

export function fontInfo(family: string): FontInfo | undefined {
  return byFamily.get(family);
}

// Weight names as they appear in the type menu.
export const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin',
  200: 'Extra light',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'Extra bold',
  900: 'Black',
};

export function nearestWeight(family: string, weight: number) {
  const info = byFamily.get(family);
  if (!info || !info.weights.length) return weight;
  return info.weights.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), info.weights[0]);
}

export function searchFonts(query: string, category: FontCategory | 'all' | 'studio' | 'custom' = 'all'): FontInfo[] {
  const ql = query.trim().toLowerCase();
  return FONTS.filter((f) => {
    if (category === 'studio' && f.source !== 'studio') return false;
    if (category === 'custom' && f.source !== 'custom') return false;
    if (category !== 'all' && category !== 'studio' && category !== 'custom' && f.category !== category) return false;
    if (!ql) return true;
    if (f.family.toLowerCase().includes(ql)) return true;
    if (f.foundry?.toLowerCase().includes(ql)) return true;
    if (f.tag?.toLowerCase().includes(ql)) return true;
    return false;
  });
}

function baseUrl() {
  const b = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  return b.endsWith('/') ? b : `${b}/`;
}

function googleCssUrl(family: string) {
  const info = byFamily.get(family);
  const weights = info?.weights.length ? info.weights : [400, 700];
  const axes = info?.italic
    ? `ital,wght@${[...weights.map((w) => `0,${w}`), ...weights.map((w) => `1,${w}`)].join(';')}`
    : `wght@${weights.join(';')}`;
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:${axes}&display=swap`;
}

function bundledFaceCss(info: FontInfo): string {
  const prefix = baseUrl();
  return (info.faces ?? [])
    .map((face) => {
      const range = face.unicodeRange ? ` unicode-range: ${face.unicodeRange};` : '';
      return `@font-face { font-family: '${info.family.replace(/'/g, "\\'")}'; src: url('${prefix}${face.file}') format('woff2'); font-weight: ${face.weight}; font-style: ${face.style}; font-display: swap;${range} }`;
    })
    .join('\n');
}

const injectedBundled = new Set<string>();
function injectBundledFont(info: FontInfo) {
  if (injectedBundled.has(info.family) || typeof document === 'undefined') return;
  injectedBundled.add(info.family);
  const style = document.createElement('style');
  style.dataset.bundledFont = info.family;
  style.textContent = bundledFaceCss(info);
  document.head.appendChild(style);
}

const requested = new Map<string, Promise<void>>();
let version = 0;
const listeners = new Set<() => void>();

export function fontsVersion() {
  return version;
}

export function onFontsChange(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function bumpFonts() {
  version++;
  listeners.forEach((l) => l());
}

// Register a user-uploaded custom font into the live catalog and export embedder.
export function registerDynamicFont(info: FontInfo, cssProvider: () => Promise<string>) {
  const existingIdx = FONTS.findIndex((f) => f.family === info.family);
  if (existingIdx >= 0) FONTS.splice(existingIdx, 1);
  FONTS.unshift(info);
  byFamily.set(info.family, info);
  dynamicCssProviders.set(info.family, cssProvider);
  sheets.delete(info.family);
  requested.delete(info.family);
  bumpFonts();
}

export function unregisterDynamicFont(family: string) {
  const idx = FONTS.findIndex((f) => f.family === family && f.source === 'custom');
  if (idx >= 0) FONTS.splice(idx, 1);
  if (byFamily.get(family)?.source === 'custom') byFamily.delete(family);
  dynamicCssProviders.delete(family);
  sheets.delete(family);
  requested.delete(family);
  bumpFonts();
}

// Load a family (from bundled offline WOFF2, custom IndexedDB face, or Google Fonts).
// Resolves once the requested face is usable for measuring, so text layout can re-run.
export function ensureFont(family: string, weight = 400, italic = false): Promise<void> {
  const info = byFamily.get(family);
  if (!info) return Promise.resolve();

  if (info.source === 'custom') {
    return Promise.resolve();
  }

  let p = requested.get(family);
  if (!p) {
    if (info.source === 'studio') {
      injectBundledFont(info);
      p = Promise.resolve();
    } else {
      p = new Promise<void>((resolve) => {
        if (typeof document === 'undefined') return resolve();
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = googleCssUrl(family);
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
      });
    }
    requested.set(family, p);
  }
  return p.then(async () => {
    if (typeof document === 'undefined' || !document.fonts) return;
    const spec = `${italic ? 'italic ' : ''}${weight} 32px "${family}"`;
    if (document.fonts.check(spec)) return;
    try {
      await document.fonts.load(spec);
    } catch {
      /* offline: fall back silently */
    }
    bumpFonts();
  });
}

export function preloadFonts(families: Iterable<string>) {
  return Promise.all([...new Set(families)].map((f) => ensureFont(f)));
}

// Preview fonts in the font menu without loading every weight for remote Google
// families; bundled Studio and custom fonts are local and instant.
const previewed = new Set<string>();
export function previewFont(family: string, sampleText?: string) {
  if (typeof document === 'undefined') return;
  const info = byFamily.get(family);
  if (!info) return;
  if (info.source === 'custom') return;
  if (info.source === 'studio') {
    if (previewed.has(family)) return;
    previewed.add(family);
    injectBundledFont(info);
    return;
  }
  const chars = [...new Set(`${family}${sampleText ?? ''}`)].sort().join('').slice(0, 140);
  const key = `${family}\0${chars}`;
  if (previewed.has(key)) return;
  previewed.add(key);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&text=${encodeURIComponent(chars)}&display=swap`;
  document.head.appendChild(link);
}

// ---------- export embedding ----------
const sheets = new Map<string, Promise<string>>();
const files = new Map<string, Promise<string>>();

async function toDataUrl(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const blob = await res.blob();
  return await new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });
}

function unicodeRanges(face: string): [number, number][] {
  const m = face.match(/unicode-range:([^;]+);/);
  if (!m) return [[0, 0x10ffff]];
  return m[1].split(',').map((r) => {
    const [a, b] = r.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)] as [number, number];
  });
}

function rangeMatchesText(unicodeRange: string | undefined, used: number[]): boolean {
  if (!unicodeRange) return true;
  const ranges = unicodeRanges(`unicode-range:${unicodeRange};`);
  const has = (cp: number) => ranges.some(([a, b]) => cp >= a && cp <= b);
  return has(0x41) || used.some(has);
}

// CSS with @font-face rules whose sources are inlined as data URLs, so an SVG
// drawn into a canvas (which cannot fetch) still has its fonts. Works for:
//   1. User-uploaded custom fonts (from IndexedDB bytes)
//   2. Bundled offline Studio WOFF2 fonts (from ./fonts/)
//   3. Remote Google Fonts (split by script, Latin always kept)
export async function embeddedFontCss(family: string, text = ''): Promise<string> {
  const customProvider = dynamicCssProviders.get(family);
  if (customProvider) {
    try {
      return await customProvider();
    } catch {
      return '';
    }
  }
  const info = byFamily.get(family);
  if (!info) return '';

  const used = [...new Set([...text].map((c) => c.codePointAt(0)!))];

  if (info.source === 'studio' && info.faces?.length) {
    try {
      const prefix = baseUrl();
      const kept = info.faces.filter((face) => rangeMatchesText(face.unicodeRange, used));
      const out = await Promise.all(
        kept.map(async (face) => {
          const url = `${prefix}${face.file}`;
          let data = files.get(url);
          if (!data) {
            data = toDataUrl(url);
            data.catch(() => files.delete(url));
            files.set(url, data);
          }
          const range = face.unicodeRange ? ` unicode-range: ${face.unicodeRange};` : '';
          return `@font-face { font-family: '${info.family.replace(/'/g, "\\'")}'; src: url('${await data}') format('woff2'); font-weight: ${face.weight}; font-style: ${face.style};${range} }`;
        }),
      );
      return out.join('\n');
    } catch {
      return '';
    }
  }

  try {
    let sheet = sheets.get(family);
    if (!sheet) {
      sheet = fetch(googleCssUrl(family)).then((r) => r.text());
      sheet.catch(() => sheets.delete(family));
      sheets.set(family, sheet);
    }
    const faces = (await sheet).match(/@font-face\s*{[^}]*}/g) ?? [];
    const kept = faces.filter((f) => {
      const ranges = unicodeRanges(f);
      const has = (cp: number) => ranges.some(([a, b]) => cp >= a && cp <= b);
      return has(0x41) || used.some(has);
    });
    const out = await Promise.all(
      kept.map(async (f) => {
        const url = f.match(/url\((https:[^)]+)\)/)?.[1];
        if (!url) return f;
        let data = files.get(url);
        if (!data) {
          data = toDataUrl(url);
          data.catch(() => files.delete(url));
          files.set(url, data);
        }
        return f.split(url).join(await data);
      }),
    );
    return out.join('\n');
  } catch {
    return '';
  }
}
