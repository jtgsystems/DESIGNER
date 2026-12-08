import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { SHAPE_KINDS, shapePath, type ShapeGroup } from '../render/shapes';
import { addLibraryItem, dragProps, type LibraryItem } from './library';
import { Search, Section } from './controls';
import { makeChart, makeImage, makeLine, makeQr, makeShape, makeTable } from '../doc/factory';
import type { ChartElement, Element, LineElement, ShapeKind } from '../doc/types';
import { Icon } from '../ui/icons';
import { STICKERS } from './stickers';
import { searchIcons, iconSvg } from './iconify';
import { COBALT } from '../doc/colors';
import { ARCH_ICONS, DIAGRAM_NODES, DIAGRAM_STARTERS, buildDiagramNode, type ArchIcon } from './diagrams';

// Collage layouts as fractions of a square: [x, y, w, h].
const GRIDS: [number, number, number, number][][] = [
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  [[0, 0, 0.62, 1], [0.62, 0, 0.38, 0.5], [0.62, 0.5, 0.38, 0.5]],
  [[0, 0, 1, 0.6], [0, 0.6, 0.333, 0.4], [0.333, 0.6, 0.334, 0.4], [0.667, 0.6, 0.333, 0.4]],
  [[0, 0, 0.333, 1], [0.333, 0, 0.334, 1], [0.667, 0, 0.333, 1]],
];

function gridElements(g: [number, number, number, number][]) {
  const S = 900;
  const gap = 12;
  const gid = Math.random().toString(36).slice(2, 10);
  return g.map(([x, y, w, h]) => makeImage({ x: x * S + gap / 2, y: y * S + gap / 2, w: w * S - gap, h: h * S - gap, groupId: gid, radius: 6 }));
}

// Device frames: plain shapes around a photo slot, grouped, so every part can
// be recoloured or resized. Drop a screenshot onto the screen to fill it.
type Device = 'phone' | 'tablet' | 'laptop' | 'browser';
const DEVICES: { id: Device; label: string }[] = [
  { id: 'phone', label: 'Phone' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'laptop', label: 'Laptop' },
  { id: 'browser', label: 'Browser window' },
];

function deviceElements(d: Device): Element[] {
  const gid = Math.random().toString(36).slice(2, 10);
  const ink = { type: 'solid' as const, color: '#0B0B0D' };
  const g = <T extends Element>(e: T) => ({ ...e, groupId: gid, name: e.name });
  if (d === 'phone')
    return [
      g(makeShape('rect', { x: 0, y: 0, w: 400, h: 820, radius: 64, fill: ink, name: 'Phone' })),
      g(makeImage({ x: 18, y: 18, w: 364, h: 784, radius: 48, name: 'Screen' })),
      g(makeShape('pill', { x: 140, y: 34, w: 120, h: 32, fill: ink, name: 'Camera' })),
    ];
  if (d === 'tablet')
    return [
      g(makeShape('rect', { x: 0, y: 0, w: 900, h: 660, radius: 48, fill: ink, name: 'Tablet' })),
      g(makeImage({ x: 30, y: 30, w: 840, h: 600, radius: 20, name: 'Screen' })),
    ];
  if (d === 'laptop')
    return [
      g(makeShape('rect', { x: 80, y: 0, w: 900, h: 590, radius: 28, fill: ink, name: 'Lid' })),
      g(makeImage({ x: 104, y: 24, w: 852, h: 534, radius: 6, name: 'Screen' })),
      g(makeShape('rect', { x: 0, y: 590, w: 1060, h: 34, radius: 17, fill: { type: 'solid', color: '#C9CCD6' }, name: 'Base' })),
      g(makeShape('rect', { x: 450, y: 590, w: 160, h: 10, radius: 5, fill: { type: 'solid', color: '#A3A6B2' }, name: 'Opening' })),
    ];
  return [
    g(makeShape('rect', { x: 0, y: 0, w: 1000, h: 680, radius: 20, fill: { type: 'solid', color: '#EDEDF0' }, name: 'Window' })),
    g(makeShape('ellipse', { x: 22, y: 20, w: 16, h: 16, fill: { type: 'solid', color: '#FF4B39' }, name: 'Close' })),
    g(makeShape('ellipse', { x: 46, y: 20, w: 16, h: 16, fill: { type: 'solid', color: '#FFE600' }, name: 'Minimise' })),
    g(makeShape('ellipse', { x: 70, y: 20, w: 16, h: 16, fill: { type: 'solid', color: '#3EDD8A' }, name: 'Zoom' })),
    g(makeShape('pill', { x: 240, y: 13, w: 520, h: 30, fill: { type: 'solid', color: '#FFFFFF' }, name: 'Address bar' })),
    g(makeImage({ x: 12, y: 56, w: 976, h: 612, radius: 10, name: 'Page' })),
  ];
}

function DeviceGlyph({ d }: { d: Device }) {
  const ink = 'currentColor';
  const scr = '#C9C9D3';
  if (d === 'phone')
    return (
      <>
        <rect x="13" y="3" width="14" height="34" rx="3" fill={ink} />
        <rect x="14.5" y="4.5" width="11" height="31" rx="2" fill={scr} />
        <rect x="17.5" y="5.5" width="5" height="1.6" rx="0.8" fill={ink} />
      </>
    );
  if (d === 'tablet')
    return (
      <>
        <rect x="4" y="8" width="32" height="24" rx="2.5" fill={ink} />
        <rect x="5.5" y="9.5" width="29" height="21" rx="1.2" fill={scr} />
      </>
    );
  if (d === 'laptop')
    return (
      <>
        <rect x="7" y="9" width="26" height="17" rx="1.6" fill={ink} />
        <rect x="8.2" y="10.2" width="23.6" height="14.6" rx="0.6" fill={scr} />
        <rect x="4" y="26" width="32" height="2.4" rx="1.2" fill="#A3A6B2" />
      </>
    );
  return (
    <>
      <rect x="3" y="8" width="34" height="24" rx="2" fill="#E4E4E9" />
      <circle cx="6" cy="10.6" r="0.9" fill="#FF4B39" />
      <circle cx="8.6" cy="10.6" r="0.9" fill="#FFE600" />
      <circle cx="11.2" cy="10.6" r="0.9" fill="#3EDD8A" />
      <rect x="3.6" y="13" width="32.8" height="18.4" rx="1" fill={scr} />
    </>
  );
}

const SHAPE_COLORS = [COBALT, '#FF4B39', '#FFE600', '#3EDD8A', '#FF3C8E', '#0B0B0D', '#9AA2EA', '#0AA0FF'];

const SHAPE_TABS: [ShapeGroup | 'all', string][] = [
  ['all', 'All'],
  ['basic', 'Basic'],
  ['flowchart', 'Flowchart'],
  ['arrows', 'Arrows'],
  ['organic', 'Organic'],
];

const ARCH_TABS: [ArchIcon['group'] | 'all', string][] = [
  ['all', 'All (24)'],
  ['infra', 'Infra'],
  ['data', 'Data & AI'],
  ['app', 'Apps & Auth'],
];

export default function ElementsPanel() {
  const editor = useEditor();
  const [q, setQ] = useState('');
  const [all, setAll] = useState<string | null>(null);
  const [shapeTab, setShapeTab] = useState<ShapeGroup | 'all'>('all');
  const [archTab, setArchTab] = useState<ArchIcon['group'] | 'all'>('all');

  if (q.trim()) return <IconSearch q={q} setQ={setQ} />;
  if (all === 'shapes') return <AllShapes back={() => setAll(null)} />;

  const visibleShapes =
    shapeTab === 'all' ? SHAPE_KINDS.slice(0, 12) : SHAPE_KINDS.filter((s) => s.group === shapeTab);
  const visibleArch = archTab === 'all' ? ARCH_ICONS : ARCH_ICONS.filter((a) => a.group === archTab);

  const lines: { label: string; patch: Partial<LineElement> }[] = [
    { label: 'Line', patch: {} },
    { label: 'Arrow', patch: { end: 'arrow' } },
    { label: 'Pointer', patch: { end: 'triangle' } },
    { label: 'Two-way', patch: { start: 'arrow', end: 'arrow' } },
    { label: 'Dashed arrow', patch: { dash: 'dash', end: 'triangle' } },
    { label: 'Dotted', patch: { dash: 'dot', width: 6 } },
    { label: 'Both ends', patch: { start: 'circle', end: 'circle' } },
    { label: 'Bend', patch: { curve: 40, end: 'arrow', h: 120 } },
  ];
  const frames: ShapeKind[] = ['rect', 'ellipse', 'arch', 'squircle', 'blob', 'heart', 'star', 'hexagon', 'flower', 'triangle', 'diamond', 'cloud', 'shield', 'chamfer', 'note', 'banner'];
  const charts: ChartElement['kind'][] = ['column', 'bar', 'line', 'area', 'pie', 'donut', 'progress'];

  return (
    <>
      <Search value={q} onChange={setQ} placeholder="Search shapes, icons & cloud logos" />

      <Section title={`Shapes (${SHAPE_KINDS.length})`} action={<button onClick={() => setAll('shapes')}>See all</button>}>
        <div className="chips" style={{ margin: '0 0 8px' }}>
          {SHAPE_TABS.map(([id, label]) => (
            <button key={id} className={`chip font-mini-chip ${shapeTab === id ? 'is-on' : ''}`} onClick={() => setShapeTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid-4">
          {visibleShapes.map((s, i) => {
            const item: LibraryItem = { kind: 'shape', shape: s.kind, color: SHAPE_COLORS[i % SHAPE_COLORS.length] };
            return (
              <button key={s.kind} className="shape-tile" title={s.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                <svg viewBox="0 0 40 40">
                  <ShapeGlyph kind={s.kind} color={item.color!} />
                </svg>
              </button>
            );
          })}
        </div>
        <button className="btn btn-ink btn-block" style={{ height: 36, marginTop: 10 }} onClick={() => editor.ui.set({ tool: 'pen', penEditId: null, selection: [] })}>
          <Icon name="bezier" /> Draw your own shape
        </button>
        <p className="hint" style={{ marginTop: 8 }}>
          Click for corners, drag for curves, press P any time. Select two shapes to merge, cut or overlap them.
        </p>
      </Section>

      <Section title="Lines and connectors">
        <div className="grid-4">
          {lines.map((l) => {
            const el = makeLine({ w: 400, ...l.patch });
            const item: LibraryItem = { kind: 'elements', elements: [el] };
            return (
              <button key={l.label} className="shape-tile" title={l.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                <svg viewBox="0 0 40 40">
                  <path
                    d={l.patch.curve ? 'M6 30 Q20 4 34 30' : 'M6 20 H34'}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={l.patch.width ? 5 : 2.4}
                    strokeDasharray={l.patch.dash === 'dash' ? '6 4' : l.patch.dash === 'dot' ? '0.1 5' : undefined}
                    strokeLinecap="round"
                  />
                  {l.patch.start === 'arrow' ? <path d="M12 14 L6 20 L12 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /> : null}
                  {l.patch.end === 'arrow' ? <path d={l.patch.curve ? 'M28 23 L34 30 L26 31' : 'M28 14 L34 20 L28 26'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /> : null}
                  {l.patch.end === 'triangle' ? <path d="M28 14 L36 20 L28 26 Z" fill="currentColor" /> : null}
                  {l.patch.start === 'circle' ? (
                    <>
                      <circle cx="6" cy="20" r="3.4" fill="currentColor" />
                      <circle cx="34" cy="20" r="3.4" fill="currentColor" />
                    </>
                  ) : null}
                </svg>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Diagram starters">
        <p className="hint" style={{ margin: '-2px 0 8px' }}>
          Editable flows with live sticky connectors — drag any node and its arrows follow.
        </p>
        <div className="diagram-starter-grid">
          {DIAGRAM_STARTERS.map((d) => {
            const item = (): LibraryItem => ({ kind: 'elements', elements: d.build() });
            return (
              <button key={d.id} className="diagram-starter-card" onClick={() => addLibraryItem(editor, item())} {...dragProps(item)}>
                <span className="diagram-starter-name">{d.name}</span>
                <span className="diagram-starter-blurb">{d.blurb}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Flowchart & diagram blocks">
        <div className="grid-3">
          {DIAGRAM_NODES.map((n) => {
            const item = (): LibraryItem => ({ kind: 'elements', elements: buildDiagramNode(n) });
            return (
              <button key={n.id} className="diagram-node-tile" title={n.label} onClick={() => addLibraryItem(editor, item())} {...dragProps(item)}>
                <svg viewBox="0 0 40 30" width="38" height="28">
                  <path
                    d={shapePath(n.shape, 36, 26, n.radius ? Math.min(4, n.radius / 3) : 0)}
                    transform="translate(2 2)"
                    fill={n.fill}
                    stroke={n.stroke}
                    strokeWidth="2"
                  />
                </svg>
                <span>{n.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Architecture & cloud icons">
        <div className="chips" style={{ margin: '0 0 8px' }}>
          {ARCH_TABS.map(([id, label]) => (
            <button key={id} className={`chip font-mini-chip ${archTab === id ? 'is-on' : ''}`} onClick={() => setArchTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid-4">
          {visibleArch.map((a) => {
            const item: LibraryItem = { kind: 'svg', svg: a.svg, name: a.label, source: `designer-arch:${a.id}`, w: 180, h: 180 };
            return (
              <button key={a.id} className="arch-icon-tile" title={a.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                <span className="arch-icon-svg" dangerouslySetInnerHTML={{ __html: a.svg.replace('<svg', '<svg width="100%" height="100%"') }} />
                <span className="arch-icon-label">{a.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Collage grids">
        <div className="grid-3">
          {GRIDS.map((g, i) => {
            const item = (): LibraryItem => ({ kind: 'elements', elements: gridElements(g) });
            return (
              <button key={i} className="shape-tile" title="Collage grid" onClick={() => addLibraryItem(editor, item())} {...dragProps(item)}>
                <svg viewBox="0 0 40 40">
                  {g.map(([x, y, w, h], j) => (
                    <rect key={j} x={4 + x * 32 + 1} y={4 + y * 32 + 1} width={w * 32 - 2} height={h * 32 - 2} rx="1.5" fill="#C9C9D3" />
                  ))}
                </svg>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Device frames">
        <p className="hint" style={{ margin: '-2px 0 8px' }}>
          Drop a screenshot onto the screen.
        </p>
        <div className="grid-4">
          {DEVICES.map((d) => {
            const item = (): LibraryItem => ({ kind: 'elements', elements: deviceElements(d.id) });
            return (
              <button key={d.id} className="shape-tile" title={d.label} onClick={() => addLibraryItem(editor, item())} {...dragProps(item)}>
                <svg viewBox="0 0 40 40">
                  <DeviceGlyph d={d.id} />
                </svg>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Photo frames">
        <p className="hint" style={{ margin: '-2px 0 8px' }}>
          Drop a photo onto a frame and it fills the shape.
        </p>
        <div className="grid-4">
          {frames.map((k) => {
            const item: LibraryItem = { kind: 'elements', elements: [makeImage({ w: 400, h: k === 'arch' ? 520 : 400, mask: k === 'rect' ? null : k, radius: k === 'rect' ? 24 : 0 })] };
            return (
              <button key={k} className="shape-tile" title="Frame" onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                <svg viewBox="0 0 40 40">
                  <path d={shapePath(k, 40, 40, k === 'rect' ? 6 : 4)} fill="#D6D6DE" />
                  <path d="M10 28 l7 -8 l5 5 l4 -4 l6 7 z" fill="#A6A6B2" />
                </svg>
              </button>
            );
          })}
        </div>
      </Section>

      {(['Characters', 'Voxel', 'Glass'] as const).map((g) => (
        <Section key={g} title={g === 'Voxel' ? 'Voxel objects' : g === 'Glass' ? 'Glass shapes' : 'Characters'}>
          <div className="grid-3">
            {STICKERS.filter((s) => s.group === g).map((s) => {
              const item: LibraryItem = { kind: 'photo', url: s.url, name: s.name, w: s.w, h: s.h, credit: 'DESIGNER library' };
              return (
                <button key={s.url} className="shape-tile" title={s.name} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                  <img src={s.url} alt={s.name} style={{ width: '78%', height: '78%', objectFit: 'contain' }} loading="lazy" />
                </button>
              );
            })}
          </div>
        </Section>
      ))}

      <Section title="Graphics" action={<button onClick={() => setQ('sparkle')}>Search</button>}>
        <IconRow query="doodle" />
        <IconRow query="emoji face" collection="fluent-emoji-flat" />
        <IconRow query="arrow" collection="ph" />
      </Section>

      <Section title="Charts">
        <div className="grid-4">
          {charts.map((k) => {
            const item: LibraryItem = { kind: 'elements', elements: [makeChart(k)] };
            return (
              <button key={k} className="shape-tile" title={k} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                <ChartGlyph kind={k} />
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Tables and codes">
        <div className="grid-2">
          <button className="btn btn-outline" onClick={() => addLibraryItem(editor, { kind: 'elements', elements: [makeTable()] })}>
            <Icon name="table" /> Table
          </button>
          <button className="btn btn-outline" onClick={() => addLibraryItem(editor, { kind: 'elements', elements: [makeQr('https://github.com/jtgsystems/DESIGNER')] })}>
            <Icon name="qr" /> QR code
          </button>
        </div>
      </Section>
    </>
  );
}

function ShapeGlyph({ kind, color }: { kind: ShapeKind; color: string }) {
  const wide: Partial<Record<ShapeKind, [number, number]>> = {
    pill: [40, 16],
    halfcircle: [40, 20],
    ticket: [40, 22],
    arrow: [40, 26],
    arrowLeft: [40, 26],
    arrowDouble: [40, 22],
    arrowUp: [26, 40],
    arrowDown: [26, 40],
    chevron: [40, 28],
    pentagonArrow: [40, 24],
    arch: [30, 40],
    parallelogram: [40, 24],
    trapezoid: [40, 24],
    cylinder: [30, 38],
    document: [36, 30],
    delay: [38, 24],
    display: [40, 24],
    manualInput: [38, 26],
    note: [32, 34],
    banner: [40, 22],
    shield: [32, 38],
    chamfer: [38, 28],
    callout: [38, 32],
  };
  const [w, h] = wide[kind] ?? [36, 36];
  return <path transform={`translate(${(40 - w) / 2} ${(40 - h) / 2})`} d={shapePath(kind, w, h, 3)} fill={color === '#0B0B0D' ? 'currentColor' : color} />;
}

function ChartGlyph({ kind }: { kind: ChartElement['kind'] }) {
  const c = COBALT;
  const r = '#FF4B39';
  return (
    <svg viewBox="0 0 40 40">
      {kind === 'column' ? (
        <>
          <rect x="7" y="20" width="6" height="14" rx="1.5" fill={c} />
          <rect x="17" y="10" width="6" height="24" rx="1.5" fill={r} />
          <rect x="27" y="15" width="6" height="19" rx="1.5" fill={c} />
        </>
      ) : kind === 'bar' ? (
        <>
          <rect x="6" y="7" width="16" height="6" rx="1.5" fill={c} />
          <rect x="6" y="17" width="26" height="6" rx="1.5" fill={r} />
          <rect x="6" y="27" width="20" height="6" rx="1.5" fill={c} />
        </>
      ) : kind === 'line' || kind === 'area' ? (
        <>
          {kind === 'area' ? <path d="M5 30 L14 20 L22 24 L35 9 L35 34 L5 34 Z" fill={c} opacity=".25" /> : null}
          <path d="M5 30 L14 20 L22 24 L35 9" fill="none" stroke={c} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        </>
      ) : kind === 'progress' ? (
        <>
          <circle cx="20" cy="20" r="12" fill="none" stroke="#D9D9DF" strokeWidth="5" />
          <circle cx="20" cy="20" r="12" fill="none" stroke={c} strokeWidth="5" strokeDasharray="54 100" transform="rotate(-90 20 20)" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="20" cy="20" r="14" fill={c} />
          <path d="M20 20 L20 6 A14 14 0 0 1 33 25 Z" fill={r} />
          <path d="M20 20 L33 25 A14 14 0 0 1 22 34 Z" fill="#FFE600" />
          {kind === 'donut' ? <circle cx="20" cy="20" r="7" fill="#EDEDF0" /> : null}
        </>
      )}
    </svg>
  );
}

const GROUP_TITLES: [ShapeGroup, string][] = [
  ['basic', 'Basic shapes'],
  ['flowchart', 'Flowchart & diagrams'],
  ['arrows', 'Arrows & steps'],
  ['organic', 'Badges & organic'],
];

function AllShapes({ back }: { back: () => void }) {
  const editor = useEditor();
  return (
    <>
      <button className="btn btn-sm" onClick={back} style={{ marginBottom: 6 }}>
        <Icon name="chevron-left" /> Elements
      </button>
      {GROUP_TITLES.map(([group, title]) => {
        const items = SHAPE_KINDS.filter((s) => s.group === group);
        return (
          <Section key={group} title={`${title} (${items.length})`}>
            <div className="grid-4">
              {items.map((s, i) => {
                const item: LibraryItem = { kind: 'shape', shape: s.kind, color: SHAPE_COLORS[i % SHAPE_COLORS.length] };
                return (
                  <button key={s.kind} className="shape-tile" title={s.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                    <svg viewBox="0 0 40 40">
                      <ShapeGlyph kind={s.kind} color={item.color!} />
                    </svg>
                  </button>
                );
              })}
            </div>
          </Section>
        );
      })}
    </>
  );
}

function IconRow({ query, collection }: { query: string; collection?: string }) {
  const editor = useEditor();
  const [icons, setIcons] = useState<string[]>([]);
  useEffect(() => {
    searchIcons(query, 8, collection).then(setIcons).catch(() => setIcons([]));
  }, [query, collection]);
  if (!icons.length) return null;
  return (
    <div className="grid-4" style={{ marginBottom: 8 }}>
      {icons.map((id) => (
        <IconTile key={id} id={id} onAdd={(item) => addLibraryItem(editor, item)} />
      ))}
    </div>
  );
}

function IconTile({ id, onAdd }: { id: string; onAdd: (item: LibraryItem) => void }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    iconSvg(id).then(setSvg).catch(() => setSvg(null));
  }, [id]);
  const item = (): LibraryItem => ({ kind: 'svg', svg: svg ?? '', name: id, source: `iconify:${id}`, w: 200, h: 200 });
  return (
    <button className="shape-tile" title={id} disabled={!svg} onClick={() => svg && onAdd(item())} {...dragProps(item)}>
      {svg ? <span style={{ width: '58%', height: '58%', display: 'block' }} dangerouslySetInnerHTML={{ __html: svg.replace('<svg', '<svg width="100%" height="100%"') }} /> : null}
    </button>
  );
}

function IconSearch({ q, setQ }: { q: string; setQ: (v: string) => void }) {
  const editor = useEditor();
  const [icons, setIcons] = useState<string[] | null>(null);
  const [set, setSet] = useState<string>('');
  useEffect(() => {
    setIcons(null);
    const t = setTimeout(() => searchIcons(q, 96, set || undefined).then(setIcons).catch(() => setIcons([])), 220);
    return () => clearTimeout(t);
  }, [q, set]);
  const ql = q.trim().toLowerCase();
  const localArch = ARCH_ICONS.filter((a) => a.label.toLowerCase().includes(ql) || a.id.includes(ql));
  const localShapes = SHAPE_KINDS.filter((s) => s.label.toLowerCase().includes(ql) || s.group.includes(ql));

  const sets: [string, string][] = [
    ['', 'Everything'],
    ['lucide', 'Lucide'],
    ['simple-icons', 'Brand / Cloud'],
    ['carbon', 'IBM Carbon'],
    ['ph', 'Phosphor'],
    ['tabler', 'Tabler'],
    ['fluent-emoji-flat', 'Emoji'],
    ['pixelarticons', 'Pixel'],
  ];
  return (
    <>
      <Search value={q} onChange={setQ} placeholder="Search shapes, icons & cloud logos" />
      <div className="chips" style={{ margin: '10px 0 12px' }}>
        {sets.map(([id, label]) => (
          <button key={id} className={`chip ${set === id ? 'is-on' : ''}`} onClick={() => setSet(id)}>
            {label}
          </button>
        ))}
      </div>
      {!set && localShapes.length ? (
        <Section title={`Built-in shapes (${localShapes.length})`}>
          <div className="grid-4">
            {localShapes.map((s, i) => {
              const item: LibraryItem = { kind: 'shape', shape: s.kind, color: SHAPE_COLORS[i % SHAPE_COLORS.length] };
              return (
                <button key={s.kind} className="shape-tile" title={s.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                  <svg viewBox="0 0 40 40">
                    <ShapeGlyph kind={s.kind} color={item.color!} />
                  </svg>
                </button>
              );
            })}
          </div>
        </Section>
      ) : null}
      {!set && localArch.length ? (
        <Section title={`Offline architecture icons (${localArch.length})`}>
          <div className="grid-4">
            {localArch.map((a) => {
              const item: LibraryItem = { kind: 'svg', svg: a.svg, name: a.label, source: `designer-arch:${a.id}`, w: 180, h: 180 };
              return (
                <button key={a.id} className="arch-icon-tile" title={a.label} onClick={() => addLibraryItem(editor, item)} {...dragProps(item)}>
                  <span className="arch-icon-svg" dangerouslySetInnerHTML={{ __html: a.svg.replace('<svg', '<svg width="100%" height="100%"') }} />
                  <span className="arch-icon-label">{a.label}</span>
                </button>
              );
            })}
          </div>
        </Section>
      ) : null}
      {icons === null ? (
        <div className="hint">Searching online icon sets…</div>
      ) : icons.length ? (
        <Section title="Online icons">
          <div className="grid-4">
            {icons.map((id) => (
              <IconTile key={id} id={id} onAdd={(item) => addLibraryItem(editor, item)} />
            ))}
          </div>
        </Section>
      ) : !localShapes.length && !localArch.length ? (
        <div className="empty">
          <h4>Nothing called “{q}”</h4>
          <span className="hint">Try a simpler word, like server, arrow, database, or cloud.</span>
        </div>
      ) : null}
      <p className="hint" style={{ marginTop: 16 }}>
        Built-in shapes &amp; architecture icons work 100% offline. Online icons come from Iconify’s open source sets (MIT / Apache / CC BY).
      </p>
    </>
  );
}
