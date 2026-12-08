import { describe, expect, it } from 'vitest';
import { VECTOR_PRESETS, vectorizeImageData } from '../src/tools/vectorize';
import { SKETCH_PRESETS, sketchSecondPass, sketchStickyElements } from '../src/canvas/sketch';

function makeTestImage(w: number, h: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = paint(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  return { data, width: w, height: h };
}

describe('Image-to-SVG Vectorizer', () => {
  it('traces a multi-colour geometric logo with automatic white background removal', () => {
    // 64x64 white background with a blue square and a yellow circle inside.
    const img = makeTestImage(64, 64, (x, y) => {
      const d = Math.hypot(x - 42, y - 32);
      if (d <= 12) return [255, 230, 0, 255];
      if (x >= 10 && x <= 38 && y >= 14 && y <= 50) return [33, 49, 245, 255];
      return [255, 255, 255, 255];
    });
    const res = vectorizeImageData(img, { ...VECTOR_PRESETS[0].opts, colors: 4, removeBg: true, despeckle: 4 }, 256, 256);
    expect(res.svg.startsWith('<svg ')).toBe(true);
    expect(res.svg.endsWith('</svg>')).toBe(true);
    expect(res.width).toBe(256);
    expect(res.height).toBe(256);
    // White border background was removed, leaving the 2 foreground colours (blue & yellow).
    expect(res.colors.length).toBe(2);
    expect(res.pathCount).toBe(2);
    expect(res.svg).toContain('fill-rule="evenodd"');
    expect(res.svg).not.toContain('NaN');
  });

  it('traces a B&W ring with an interior hole and supports outline-only mode', () => {
    const img = makeTestImage(64, 64, (x, y) => {
      const d = Math.hypot(x - 32, y - 32);
      return d <= 22 && d >= 10 ? [12, 12, 14, 255] : [255, 255, 255, 255];
    });
    const filled = vectorizeImageData(img, { ...VECTOR_PRESETS[1].opts, despeckle: 4 });
    expect(filled.pathCount).toBe(1);
    // Two closed subpaths inside the path (outer ring + inner hole).
    expect((filled.svg.match(/M/g) ?? []).length).toBeGreaterThanOrEqual(2);

    const outlined = vectorizeImageData(img, { ...VECTOR_PRESETS[1].opts, outlineOnly: true, despeckle: 4 });
    expect(outlined.svg).toContain('fill="none"');
    expect(outlined.svg).toContain('stroke="#0B0B0D"');
  });

  it('despeckles single-pixel noise cleanly', () => {
    const img = makeTestImage(48, 48, (x, y) => {
      if (x === 5 && y === 5) return [255, 0, 0, 255]; // 1px noise speck
      if (x >= 16 && x <= 32 && y >= 16 && y <= 32) return [15, 20, 40, 255];
      return [255, 255, 255, 255];
    });
    const res = vectorizeImageData(img, { ...VECTOR_PRESETS[0].opts, colors: 3, despeckle: 8, removeBg: true });
    expect(res.pathCount).toBe(1);
  });
});

describe('Excalidraw-style hand-drawn sketch engine', () => {
  it('generates valid SVG for all 9 sketch presets across all fill styles', () => {
    expect(SKETCH_PRESETS.length).toBe(9);
    for (const preset of SKETCH_PRESETS) {
      for (const fillStyle of ['none', 'hachure', 'crosshatch', 'solid'] as const) {
        const svg = preset.svg({ stroke: '#0B0B0D', fill: '#C7D0FF', fillStyle, roughness: 1.4 });
        expect(svg.startsWith('<svg ')).toBe(true);
        expect(svg.endsWith('</svg>')).toBe(true);
        expect(svg).not.toContain('NaN');
      }
    }
  });

  it('builds a grouped sticky note and a valid organic freehand second pass', () => {
    const sticky = sketchStickyElements('#FFE600');
    expect(sticky.length).toBe(2);
    expect(sticky[0].groupId).toBe(sticky[1].groupId);
    const pass = sketchSecondPass(
      [
        { x: 0, y: 0 },
        { x: 12, y: 8 },
        { x: 28, y: 14 },
        { x: 46, y: 22 },
      ],
      1.5,
    );
    expect(pass.startsWith('M')).toBe(true);
    expect(pass).not.toContain('NaN');
  });
});
