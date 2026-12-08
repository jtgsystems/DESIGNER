import type { Element, LineElement, ShapeKind } from '../doc/types';
import { makeLine, makeShape, makeText, UI_FONT } from '../doc/factory';
import { connectorPatch } from '../canvas/connectors';

// Diagrams, flowcharts, and cloud/system architecture assets inspired by
// diagrams.net (draw.io) and Excalidraw. Every node and starter drops real
// editable shapes, centered text labels, and sticky connectors that follow
// boxes when dragged.

export interface DiagramNodePreset {
  id: string;
  label: string;
  shape: ShapeKind;
  w: number;
  h: number;
  radius?: number;
  fill: string;
  stroke: string;
  textColor: string;
  defaultText: string;
}

export const DIAGRAM_NODES: DiagramNodePreset[] = [
  { id: 'process', label: 'Process', shape: 'rect', w: 280, h: 120, radius: 14, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B', defaultText: 'Process step' },
  { id: 'decision', label: 'Decision', shape: 'diamond', w: 240, h: 180, radius: 10, fill: '#FFF4D6', stroke: '#D9820B', textColor: '#5C3400', defaultText: 'Decision?' },
  { id: 'terminator', label: 'Start / End', shape: 'pill', w: 260, h: 104, radius: 52, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F', defaultText: 'Start' },
  { id: 'io', label: 'Data I/O', shape: 'parallelogram', w: 280, h: 116, radius: 8, fill: '#E6F5FF', stroke: '#0A7BC2', textColor: '#073B5C', defaultText: 'Input / Output' },
  { id: 'database', label: 'Database', shape: 'cylinder', w: 200, h: 220, radius: 0, fill: '#F0EBFF', stroke: '#6246EA', textColor: '#2B1B75', defaultText: 'Database' },
  { id: 'document', label: 'Document', shape: 'document', w: 260, h: 160, radius: 0, fill: '#F3F3F7', stroke: '#4A4A55', textColor: '#18181D', defaultText: 'Document' },
  { id: 'cloud-node', label: 'Cloud', shape: 'cloud', w: 280, h: 180, radius: 0, fill: '#E6F5FF', stroke: '#0A7BC2', textColor: '#073B5C', defaultText: 'Cloud service' },
  { id: 'delay', label: 'Delay / Wait', shape: 'delay', w: 260, h: 120, radius: 0, fill: '#FCEBE8', stroke: '#C9422E', textColor: '#5E1A10', defaultText: 'Wait / Delay' },
  { id: 'display', label: 'Display', shape: 'display', w: 280, h: 120, radius: 0, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B', defaultText: 'Display' },
  { id: 'manual', label: 'Manual input', shape: 'manualInput', w: 260, h: 130, radius: 8, fill: '#FFF4D6', stroke: '#D9820B', textColor: '#5C3400', defaultText: 'User input' },
  { id: 'note', label: 'Note card', shape: 'note', w: 240, h: 200, radius: 8, fill: '#FFF9C4', stroke: '#C9A200', textColor: '#4A3C00', defaultText: 'Key note' },
  { id: 'tech-card', label: 'Service card', shape: 'chamfer', w: 280, h: 130, radius: 6, fill: '#141726', stroke: '#5B6BFF', textColor: '#F5F6FA', defaultText: 'API Service' },
];

function makeNode(
  preset: Pick<DiagramNodePreset, 'shape' | 'w' | 'h' | 'radius' | 'fill' | 'stroke' | 'textColor'>,
  x: number,
  y: number,
  text: string,
  opts: { group?: boolean; fontSize?: number; dashed?: boolean } = {},
) {
  const gid = opts.group ? `dg-${Math.random().toString(36).slice(2, 9)}` : undefined;
  const shapeEl = makeShape(preset.shape, {
    x,
    y,
    w: preset.w,
    h: preset.h,
    radius: preset.radius ?? 0,
    fill: { type: 'solid', color: preset.fill },
    stroke: { color: preset.stroke, width: 3, dash: opts.dashed ? 'dash' : 'solid' },
    name: text,
    ...(gid ? { groupId: gid } : {}),
  });
  const textW = Math.round(preset.w * 0.78);
  const fontSize = opts.fontSize ?? 26;
  const textEl = makeText({
    x: x + (preset.w - textW) / 2,
    y: y + preset.h / 2 - fontSize * 0.7,
    w: textW,
    h: fontSize * 1.4,
    text,
    fontFamily: UI_FONT,
    fontSize,
    fontWeight: 600,
    color: preset.textColor,
    align: 'center',
    valign: 'middle',
    name: `${text} label`,
    ...(gid ? { groupId: gid } : {}),
  });
  return { shapeEl, textEl, elements: [shapeEl, textEl] as Element[] };
}

function connect(fromEl: Element, toEl: Element, opts: Partial<LineElement> = {}): LineElement {
  const line = makeLine({
    color: '#4A4A55',
    width: 3,
    end: 'triangle',
    from: fromEl.id,
    to: toEl.id,
    ...opts,
  });
  const patch = connectorPatch(line, { [fromEl.id]: fromEl, [toEl.id]: toEl });
  return patch ? { ...line, ...patch } : line;
}

export function buildDiagramNode(preset: DiagramNodePreset): Element[] {
  return makeNode(preset, 0, 0, preset.defaultText, { group: true }).elements;
}

export interface DiagramStarter {
  id: string;
  name: string;
  blurb: string;
  build: () => Element[];
}

export const DIAGRAM_STARTERS: DiagramStarter[] = [
  {
    id: 'process-flow',
    name: 'Process flow',
    blurb: '3-step connected workflow',
    build: () => {
      const a = makeNode({ shape: 'pill', w: 220, h: 100, radius: 50, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 0, 0, 'Input');
      const b = makeNode({ shape: 'rect', w: 240, h: 100, radius: 14, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B' }, 310, 0, 'Process');
      const c = makeNode({ shape: 'pill', w: 220, h: 100, radius: 50, fill: '#F0EBFF', stroke: '#6246EA', textColor: '#2B1B75' }, 640, 0, 'Output');
      return [...a.elements, ...b.elements, ...c.elements, connect(a.shapeEl, b.shapeEl), connect(b.shapeEl, c.shapeEl)];
    },
  },
  {
    id: 'decision-tree',
    name: 'Decision flow',
    blurb: 'Branching Yes / No tree',
    build: () => {
      const start = makeNode({ shape: 'pill', w: 220, h: 90, radius: 45, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 200, 0, 'Start');
      const check = makeNode({ shape: 'diamond', w: 240, h: 160, radius: 10, fill: '#FFF4D6', stroke: '#D9820B', textColor: '#5C3400' }, 190, 155, 'Approved?');
      const yes = makeNode({ shape: 'rect', w: 220, h: 96, radius: 14, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B' }, 0, 390, 'Ship it');
      const no = makeNode({ shape: 'rect', w: 220, h: 96, radius: 14, fill: '#FCEBE8', stroke: '#C9422E', textColor: '#5E1A10' }, 400, 390, 'Revise');
      return [
        ...start.elements,
        ...check.elements,
        ...yes.elements,
        ...no.elements,
        connect(start.shapeEl, check.shapeEl),
        connect(check.shapeEl, yes.shapeEl, { color: '#12805C' }),
        connect(check.shapeEl, no.shapeEl, { color: '#C9422E', dash: 'dash' }),
      ];
    },
  },
  {
    id: 'system-stack',
    name: 'System stack',
    blurb: 'Client → API → Service → DB',
    build: () => {
      const client = makeNode({ shape: 'rect', w: 210, h: 110, radius: 14, fill: '#E6F5FF', stroke: '#0A7BC2', textColor: '#073B5C' }, 0, 20, 'Web Client');
      const api = makeNode({ shape: 'chamfer', w: 210, h: 110, radius: 6, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B' }, 280, 20, 'API Gateway');
      const svc = makeNode({ shape: 'rect', w: 210, h: 110, radius: 14, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 560, 20, 'App Service');
      const db = makeNode({ shape: 'cylinder', w: 170, h: 150, radius: 0, fill: '#F0EBFF', stroke: '#6246EA', textColor: '#2B1B75' }, 840, 0, 'Database');
      return [
        ...client.elements,
        ...api.elements,
        ...svc.elements,
        ...db.elements,
        connect(client.shapeEl, api.shapeEl),
        connect(api.shapeEl, svc.shapeEl),
        connect(svc.shapeEl, db.shapeEl),
      ];
    },
  },
  {
    id: 'hub-spoke',
    name: 'Hub & spoke',
    blurb: 'Central core with 4 nodes',
    build: () => {
      const core = makeNode({ shape: 'ellipse', w: 210, h: 210, fill: '#2131F5', stroke: '#131A6B', textColor: '#FFFFFF' }, 260, 170, 'Core Hub');
      const n1 = makeNode({ shape: 'rect', w: 200, h: 92, radius: 14, fill: '#E6F5FF', stroke: '#0A7BC2', textColor: '#073B5C' }, 0, 20, 'Auth');
      const n2 = makeNode({ shape: 'rect', w: 200, h: 92, radius: 14, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 530, 20, 'Billing');
      const n3 = makeNode({ shape: 'rect', w: 200, h: 92, radius: 14, fill: '#FFF4D6', stroke: '#D9820B', textColor: '#5C3400' }, 0, 420, 'Search');
      const n4 = makeNode({ shape: 'rect', w: 200, h: 92, radius: 14, fill: '#F0EBFF', stroke: '#6246EA', textColor: '#2B1B75' }, 530, 420, 'Analytics');
      return [
        ...core.elements,
        ...n1.elements,
        ...n2.elements,
        ...n3.elements,
        ...n4.elements,
        connect(core.shapeEl, n1.shapeEl, { start: 'circle', end: 'arrow' }),
        connect(core.shapeEl, n2.shapeEl, { start: 'circle', end: 'arrow' }),
        connect(core.shapeEl, n3.shapeEl, { start: 'circle', end: 'arrow' }),
        connect(core.shapeEl, n4.shapeEl, { start: 'circle', end: 'arrow' }),
      ];
    },
  },
  {
    id: 'org-tree',
    name: 'Hierarchy tree',
    blurb: 'Root node to 3 branches',
    build: () => {
      const root = makeNode({ shape: 'rect', w: 240, h: 96, radius: 14, fill: '#141726', stroke: '#141726', textColor: '#FFFFFF' }, 270, 0, 'Director');
      const c1 = makeNode({ shape: 'rect', w: 220, h: 92, radius: 14, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B' }, 0, 190, 'Design');
      const c2 = makeNode({ shape: 'rect', w: 220, h: 92, radius: 14, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 280, 190, 'Engineering');
      const c3 = makeNode({ shape: 'rect', w: 220, h: 92, radius: 14, fill: '#FFF4D6', stroke: '#D9820B', textColor: '#5C3400' }, 560, 190, 'Product');
      return [
        ...root.elements,
        ...c1.elements,
        ...c2.elements,
        ...c3.elements,
        connect(root.shapeEl, c1.shapeEl),
        connect(root.shapeEl, c2.shapeEl),
        connect(root.shapeEl, c3.shapeEl),
      ];
    },
  },
  {
    id: 'timeline',
    name: 'Timeline',
    blurb: '4-milestone roadmap strip',
    build: () => {
      const labels = ['Q1 Discovery', 'Q2 Build', 'Q3 Beta', 'Q4 Launch'];
      const colors = ['#2131F5', '#0A7BC2', '#12805C', '#6246EA'];
      const dots = labels.map((l, i) =>
        makeNode({ shape: 'ellipse', w: 52, h: 52, fill: colors[i], stroke: colors[i], textColor: '#FFFFFF' }, i * 250 + 74, 0, String(i + 1), { fontSize: 22 }),
      );
      const cards = labels.map((l, i) =>
        makeNode({ shape: 'rect', w: 200, h: 86, radius: 12, fill: '#F5F6FA', stroke: '#D2D5E0', textColor: '#141726' }, i * 250, 84, l, { fontSize: 22 }),
      );
      const lines = [0, 1, 2].map((i) => connect(dots[i].shapeEl, dots[i + 1].shapeEl, { end: 'none', width: 4, color: '#B7BCCB' }));
      return [...lines, ...dots.flatMap((d) => d.elements), ...cards.flatMap((c) => c.elements)];
    },
  },
  {
    id: 'matrix-2x2',
    name: '2×2 Matrix',
    blurb: 'Quadrant strategy grid',
    build: () => {
      const q1 = makeNode({ shape: 'rect', w: 290, h: 220, radius: 14, fill: '#E1F7EC', stroke: '#12805C', textColor: '#09422F' }, 0, 0, 'Quick Wins', { fontSize: 26 });
      const q2 = makeNode({ shape: 'rect', w: 290, h: 220, radius: 14, fill: '#E8ECFF', stroke: '#2131F5', textColor: '#131A6B' }, 310, 0, 'Major Projects', { fontSize: 26 });
      const q3 = makeNode({ shape: 'rect', w: 290, h: 220, radius: 14, fill: '#F3F3F7', stroke: '#8A8A96', textColor: '#2E2E36' }, 0, 240, 'Fill-Ins', { fontSize: 26 });
      const q4 = makeNode({ shape: 'rect', w: 290, h: 220, radius: 14, fill: '#FCEBE8', stroke: '#C9422E', textColor: '#5E1A10' }, 310, 240, 'Deprioritize', { fontSize: 26 });
      return [...q1.elements, ...q2.elements, ...q3.elements, ...q4.elements];
    },
  },
  {
    id: 'swimlane',
    name: 'Swimlane',
    blurb: 'Dashed architecture zone',
    build: () => {
      const zone = makeShape('rect', {
        x: 0,
        y: 0,
        w: 680,
        h: 340,
        radius: 18,
        fill: { type: 'solid', color: '#F5F6FA' },
        stroke: { color: '#7D849B', width: 3, dash: 'dash' },
        name: 'Zone container',
      });
      const title = makeText({
        x: 24,
        y: 18,
        w: 320,
        h: 34,
        text: 'CLOUD VPC / SWIMLANE',
        fontFamily: UI_FONT,
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: 120,
        color: '#4A4F63',
        name: 'Zone title',
      });
      return [zone, title];
    },
  },
];

export interface ArchIcon {
  id: string;
  label: string;
  group: 'infra' | 'data' | 'app';
  svg: string;
}

// 24 crisp, offline-ready multi-color editable SVG architecture & diagram icons.
// All colors use clean hex stops so DESIGNER's ColorPanel lets you recolor any part.
export const ARCH_ICONS: ArchIcon[] = [
  {
    id: 'server',
    label: 'Server',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="8" width="48" height="18" rx="4" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><rect x="8" y="38" width="48" height="18" rx="4" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><circle cx="18" cy="17" r="3" fill="#2131F5"/><circle cx="18" cy="47" r="3" fill="#3EDD8A"/><rect x="28" y="15" width="20" height="4" rx="2" fill="#2131F5"/><rect x="28" y="45" width="20" height="4" rx="2" fill="#2131F5"/></svg>',
  },
  {
    id: 'database',
    label: 'Database',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M12 16 C12 10 52 10 52 16 V48 C52 54 12 54 12 48 Z" fill="#F0EBFF" stroke="#6246EA" stroke-width="3"/><ellipse cx="32" cy="16" rx="20" ry="6" fill="#D9CEFF" stroke="#6246EA" stroke-width="3"/><path d="M12 27 C12 33 52 33 52 27" fill="none" stroke="#6246EA" stroke-width="3"/><path d="M12 38 C12 44 52 44 52 38" fill="none" stroke="#6246EA" stroke-width="3"/></svg>',
  },
  {
    id: 'cloud',
    label: 'Cloud',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M18 48 H47 C53 48 57 43 57 37 C57 32 53 27 48 26 C46 18 39 13 31 13 C22 13 15 19 14 28 C9 29 6 33 6 38 C6 44 11 48 18 48 Z" fill="#E6F5FF" stroke="#0A7BC2" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'container',
    label: 'Container',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6 L56 19 V45 L32 58 L8 45 V19 Z" fill="#E6F5FF" stroke="#0A7BC2" stroke-width="3" stroke-linejoin="round"/><path d="M8 19 L32 32 L56 19" fill="none" stroke="#0A7BC2" stroke-width="3"/><line x1="32" y1="32" x2="32" y2="58" stroke="#0A7BC2" stroke-width="3"/></svg>',
  },
  {
    id: 'cluster',
    label: 'Cluster',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="14" r="8" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><circle cx="14" cy="48" r="8" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><circle cx="50" cy="48" r="8" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><line x1="28" y1="21" x2="18" y2="41" stroke="#2131F5" stroke-width="3"/><line x1="36" y1="21" x2="46" y2="41" stroke="#2131F5" stroke-width="3"/><line x1="22" y1="48" x2="42" y2="48" stroke="#2131F5" stroke-width="3"/></svg>',
  },
  {
    id: 'load-balancer',
    label: 'Load balancer',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="14" cy="32" r="8" fill="#E1F7EC" stroke="#12805C" stroke-width="3"/><rect x="44" y="8" width="12" height="12" rx="3" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><rect x="44" y="26" width="12" height="12" rx="3" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><rect x="44" y="44" width="12" height="12" rx="3" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><path d="M22 32 H33 L44 14 M22 32 H44 M33 32 L44 50" fill="none" stroke="#12805C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'api-gateway',
    label: 'API Gateway',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="10" fill="#141726" stroke="#2131F5" stroke-width="3"/><path d="M22 24 L15 32 L22 40 M42 24 L49 32 L42 40 M35 20 L29 44" fill="none" stroke="#FFE600" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'microservice',
    label: 'Microservice',
    group: 'infra',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="32,6 54,19 54,45 32,58 10,45 10,19" fill="#E1F7EC" stroke="#12805C" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="32" r="9" fill="#12805C"/></svg>',
  },
  {
    id: 'cache',
    label: 'Fast cache',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="12" fill="#FFF4D6" stroke="#D9820B" stroke-width="3"/><path d="M35 16 L21 35 H32 L29 48 L43 29 H32 Z" fill="#D9820B"/></svg>',
  },
  {
    id: 'queue',
    label: 'Queue',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="6" y="18" width="52" height="28" rx="6" fill="#FCEBE8" stroke="#C9422E" stroke-width="3"/><rect x="13" y="25" width="8" height="14" rx="2" fill="#C9422E"/><rect x="26" y="25" width="8" height="14" rx="2" fill="#C9422E"/><rect x="39" y="25" width="8" height="14" rx="2" fill="#E68A7C"/></svg>',
  },
  {
    id: 'ai-model',
    label: 'AI / LLM',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="12" fill="#F0EBFF" stroke="#6246EA" stroke-width="3"/><path d="M32 16 L36 28 L48 32 L36 36 L32 48 L28 36 L16 32 L28 28 Z" fill="#6246EA"/></svg>',
  },
  {
    id: 'gpu',
    label: 'GPU / Compute',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="16" y="16" width="32" height="32" rx="6" fill="#E1F7EC" stroke="#12805C" stroke-width="3"/><rect x="24" y="24" width="16" height="16" rx="2" fill="#12805C"/><path d="M24 8 V16 M32 8 V16 M40 8 V16 M24 48 V56 M32 48 V56 M40 48 V56 M8 24 H16 M8 32 H16 M8 40 H16 M48 24 H56 M48 32 H56 M48 40 H56" stroke="#12805C" stroke-width="3" stroke-linecap="round"/></svg>',
  },
  {
    id: 'vector-db',
    label: 'Vector store',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="8" width="48" height="48" rx="10" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><circle cx="22" cy="22" r="4" fill="#2131F5"/><circle cx="44" cy="20" r="4" fill="#FF4B39"/><circle cx="32" cy="36" r="5" fill="#2131F5"/><circle cx="20" cy="44" r="4" fill="#3EDD8A"/><circle cx="45" cy="42" r="4" fill="#2131F5"/><path d="M22 22 L32 36 L44 20 M20 44 L32 36 L45 42" stroke="#2131F5" stroke-width="2.4"/></svg>',
  },
  {
    id: 'storage',
    label: 'Storage bucket',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M12 16 H52 L47 52 C47 54 17 54 17 52 Z" fill="#FFF4D6" stroke="#D9820B" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="16" rx="20" ry="5" fill="#FFE299" stroke="#D9820B" stroke-width="3"/></svg>',
  },
  {
    id: 'stream',
    label: 'Event stream',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 20 Q20 10 32 20 T56 20 M8 32 Q20 22 32 32 T56 32 M8 44 Q20 34 32 44 T56 44" fill="none" stroke="#0A7BC2" stroke-width="4" stroke-linecap="round"/></svg>',
  },
  {
    id: 'analytics',
    label: 'Telemetry',
    group: 'data',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="10" width="48" height="44" rx="8" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><path d="M16 42 L26 30 L35 36 L48 20" fill="none" stroke="#FF4B39" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'user',
    label: 'User / Actor',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="20" r="11" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><path d="M12 54 C12 41 21 36 32 36 C43 36 52 41 52 54 Z" fill="#E8ECFF" stroke="#2131F5" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'team',
    label: 'Team / Users',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="24" cy="22" r="9" fill="#E8ECFF" stroke="#2131F5" stroke-width="3"/><circle cx="43" cy="24" r="7" fill="#E1F7EC" stroke="#12805C" stroke-width="3"/><path d="M8 52 C8 42 15 37 24 37 C33 37 40 42 40 52 Z" fill="#E8ECFF" stroke="#2131F5" stroke-width="3" stroke-linejoin="round"/><path d="M38 52 C38 44 43 40 50 40 C55 40 58 44 58 52 Z" fill="#E1F7EC" stroke="#12805C" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'browser',
    label: 'Web App',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="6" y="10" width="52" height="44" rx="6" fill="#FFFFFF" stroke="#0B0B0D" stroke-width="3"/><line x1="6" y1="22" x2="58" y2="22" stroke="#0B0B0D" stroke-width="3"/><circle cx="14" cy="16" r="2.2" fill="#FF4B39"/><circle cx="22" cy="16" r="2.2" fill="#FFE600"/><circle cx="30" cy="16" r="2.2" fill="#3EDD8A"/><rect x="14" y="29" width="36" height="17" rx="3" fill="#E8ECFF"/></svg>',
  },
  {
    id: 'mobile',
    label: 'Mobile App',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="18" y="6" width="28" height="52" rx="6" fill="#141726" stroke="#0B0B0D" stroke-width="3"/><rect x="22" y="14" width="20" height="34" rx="2" fill="#E8ECFF"/><circle cx="32" cy="53" r="2.2" fill="#FFFFFF"/></svg>',
  },
  {
    id: 'firewall',
    label: 'Firewall',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6 L54 14 V32 C54 45 44 53 32 58 C20 53 10 45 10 32 V14 Z" fill="#FCEBE8" stroke="#C9422E" stroke-width="3" stroke-linejoin="round"/><path d="M23 32 L29 38 L42 25" fill="none" stroke="#C9422E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'lock',
    label: 'Auth / Lock',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M21 28 V20 C21 13 26 9 32 9 C38 9 43 13 43 20 V28" fill="none" stroke="#12805C" stroke-width="4" stroke-linecap="round"/><rect x="14" y="28" width="36" height="26" rx="6" fill="#E1F7EC" stroke="#12805C" stroke-width="3"/><circle cx="32" cy="40" r="4" fill="#12805C"/></svg>',
  },
  {
    id: 'key',
    label: 'API Key',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="22" cy="32" r="12" fill="#FFF4D6" stroke="#D9820B" stroke-width="3"/><circle cx="22" cy="32" r="4" fill="#D9820B"/><path d="M34 32 H56 M46 32 V42 M54 32 V40" stroke="#D9820B" stroke-width="4" stroke-linecap="round"/></svg>',
  },
  {
    id: 'terminal',
    label: 'CLI / Worker',
    group: 'app',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="10" width="48" height="44" rx="8" fill="#141726" stroke="#363B54" stroke-width="3"/><path d="M18 24 L28 32 L18 40 M32 40 H46" fill="none" stroke="#3EDD8A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
];
