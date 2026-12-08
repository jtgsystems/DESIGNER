// Pure client-side multi-color Image-to-SVG Vectorizer.
// Pipeline:
//   1. K-Means++ colour quantization (or B&W luminance threshold)
//   2. Optional automatic solid-background removal (border flood / dominant edge)
//   3. Connected-component despeckle filtering (drops noise < minArea px²)
//   4. Sub-pixel Marching Squares contour extraction (closed loops + holes)
//   5. Ramer-Douglas-Peucker simplification + quadratic Bezier curve fitting
//   6. Clean standalone <svg> export (100% offline, editable in DESIGNER)

export type VectorMode = 'color' | 'mono';

export interface VectorizeOptions {
  mode: VectorMode;
  colors: number; // 2..24 (color mode)
  threshold: number; // 0..255 (mono mode)
  smoothness: number; // 0..3 (RDP epsilon / curve smoothing)
  despeckle: number; // min component area in pixels (0..80)
  removeBg: boolean; // strip dominant border background colour
  outlineOnly: boolean; // emit crisp vector outlines instead of fills
  maxSize: number; // tracing resolution (160..640)
}

export const VECTOR_PRESETS: { id: string; label: string; opts: VectorizeOptions }[] = [
  {
    id: 'logo',
    label: 'Logo / Flat',
    opts: { mode: 'color', colors: 6, threshold: 140, smoothness: 1.4, despeckle: 12, removeBg: true, outlineOnly: false, maxSize: 420 },
  },
  {
    id: 'mono',
    label: 'B&W Ink',
    opts: { mode: 'mono', colors: 2, threshold: 145, smoothness: 1.2, despeckle: 10, removeBg: true, outlineOnly: false, maxSize: 480 },
  },
  {
    id: 'illustration',
    label: 'Illustration',
    opts: { mode: 'color', colors: 12, threshold: 140, smoothness: 1.5, despeckle: 16, removeBg: false, outlineOnly: false, maxSize: 400 },
  },
  {
    id: 'photo',
    label: 'Posterized',
    opts: { mode: 'color', colors: 18, threshold: 140, smoothness: 1.8, despeckle: 24, removeBg: false, outlineOnly: false, maxSize: 360 },
  },
];

export interface VectorizeResult {
  svg: string;
  width: number;
  height: number;
  colors: string[];
  pathCount: number;
  bytes: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function rgbHex(r: number, g: number, b: number): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

// Quantize opaque pixels using deterministic K-Means++ seeding + Lloyd iterations.
function quantize(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  k: number,
): { labels: Int16Array; palette: [number, number, number][] } {
  const n = w * h;
  const labels = new Int16Array(n).fill(-1);
  const opaqueIdx: number[] = [];
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] >= 128) opaqueIdx.push(i);
  }
  if (!opaqueIdx.length) return { labels, palette: [] };

  const stride = Math.max(1, Math.floor(opaqueIdx.length / 4000));
  const samples: number[] = [];
  for (let i = 0; i < opaqueIdx.length; i += stride) samples.push(opaqueIdx[i]);

  const targetK = Math.min(Math.max(2, k), samples.length);
  const centers: [number, number, number][] = [];

  // Deterministic K-Means++ initialization (pick darkest/first then farthest-point).
  const first = samples[0] * 4;
  centers.push([data[first], data[first + 1], data[first + 2]]);
  const minDist = new Float32Array(samples.length).fill(Infinity);

  for (let c = 1; c < targetK; c++) {
    const prev = centers[c - 1];
    let bestIdx = 0;
    let bestD = -1;
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i] * 4;
      const dr = data[p] - prev[0];
      const dg = data[p + 1] - prev[1];
      const db = data[p + 2] - prev[2];
      const d = dr * dr + dg * dg + db * db;
      if (d < minDist[i]) minDist[i] = d;
      if (minDist[i] > bestD) {
        bestD = minDist[i];
        bestIdx = i;
      }
    }
    if (bestD <= 12) break;
    const bp = samples[bestIdx] * 4;
    centers.push([data[bp], data[bp + 1], data[bp + 2]]);
  }

  const K = centers.length;
  // 8 fast Lloyd iterations on samples.
  for (let iter = 0; iter < 8; iter++) {
    const sr = new Float64Array(K);
    const sg = new Float64Array(K);
    const sb = new Float64Array(K);
    const cnt = new Int32Array(K);
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i] * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      let best = 0;
      let bd = Infinity;
      for (let c = 0; c < K; c++) {
        const dr = r - centers[c][0];
        const dg = g - centers[c][1];
        const db = b - centers[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      sr[best] += r;
      sg[best] += g;
      sb[best] += b;
      cnt[best]++;
    }
    for (let c = 0; c < K; c++) {
      if (cnt[c] > 0) {
        centers[c] = [sr[c] / cnt[c], sg[c] / cnt[c], sb[c] / cnt[c]];
      }
    }
  }

  // Assign every opaque pixel to its nearest cluster.
  for (let i = 0; i < opaqueIdx.length; i++) {
    const idx = opaqueIdx[i];
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    let best = 0;
    let bd = Infinity;
    for (let c = 0; c < K; c++) {
      const dr = r - centers[c][0];
      const dg = g - centers[c][1];
      const db = b - centers[c][2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    labels[idx] = best;
  }
  return { labels, palette: centers };
}

// Detect dominant border colour label (top/bottom/left/right edges) and strip it.
function removeBorderBackground(labels: Int16Array, w: number, h: number, numColors: number) {
  const counts = new Int32Array(numColors);
  let total = 0;
  for (let x = 0; x < w; x++) {
    const top = labels[x];
    const bot = labels[(h - 1) * w + x];
    if (top >= 0) (counts[top]++, total++);
    if (bot >= 0) (counts[bot]++, total++);
  }
  for (let y = 1; y < h - 1; y++) {
    const left = labels[y * w];
    const right = labels[y * w + (w - 1)];
    if (left >= 0) (counts[left]++, total++);
    if (right >= 0) (counts[right]++, total++);
  }
  if (!total) return;
  let best = -1;
  let maxC = 0;
  for (let c = 0; c < numColors; c++) {
    if (counts[c] > maxC) {
      maxC = counts[c];
      best = c;
    }
  }
  if (best < 0 || maxC / total < 0.25) return;

  // Flood-fill from border pixels matching `best` so interior islands of the same colour stay intact!
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (idx: number) => {
    if (visited[idx] || labels[idx] !== best) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    push(y * w);
    push(y * w + (w - 1));
  }
  while (head < tail) {
    const idx = queue[head++];
    labels[idx] = -1;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(idx - 1);
    if (x + 1 < w) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y + 1 < h) push(idx + w);
  }
}

// Remove tiny disconnected speckles (< minArea pixels) by re-assigning them to their dominant neighbour.
function despeckleLabels(labels: Int16Array, w: number, h: number, minArea: number) {
  if (minArea <= 1) return;
  const n = w * h;
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  const comp: number[] = [];

  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    const lbl = labels[i];
    if (lbl < 0) {
      seen[i] = 1;
      continue;
    }
    comp.length = 0;
    let sp = 0;
    stack[sp++] = i;
    seen[i] = 1;
    let neighborLbl = -1;

    while (sp > 0) {
      const cur = stack[--sp];
      comp.push(cur);
      const x = cur % w;
      const y = (cur - x) / w;
      const check = (ni: number) => {
        const nl = labels[ni];
        if (nl === lbl) {
          if (!seen[ni]) {
            seen[ni] = 1;
            stack[sp++] = ni;
          }
        } else if (neighborLbl === -1 || nl >= 0) {
          neighborLbl = nl;
        }
      };
      if (x > 0) check(cur - 1);
      if (x + 1 < w) check(cur + 1);
      if (y > 0) check(cur - w);
      if (y + 1 < h) check(cur + w);
    }

    if (comp.length < minArea) {
      for (let j = 0; j < comp.length; j++) labels[comp[j]] = neighborLbl;
    }
  }
}

// Marching Squares contour extraction on a binary mask (0 or 1) of size w x h.
// Emits directed boundary edge segments along pixel midpoints (padded by 1px border),
// then chains segments into closed polygon loops.
type Pt = [number, number];

function traceContours(mask: Uint8Array, w: number, h: number): Pt[][] {
  const pw = w + 2;
  const ph = h + 2;
  const at = (x: number, y: number) => {
    if (x < 1 || y < 1 || x > w || y > h) return 0;
    return mask[(y - 1) * w + (x - 1)];
  };

  // Key grid midpoints by integer coordinates doubled (2x) so hash lookups are exact.
  const key = (x2: number, y2: number) => y2 * (pw * 2 + 4) + x2;
  const nextMap = new Map<number, number[]>();
  const coord = new Map<number, Pt>();

  const addSeg = (ax2: number, ay2: number, bx2: number, by2: number) => {
    const ka = key(ax2, ay2);
    const kb = key(bx2, by2);
    if (!coord.has(ka)) coord.set(ka, [ax2 / 2 - 0.5, ay2 / 2 - 0.5]);
    if (!coord.has(kb)) coord.set(kb, [bx2 / 2 - 0.5, by2 / 2 - 0.5]);
    const list = nextMap.get(ka);
    if (list) list.push(kb);
    else nextMap.set(ka, [kb]);
  };

  // Standard clockwise-around-foreground marching squares lookup (16 cases).
  // Edges: T=(2x+1,2y), R=(2x+2,2y+1), B=(2x+1,2y+2), L=(2x,2y+1)
  for (let y = 0; y < ph - 1; y++) {
    for (let x = 0; x < pw - 1; x++) {
      const c = (at(x, y) << 3) | (at(x + 1, y) << 2) | (at(x + 1, y + 1) << 1) | at(x, y + 1);
      if (c === 0 || c === 15) continue;
      const tx = 2 * x + 1, ty = 2 * y;
      const rx = 2 * x + 2, ry = 2 * y + 1;
      const bx = 2 * x + 1, by = 2 * y + 2;
      const lx = 2 * x, ly = 2 * y + 1;
      switch (c) {
        case 1: addSeg(bx, by, lx, ly); break;
        case 2: addSeg(rx, ry, bx, by); break;
        case 3: addSeg(rx, ry, lx, ly); break;
        case 4: addSeg(tx, ty, rx, ry); break;
        case 5: addSeg(tx, ty, lx, ly); addSeg(bx, by, rx, ry); break;
        case 6: addSeg(tx, ty, bx, by); break;
        case 7: addSeg(tx, ty, lx, ly); break;
        case 8: addSeg(lx, ly, tx, ty); break;
        case 9: addSeg(bx, by, tx, ty); break;
        case 10: addSeg(lx, ly, bx, by); addSeg(rx, ry, tx, ty); break;
        case 11: addSeg(rx, ry, tx, ty); break;
        case 12: addSeg(lx, ly, rx, ry); break;
        case 13: addSeg(bx, by, rx, ry); break;
        case 14: addSeg(lx, ly, bx, by); break;
      }
    }
  }

  const loops: Pt[][] = [];
  for (const [start, outs] of nextMap) {
    while (outs.length) {
      const loop: Pt[] = [coord.get(start)!];
      let cur = outs.pop()!;
      let guard = 0;
      while (cur !== start && guard++ < pw * ph * 4) {
        loop.push(coord.get(cur)!);
        const nxt = nextMap.get(cur);
        if (!nxt || !nxt.length) break;
        cur = nxt.pop()!;
      }
      if (loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

// Ramer-Douglas-Peucker simplification for closed polygons.
function rdpClosed(pts: Pt[], eps: number): Pt[] {
  if (pts.length <= 4 || eps <= 0) return pts;
  const distToSeg = (p: Pt, a: Pt, b: Pt) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };

  // Split at the two farthest points so closed-loop simplification stays symmetric.
  let farIdx = 1;
  let farDist = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > farDist) {
      farDist = d;
      farIdx = i;
    }
  }

  const simplify = (arr: Pt[]): Pt[] => {
    if (arr.length <= 2) return arr;
    let maxD = -1;
    let idx = 0;
    const first = arr[0];
    const last = arr[arr.length - 1];
    for (let i = 1; i < arr.length - 1; i++) {
      const d = distToSeg(arr[i], first, last);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps) {
      const left = simplify(arr.slice(0, idx + 1));
      const right = simplify(arr.slice(idx));
      return [...left.slice(0, -1), ...right];
    }
    return [first, last];
  };

  const a = simplify(pts.slice(0, farIdx + 1));
  const b = simplify([...pts.slice(farIdx), pts[0]]);
  const merged = [...a.slice(0, -1), ...b.slice(0, -1)];
  return merged.length >= 3 ? merged : pts.slice(0, 3);
}

// Convert a simplified closed polygon into a smooth midpoint quadratic Bezier SVG path.
function loopToPath(pts: Pt[], smooth: boolean, sx: number, sy: number): string {
  const n = pts.length;
  if (n < 3) return '';
  const x = (i: number) => r1(pts[(i + n) % n][0] * sx);
  const y = (i: number) => r1(pts[(i + n) % n][1] * sy);

  if (!smooth || n < 4) {
    let d = `M${x(0)} ${y(0)}`;
    for (let i = 1; i < n; i++) d += `L${x(i)} ${y(i)}`;
    return d + 'Z';
  }

  const mx0 = r1(((pts[n - 1][0] + pts[0][0]) / 2) * sx);
  const my0 = r1(((pts[n - 1][1] + pts[0][1]) / 2) * sy);
  let d = `M${mx0} ${my0}`;
  for (let i = 0; i < n; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const mx = r1(((p1[0] + p2[0]) / 2) * sx);
    const my = r1(((p1[1] + p2[1]) / 2) * sy);
    d += `Q${r1(p1[0] * sx)} ${r1(p1[1] * sy)} ${mx} ${my}`;
  }
  return d + 'Z';
}

// Vectorize raw RGBA ImageData directly (pure function — works in both browser and Vitest!).
export function vectorizeImageData(
  img: { data: Uint8ClampedArray; width: number; height: number },
  opts: VectorizeOptions,
  outWidth = img.width,
  outHeight = img.height,
): VectorizeResult {
  const { data, width: w, height: h } = img;
  const n = w * h;
  let labels: Int16Array;
  let palette: [number, number, number][];

  if (opts.mode === 'mono') {
    labels = new Int16Array(n).fill(-1);
    palette = [
      [11, 11, 13],
      [255, 255, 255],
    ];
    for (let i = 0; i < n; i++) {
      const a = data[i * 4 + 3];
      if (a < 128) continue;
      const lum = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      labels[i] = lum < opts.threshold ? 0 : 1;
    }
    if (opts.removeBg) {
      // In mono ink mode, remove the white/light background cleanly.
      for (let i = 0; i < n; i++) if (labels[i] === 1) labels[i] = -1;
    }
  } else {
    const q = quantize(data, w, h, opts.colors);
    labels = q.labels;
    palette = q.palette;
    if (opts.removeBg && palette.length > 1) {
      removeBorderBackground(labels, w, h, palette.length);
    }
  }

  despeckleLabels(labels, w, h, opts.despeckle);

  // Count pixel area per colour so larger background layers render beneath foreground details.
  const area = new Int32Array(palette.length);
  for (let i = 0; i < n; i++) {
    const l = labels[i];
    if (l >= 0) area[l]++;
  }
  const order = palette
    .map((rgb, idx) => ({ idx, hex: rgbHex(rgb[0], rgb[1], rgb[2]), area: area[idx] }))
    .filter((c) => c.area > 0)
    .sort((a, b) => b.area - a.area);

  const sx = outWidth / w;
  const sy = outHeight / h;
  const eps = Math.max(0.35, opts.smoothness * 0.9);
  const smooth = opts.smoothness >= 0.6;
  const strokeW = Math.max(1, r1(Math.min(outWidth, outHeight) * 0.0045));

  const mask = new Uint8Array(n);
  const pathTags: string[] = [];
  const usedColors: string[] = [];

  for (const layer of order) {
    mask.fill(0);
    for (let i = 0; i < n; i++) if (labels[i] === layer.idx) mask[i] = 1;
    const loops = traceContours(mask, w, h);
    const dParts: string[] = [];
    for (const loop of loops) {
      const simplified = rdpClosed(loop, eps);
      const d = loopToPath(simplified, smooth, sx, sy);
      if (d) dParts.push(d);
    }
    if (!dParts.length) continue;
    usedColors.push(layer.hex);
    const combined = dParts.join(' ');
    if (opts.outlineOnly) {
      pathTags.push(`<path d="${combined}" fill="none" stroke="${layer.hex}" stroke-width="${strokeW}" stroke-linejoin="round" stroke-linecap="round"/>`);
    } else {
      pathTags.push(`<path d="${combined}" fill="${layer.hex}" fill-rule="evenodd"/>`);
    }
  }

  const W = Math.round(outWidth);
  const H = Math.round(outHeight);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${pathTags.join('')}</svg>`;
  return {
    svg,
    width: W,
    height: H,
    colors: usedColors,
    pathCount: pathTags.length,
    bytes: new TextEncoder().encode(svg).length,
  };
}

// Browser helper: loads an image URL or File onto a scaled canvas and vectorizes it.
export async function vectorizeSource(source: string | File, opts: VectorizeOptions): Promise<VectorizeResult> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = url;
    });
    const natW = img.naturalWidth || img.width || 400;
    const natH = img.naturalHeight || img.height || 400;
    const scale = Math.min(1, opts.maxSize / Math.max(natW, natH));
    const tw = Math.max(16, Math.round(natW * scale));
    const th = Math.max(16, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, tw, th);
    const imgData = ctx.getImageData(0, 0, tw, th);
    return vectorizeImageData(imgData, opts, natW, natH);
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url);
  }
}
