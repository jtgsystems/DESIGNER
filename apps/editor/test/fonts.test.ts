import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FONTS,
  STUDIO_FONTS,
  embeddedFontCss,
  fontInfo,
  nearestWeight,
  registerDynamicFont,
  searchFonts,
  unregisterDynamicFont,
} from '../src/fonts/fonts';
import { FONT_PAIRS } from '../src/tools/restyle';
import { COMBOS } from '../src/panels/TextPanel';

const EDITOR_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = join(EDITOR_ROOT, 'public');

describe('DESIGNER Studio font pack & registry', () => {
  it('bundles all 40 curated Studio fonts with real WOFF2 files on disk', () => {
    expect(STUDIO_FONTS.length).toBe(40);
    for (const font of STUDIO_FONTS) {
      expect(font.source).toBe('studio');
      expect(font.faces?.length ?? 0).toBeGreaterThan(0);
      for (const face of font.faces!) {
        const diskPath = join(PUBLIC_DIR, face.file);
        expect(existsSync(diskPath), `missing bundled font file: ${face.file}`).toBe(true);
        const bytes = readFileSync(diskPath);
        expect(bytes.length).toBeGreaterThan(1000);
        // Verify genuine WOFF2 magic header ("wOF2").
        expect(bytes.subarray(0, 4).toString('ascii')).toBe('wOF2');
      }
    }
  });

  it('places Studio fonts first and deduplicates overlapping Google Fonts entries', () => {
    const names = FONTS.map((f) => f.family);
    const unique = new Set(names);
    expect(unique.size).toBe(names.length);

    // Studio fonts lead the catalog.
    expect(FONTS[0].family).toBe('Satoshi');
    expect(FONTS[0].source).toBe('studio');
    // Overlapping Google Fonts like Host Grotesk and Geist resolve to bundled studio source.
    expect(fontInfo('Host Grotesk')?.source).toBe('studio');
    expect(fontInfo('Geist')?.source).toBe('studio');
    expect(fontInfo('Instrument Serif')?.source).toBe('studio');
    // Non-bundled Google Fonts remain accessible.
    expect(fontInfo('Roboto')?.source).toBe('google');
  });

  it('searches fonts by family name, foundry, and style tag', () => {
    expect(searchFonts('satoshi').some((f) => f.family === 'Satoshi')).toBe(true);
    expect(searchFonts('fontshare').length).toBeGreaterThanOrEqual(20);
    expect(searchFonts('vercel').map((f) => f.family)).toEqual(expect.arrayContaining(['Geist', 'Geist Mono']));
    expect(searchFonts('luxury').some((f) => f.family === 'Boska')).toBe(true);
    expect(searchFonts('', 'studio').length).toBe(STUDIO_FONTS.length);
  });

  it('resolves nearest available weight accurately', () => {
    expect(nearestWeight('Satoshi', 600)).toBe(500);
    expect(nearestWeight('Satoshi', 800)).toBe(700);
    expect(nearestWeight('Tanker', 700)).toBe(400);
    expect(nearestWeight('NonExistentFontXYZ', 650)).toBe(650);
  });

  it('ensures every restyle FONT_PAIRS and TextPanel COMBOS family exists in the registry', () => {
    for (const pair of FONT_PAIRS) {
      expect(fontInfo(pair.heading), `missing pair heading font: ${pair.heading}`).toBeDefined();
      expect(fontInfo(pair.body), `missing pair body font: ${pair.body}`).toBeDefined();
    }
    for (const combo of COMBOS) {
      for (const el of combo.els) {
        if (el.fontFamily) {
          expect(fontInfo(el.fontFamily), `missing combo font: ${el.fontFamily}`).toBeDefined();
        }
      }
    }
  });

  it('registers dynamic custom fonts into lookup AND embeds them in embeddedFontCss for exports', async () => {
    const fam = 'UnitTest Brand Sans';
    const fakeCss = "@font-face { font-family: 'UnitTest Brand Sans'; src: url('data:font/woff2;base64,d09GMg==') format('woff2'); }";
    try {
      registerDynamicFont(
        {
          family: fam,
          category: 'sans',
          weights: [400, 700],
          italic: false,
          source: 'custom',
          foundry: 'Custom',
          tag: 'Uploaded font',
        },
        async () => fakeCss,
      );
      expect(fontInfo(fam)?.source).toBe('custom');
      expect(FONTS[0].family).toBe(fam);
      const css = await embeddedFontCss(fam, 'Hello World');
      expect(css).toContain('UnitTest Brand Sans');
      expect(css).toContain('data:font/woff2;base64,');
    } finally {
      unregisterDynamicFont(fam);
    }
    expect(fontInfo(fam)).toBeUndefined();
    expect(await embeddedFontCss(fam, 'Hello')).toBe('');
  });
});
