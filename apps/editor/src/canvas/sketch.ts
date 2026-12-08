import type { Element } from '../doc/types';
import { makeShape, makeText } from '../doc/factory';
import type { Point } from '../lib/geom';
import { smoothPath } from './draw';

// Excalidraw-inspired deterministic hand-drawn sketch geometry engine.
// Generates crisp double-pass organic SVG strokes, hachure/cross-hatch fills,
// and sketchy whiteboard elements that stay fully editable and recolourable.

export type SketchFill = 'none' | 'hachure' | 'crosshatch' | 'solid';

export interface SketchOptions {
  stroke: string;
  fill?: string;
  fillStyle?: SketchFill;
  roughness?: number; // 0.4 (clean) .. 2.4 (cartoonist)
  strokeWidth?: number;
  seed?: number;
}

function prng(seed: number) {
  let s = (seed % 2147483647) || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

function jitter(rnd: () => number, amount: number) {
  return (rnd() - 0.5) * 2 * amount;
}

// One hand-drawn line segment: slightly bowed cubic curve, drawn twice like Excalidraw.
function roughSegment(x1: number, y1: number, x2: number, y2: number, rough: number, rnd: () => number): string {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 0.5) return '';
  const maxOff = Math.min(rough * 2.2, len * 0.08);
  const bow = rough * 1.4;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const nx = -dy / len;
  const ny = dx / len;

  const pass = (scale: number) => {
    const o = maxOff * scale;
    const sx = x1 + jitter(rnd, o);
    const sy = y1 + jitter(rnd, o);
    const ex = x2 + jitter(rnd, o);
    const ey = y2 + jitter(rnd, o);
    const midBend = jitter(rnd, bow * scale * Math.min(1, len / 60));
    const c1x = x1 + dx * 0.33 + nx * midBend + jitter(rnd, o);
    const c1y = y1 + dy * 0.33 + ny * midBend + jitter(rnd, o);
    const c2x = x1 + dx * 0.67 + nx * midBend + jitter(rnd, o);
    const c2y = y1 + dy * 0.67 + ny * midBend + jitter(rnd, o);
    return `M${f(sx)} ${f(sy)} C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(ex)} ${f(ey)}`;
  };
  return `${pass(1)} ${pass(0.75)}`;
}

function roughPolygon(pts: [number, number][], rough: number, rnd: () => number): string {
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    d += roughSegment(a[0], a[1], b[0], b[1], rough, rnd) + ' ';
  }
  return d.trim();
}

function roughEllipsePath(cx: number, cy: number, rx: number, ry: number, rough: number, rnd: () => number): string {
  const steps = 20;
  const pass = (overlap: number, scale: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps + overlap; i++) {
      const a = (i / steps) * Math.PI * 2;
      const off = rough * 1.8 * scale;
      pts.push([cx + Math.cos(a) * rx + jitter(rnd, off), cy + Math.sin(a) * ry + jitter(rnd, off)]);
    }
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
    }
    return d;
  };
  return `${pass(2, 1)} ${pass(1, 0.72)}`;
}

// Diagonal hachure lines clipped to a shape path.
function hachureLines(w: number, h: number, gap: number, rough: number, cross: boolean, rnd: () => number): string {
  let d = '';
  const diag = w + h;
  for (let x = -h; x < diag; x += gap) {
    d += roughSegment(x, 0, x + h, h, rough * 0.55, rnd) + ' ';
  }
  if (cross) {
    for (let x = 0; x < diag + h; x += gap) {
      d += roughSegment(x, 0, x - h, h, rough * 0.55, rnd) + ' ';
    }
  }
  return d.trim();
}

function wrapSketchSvg(w: number, h: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

function fillLayer(clipId: string, clipShape: string, w: number, h: number, opts: SketchOptions, rnd: () => number): string {
  const style = opts.fillStyle ?? 'hachure';
  const fill = opts.fill ?? '#E8ECFF';
  if (style === 'none') return '';
  if (style === 'solid') return clipShape.replace('/>', ` fill="${fill}" opacity="0.55"/>`);
  const rough = opts.roughness ?? 1.2;
  const sw = Math.max(1.5, (opts.strokeWidth ?? 3) * 0.65);
  const gap = Math.max(10, sw * 5.2);
  const lines = hachureLines(w, h, gap, rough, style === 'crosshatch', rnd);
  return `<defs><clipPath id="${clipId}">${clipShape}</clipPath></defs><path d="${lines}" clip-path="url(#${clipId})" fill="none" stroke="${fill}" stroke-width="${f(sw)}" stroke-linecap="round" opacity="0.85"/>`;
}

export function sketchBoxSvg(opts: SketchOptions): string {
  const W = 240;
  const H = 150;
  const pad = 12;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.2;
  const rnd = prng(opts.seed ?? 101);
  const clip = `<rect x="${pad}" y="${pad}" width="${W - pad * 2}" height="${H - pad * 2}" rx="8"/>`;
  const bg = fillLayer('sk-box', clip, W, H, opts, rnd);
  const d = roughPolygon(
    [
      [pad, pad],
      [W - pad, pad],
      [W - pad, H - pad],
      [pad, H - pad],
    ],
    rough,
    rnd,
  );
  return wrapSketchSvg(W, H, `${bg}<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`);
}

export function sketchCircleSvg(opts: SketchOptions): string {
  const W = 200;
  const H = 200;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.2;
  const rnd = prng(opts.seed ?? 202);
  const clip = `<ellipse cx="100" cy="100" rx="84" ry="84"/>`;
  const bg = fillLayer('sk-circ', clip, W, H, opts, rnd);
  const d = roughEllipsePath(100, 100, 84, 84, rough, rnd);
  return wrapSketchSvg(W, H, `${bg}<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round"/>`);
}

export function sketchDiamondSvg(opts: SketchOptions): string {
  const W = 220;
  const H = 180;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.2;
  const rnd = prng(opts.seed ?? 303);
  const clip = `<polygon points="110,12 208,90 110,168 12,90"/>`;
  const bg = fillLayer('sk-dia', clip, W, H, opts, rnd);
  const d = roughPolygon(
    [
      [110, 12],
      [208, 90],
      [110, 168],
      [12, 90],
    ],
    rough,
    rnd,
  );
  return wrapSketchSvg(W, H, `${bg}<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`);
}

export function sketchArrowSvg(opts: SketchOptions, curved = false): string {
  const W = 260;
  const H = curved ? 140 : 80;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.4;
  const rnd = prng(opts.seed ?? (curved ? 404 : 405));
  let d = '';
  if (curved) {
    d = `M16 112 Q128 ${f(12 + jitter(rnd, rough * 4))} 238 42 M18 110 Q130 ${f(16 + jitter(rnd, rough * 4))} 236 44 `;
    d += roughSegment(238, 42, 206, 36, rough, rnd) + ' ' + roughSegment(238, 42, 218, 68, rough, rnd);
  } else {
    d = roughSegment(14, 40, 242, 40, rough, rnd) + ' ' + roughSegment(242, 40, 214, 20, rough, rnd) + ' ' + roughSegment(242, 40, 214, 60, rough, rnd);
  }
  return wrapSketchSvg(W, H, `<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`);
}

export function sketchCloudSvg(opts: SketchOptions): string {
  const W = 260;
  const H = 170;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.2;
  const rnd = prng(opts.seed ?? 505);
  const cloudD = 'M64 142 C24 142 12 104 42 84 C32 46 84 20 118 46 C142 10 218 22 208 74 C248 84 244 142 198 142 Z';
  const clip = `<path d="${cloudD}"/>`;
  const bg = fillLayer('sk-cloud', clip, W, H, opts, rnd);
  const off = rough * 1.4;
  const d2 = `M${f(64 + jitter(rnd, off))} ${f(142 + jitter(rnd, off))} C${f(24 + jitter(rnd, off))} 140 14 106 44 86 C34 48 82 22 116 48 C144 12 216 24 206 76 C246 86 242 140 196 142 Z`;
  return wrapSketchSvg(
    W,
    H,
    `${bg}<path d="${cloudD}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d2}" fill="none" stroke="${opts.stroke}" stroke-width="${f(sw * 0.78)}" stroke-linecap="round" opacity="0.85"/>`,
  );
}

export function sketchUnderlineSvg(opts: SketchOptions): string {
  const W = 260;
  const H = 48;
  const rough = opts.roughness ?? 1.2;
  const sw = (opts.strokeWidth ?? 3.4) * 1.2;
  const rnd = prng(opts.seed ?? 606);
  const d = roughSegment(10, 26, 250, 22, rough * 1.3, rnd) + ' ' + roughSegment(24, 34, 232, 30, rough, rnd);
  return wrapSketchSvg(W, H, `<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${f(sw)}" stroke-linecap="round"/>`);
}

export function sketchHighlightSvg(opts: SketchOptions): string {
  const W = 260;
  const H = 120;
  const rough = opts.roughness ?? 1.4;
  const sw = opts.strokeWidth ?? 3.5;
  const rnd = prng(opts.seed ?? 707);
  const d = roughEllipsePath(130, 60, 114, 44, rough * 1.3, rnd);
  return wrapSketchSvg(W, H, `<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round"/>`);
}

export function sketchBracketSvg(opts: SketchOptions): string {
  const W = 90;
  const H = 220;
  const rough = opts.roughness ?? 1.2;
  const sw = opts.strokeWidth ?? 3.4;
  const rnd = prng(opts.seed ?? 808);
  const d = `M64 14 C36 14 38 42 38 80 C38 102 24 110 14 110 C24 110 38 118 38 140 C38 178 36 206 64 206`;
  const o = rough * 1.5;
  const d2 = `M${f(64 + jitter(rnd, o))} ${f(15 + jitter(rnd, o))} C38 16 40 44 40 82 C40 102 26 110 16 110 C26 110 40 118 40 138 C40 176 38 204 ${f(64 + jitter(rnd, o))} ${f(205 + jitter(rnd, o))}`;
  return wrapSketchSvg(W, H, `<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round"/><path d="${d2}" fill="none" stroke="${opts.stroke}" stroke-width="${f(sw * 0.72)}" stroke-linecap="round" opacity="0.8"/>`);
}

export function sketchStickyElements(color = '#FFE600'): Element[] {
  const gid = `sk-note-${Math.random().toString(36).slice(2, 9)}`;
  const bg = makeShape('note', {
    x: 0,
    y: 0,
    w: 280,
    h: 280,
    radius: 8,
    fill: { type: 'solid', color },
    stroke: { color: '#0B0B0D', width: 2.5, dash: 'solid' },
    shadow: { x: 4, y: 10, blur: 20, color: 'rgba(11,11,13,0.16)' },
    groupId: gid,
    name: 'Sticky note',
  });
  const txt = makeText({
    x: 24,
    y: 88,
    w: 232,
    h: 104,
    text: 'Idea note…',
    fontFamily: 'Caveat',
    fontSize: 40,
    fontWeight: 700,
    color: '#0B0B0D',
    align: 'center',
    valign: 'middle',
    groupId: gid,
    name: 'Sticky text',
  });
  return [bg, txt];
}

// Turns a raw freehand stroke into an organic double-pass Excalidraw sketch stroke.
export function sketchSecondPass(raw: Point[], roughness = 1.4): string {
  const rnd = prng(raw.length * 37 + 17);
  const off = roughness * 2.1;
  const pts = raw.map((p) => ({ x: p.x + jitter(rnd, off), y: p.y + jitter(rnd, off) }));
  return smoothPath(pts);
}

export interface SketchPreset {
  id: string;
  label: string;
  w: number;
  h: number;
  svg: (opts: SketchOptions) => string;
}

export const SKETCH_PRESETS: SketchPreset[] = [
  { id: 'box', label: 'Sketch box', w: 280, h: 175, svg: (o) => sketchBoxSvg(o) },
  { id: 'circle', label: 'Sketch circle', w: 220, h: 220, svg: (o) => sketchCircleSvg(o) },
  { id: 'diamond', label: 'Decision', w: 240, h: 196, svg: (o) => sketchDiamondSvg(o) },
  { id: 'arrow', label: 'Sketch arrow', w: 280, h: 86, svg: (o) => sketchArrowSvg(o, false) },
  { id: 'curved', label: 'Curved arrow', w: 280, h: 150, svg: (o) => sketchArrowSvg(o, true) },
  { id: 'cloud', label: 'Sketch cloud', w: 280, h: 184, svg: (o) => sketchCloudSvg(o) },
  { id: 'highlight', label: 'Circle callout', w: 280, h: 130, svg: (o) => sketchHighlightSvg(o) },
  { id: 'underline', label: 'Hand underline', w: 280, h: 52, svg: (o) => sketchUnderlineSvg(o) },
  { id: 'bracket', label: 'Curly bracket', w: 96, h: 230, svg: (o) => sketchBracketSvg(o) },
];
