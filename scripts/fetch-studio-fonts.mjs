#!/usr/bin/env node
// Downloads the curated DESIGNER Studio font pack as compact WOFF2 files into
// apps/editor/public/fonts/ and writes apps/editor/src/fonts/studio-fonts.json.
// All bundled families are free for commercial use (Fontshare ITF FFL / SIL OFL).
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'apps/editor/public/fonts');
const MANIFEST = join(ROOT, 'apps/editor/src/fonts/studio-fonts.json');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * @typedef {{
 *   family: string;
 *   category: 'sans' | 'serif' | 'display' | 'hand' | 'mono';
 *   source: 'fontshare' | 'google';
 *   slug?: string;
 *   query?: string;
 *   weights: number[];
 *   italic: boolean;
 *   foundry: string;
 *   tag: string;
 * }} Spec
 */

/** @type {Spec[]} */
const SPECS = [
  // ---- Fontshare (ITF Free Font License, commercial-safe, NOT on Google Fonts) ----
  { family: 'Satoshi', category: 'sans', source: 'fontshare', slug: 'satoshi@1,2', weights: [300, 400, 500, 700, 900], italic: true, foundry: 'Fontshare', tag: 'Swiss neo-grotesk' },
  { family: 'Clash Display', category: 'display', source: 'fontshare', slug: 'clash-display@1', weights: [200, 300, 400, 500, 600, 700], italic: false, foundry: 'Fontshare', tag: 'Editorial display' },
  { family: 'Clash Grotesk', category: 'sans', source: 'fontshare', slug: 'clash-grotesk@1', weights: [200, 300, 400, 500, 600, 700], italic: false, foundry: 'Fontshare', tag: 'Architectural sans' },
  { family: 'Cabinet Grotesk', category: 'display', source: 'fontshare', slug: 'cabinet-grotesk@1', weights: [100, 200, 300, 400, 500, 700, 800, 900], italic: false, foundry: 'Fontshare', tag: 'Poster grotesk' },
  { family: 'General Sans', category: 'sans', source: 'fontshare', slug: 'general-sans@1,2', weights: [200, 300, 400, 500, 600, 700], italic: true, foundry: 'Fontshare', tag: 'Clean studio sans' },
  { family: 'Switzer', category: 'sans', source: 'fontshare', slug: 'switzer@1,2', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: true, foundry: 'Fontshare', tag: 'Classic neo-grotesk' },
  { family: 'Boska', category: 'serif', source: 'fontshare', slug: 'boska@1,2', weights: [200, 300, 400, 500, 700, 900], italic: true, foundry: 'Fontshare', tag: 'Luxury fashion serif' },
  { family: 'Zodiak', category: 'serif', source: 'fontshare', slug: 'zodiak@1,2', weights: [100, 300, 400, 700, 800, 900], italic: true, foundry: 'Fontshare', tag: 'Sharp editorial serif' },
  { family: 'Sentient', category: 'serif', source: 'fontshare', slug: 'sentient@1,2', weights: [200, 300, 400, 500, 700], italic: true, foundry: 'Fontshare', tag: 'Calligraphic serif' },
  { family: 'Melodrama', category: 'display', source: 'fontshare', slug: 'melodrama@1', weights: [300, 400, 500, 600, 700], italic: false, foundry: 'Fontshare', tag: 'Dramatic serif' },
  { family: 'Tanker', category: 'display', source: 'fontshare', slug: 'tanker@400', weights: [400], italic: false, foundry: 'Fontshare', tag: 'Heavy condensed' },
  { family: 'Panchang', category: 'display', source: 'fontshare', slug: 'panchang@1', weights: [200, 300, 400, 500, 600, 700, 800], italic: false, foundry: 'Fontshare', tag: 'Extended display' },
  { family: 'Gambetta', category: 'serif', source: 'fontshare', slug: 'gambetta@1,2', weights: [300, 400, 500, 600, 700], italic: true, foundry: 'Fontshare', tag: 'Literary serif' },
  { family: 'Telma', category: 'hand', source: 'fontshare', slug: 'telma@1', weights: [300, 400, 500, 700, 900], italic: false, foundry: 'Fontshare', tag: 'Brush script' },
  { family: 'Chillax', category: 'display', source: 'fontshare', slug: 'chillax@1', weights: [200, 300, 400, 500, 600, 700], italic: false, foundry: 'Fontshare', tag: 'Geometric rounded' },
  { family: 'Supreme', category: 'sans', source: 'fontshare', slug: 'supreme@1,2', weights: [100, 200, 300, 400, 500, 700, 800], italic: true, foundry: 'Fontshare', tag: 'Geometric Futura-style' },
  { family: 'Author', category: 'sans', source: 'fontshare', slug: 'author@1,2', weights: [200, 300, 400, 500, 600, 700], italic: true, foundry: 'Fontshare', tag: 'Editorial grotesque' },
  { family: 'Expose', category: 'display', source: 'fontshare', slug: 'expose@400,500,700,900', weights: [400, 500, 700, 900], italic: false, foundry: 'Fontshare', tag: 'Impact poster' },
  { family: 'Ranade', category: 'sans', source: 'fontshare', slug: 'ranade@1,2', weights: [100, 300, 400, 500, 700], italic: true, foundry: 'Fontshare', tag: 'Humanist sans' },
  { family: 'Erode', category: 'serif', source: 'fontshare', slug: 'erode@1,2', weights: [300, 400, 500, 600, 700], italic: true, foundry: 'Fontshare', tag: 'Warm book serif' },
  { family: 'Array', category: 'display', source: 'fontshare', slug: 'array@400,700', weights: [400, 700], italic: false, foundry: 'Fontshare', tag: 'Dot-matrix display' },
  { family: 'Kola', category: 'display', source: 'fontshare', slug: 'kola@400', weights: [400], italic: false, foundry: 'Fontshare', tag: 'Retro poster' },

  // ---- Flagship Open-Source Studio Icons (SIL OFL, bundled offline) ----
  { family: 'Host Grotesk', category: 'sans', source: 'google', query: 'Host+Grotesk:ital,wght@0,300..800;1,300..800', weights: [300, 400, 500, 600, 700, 800], italic: true, foundry: 'Studio', tag: 'Default UI grotesk' },
  { family: 'Geist', category: 'sans', source: 'google', query: 'Geist:wght@100..900', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: false, foundry: 'Vercel', tag: 'Swiss technical sans' },
  { family: 'Geist Mono', category: 'mono', source: 'google', query: 'Geist+Mono:wght@100..900', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: false, foundry: 'Vercel', tag: 'Technical mono' },
  { family: 'Instrument Serif', category: 'serif', source: 'google', query: 'Instrument+Serif:ital@0;1', weights: [400], italic: true, foundry: 'Studio', tag: 'Condensed luxury serif' },
  { family: 'Instrument Sans', category: 'sans', source: 'google', query: 'Instrument+Sans:ital,wght@0,400..700;1,400..700', weights: [400, 500, 600, 700], italic: true, foundry: 'Studio', tag: 'Editorial sans' },
  { family: 'Bricolage Grotesque', category: 'display', source: 'google', query: 'Bricolage+Grotesque:wght@200..800', weights: [200, 300, 400, 500, 600, 700, 800], italic: false, foundry: 'Studio', tag: 'Expressive grotesk' },
  { family: 'Fraunces', category: 'serif', source: 'google', query: 'Fraunces:ital,wght@0,100..900;1,100..900', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: true, foundry: 'Studio', tag: 'Soft editorial serif' },
  { family: 'Syne', category: 'display', source: 'google', query: 'Syne:wght@400..800', weights: [400, 500, 600, 700, 800], italic: false, foundry: 'Studio', tag: 'Avant-garde display' },
  { family: 'Unbounded', category: 'display', source: 'google', query: 'Unbounded:wght@200..900', weights: [200, 300, 400, 500, 600, 700, 800, 900], italic: false, foundry: 'Studio', tag: 'Wide futuristic' },
  { family: 'Plus Jakarta Sans', category: 'sans', source: 'google', query: 'Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800', weights: [200, 300, 400, 500, 600, 700, 800], italic: true, foundry: 'Studio', tag: 'Geometric brand sans' },
  { family: 'Space Grotesk', category: 'sans', source: 'google', query: 'Space+Grotesk:wght@300..700', weights: [300, 400, 500, 600, 700], italic: false, foundry: 'Studio', tag: 'Tech studio sans' },
  { family: 'JetBrains Mono', category: 'mono', source: 'google', query: 'JetBrains+Mono:ital,wght@0,100..800;1,100..800', weights: [100, 200, 300, 400, 500, 600, 700, 800], italic: true, foundry: 'JetBrains', tag: 'Developer mono' },
  { family: 'Playfair Display', category: 'serif', source: 'google', query: 'Playfair+Display:ital,wght@0,400..900;1,400..900', weights: [400, 500, 600, 700, 800, 900], italic: true, foundry: 'Studio', tag: 'Classic editorial' },
  { family: 'Cormorant Garamond', category: 'serif', source: 'google', query: 'Cormorant+Garamond:ital,wght@0,300..700;1,300..700', weights: [300, 400, 500, 600, 700], italic: true, foundry: 'Studio', tag: 'Fine luxury serif' },
  { family: 'Bebas Neue', category: 'display', source: 'google', query: 'Bebas+Neue', weights: [400], italic: false, foundry: 'Studio', tag: 'All-caps poster' },
  { family: 'DM Sans', category: 'sans', source: 'google', query: 'DM+Sans:ital,wght@0,100..900;1,100..900', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: true, foundry: 'Studio', tag: 'Clean geometric' },
  { family: 'DM Serif Display', category: 'serif', source: 'google', query: 'DM+Serif+Display:ital@0;1', weights: [400], italic: true, foundry: 'Studio', tag: 'Display serif' },
  { family: 'Outfit', category: 'sans', source: 'google', query: 'Outfit:wght@100..900', weights: [100, 200, 300, 400, 500, 600, 700, 800, 900], italic: false, foundry: 'Studio', tag: 'Modern geometric' },
];

function safeSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function parseFaces(css, source, expectedFamily) {
  const blocks = [...css.matchAll(/(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{([^}]+)\}/g)];
  const wantFamily = expectedFamily.toLowerCase();
  const faces = [];
  for (const [, comment, body] of blocks) {
    // Only keep @font-face blocks whose declared font-family matches the requested family
    // (Fontshare CSS responses occasionally include paired companion families).
    const famMatch = body.match(/font-family:\s*['"]?([^;'"]+)['"]?\s*;/i);
    if (famMatch && famMatch[1].trim().toLowerCase() !== wantFamily) continue;
    // For Google Fonts, keep latin and latin-ext subsets to stay fast and compact offline.
    if (source === 'google' && comment && !/^(latin|latin-ext)$/i.test(comment.trim())) continue;
    const urlMatch = body.match(/url\((['"]?)([^'")]+?\.woff2)\1\)/);
    if (!urlMatch) continue;
    let url = urlMatch[2];
    if (url.startsWith('//')) url = 'https:' + url;
    const style = (body.match(/font-style:\s*([^;]+)/)?.[1] ?? 'normal').trim();
    const weight = (body.match(/font-weight:\s*([^;]+)/)?.[1] ?? '400').trim();
    const unicodeRange = body.match(/unicode-range:\s*([^;]+)/)?.[1]?.trim();
    faces.push({ url, style, weight, unicodeRange, subset: comment?.trim() || 'full' });
  }
  return faces;
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchBytes(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const entries = [];
  let totalBytes = 0;
  let totalFiles = 0;

  // Fetch CSS and download WOFF2 files in small parallel batches.
  const CONCURRENCY = 6;
  const results = new Array(SPECS.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const i = nextIdx++;
      if (i >= SPECS.length) break;
      const spec = SPECS[i];
      const cssUrl =
        spec.source === 'fontshare'
          ? `https://api.fontshare.com/v2/css?f[]=${spec.slug}&display=swap`
          : `https://fonts.googleapis.com/css2?family=${spec.query}&display=swap`;
      try {
        const css = await fetchText(cssUrl);
        const faces = parseFaces(css, spec.source, spec.family);
        if (!faces.length) throw new Error('No WOFF2 faces parsed');

        const base = safeSlug(spec.family);
        const savedFaces = [];
        for (let k = 0; k < faces.length; k++) {
          const f = faces[k];
          const bytes = await fetchBytes(f.url);
          const suffix = `${f.style === 'italic' ? 'italic' : 'normal'}-${f.weight.replace(/\s+/g, '-')}-${f.subset.replace(/[^a-z0-9-]+/gi, '')}`;
          const fileName = `${base}-${suffix}.woff2`;
          await writeFile(join(OUT_DIR, fileName), bytes);
          totalBytes += bytes.length;
          totalFiles++;
          savedFaces.push({
            file: `fonts/${fileName}`,
            weight: f.weight,
            style: f.style,
            ...(f.unicodeRange ? { unicodeRange: f.unicodeRange } : {}),
          });
        }

        const hasItalic = savedFaces.some((f) => f.style === 'italic');
        results[i] = {
          family: spec.family,
          category: spec.category,
          weights: spec.weights,
          italic: spec.italic && hasItalic,
          foundry: spec.foundry,
          tag: spec.tag,
          faces: savedFaces,
        };
        process.stdout.write(`✓ ${spec.family} (${savedFaces.length} woff2)\n`);
      } catch (err) {
        process.stderr.write(`✗ ${spec.family}: ${err.message}\n`);
        results[i] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  for (const r of results) {
    if (r) entries.push(r);
  }

  await writeFile(MANIFEST, JSON.stringify(entries, null, 2) + '\n', 'utf8');
  console.log(`\nDone: ${entries.length}/${SPECS.length} families, ${totalFiles} WOFF2 files, ${(totalBytes / (1024 * 1024)).toFixed(2)} MB total.`);
  if (entries.length < SPECS.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
