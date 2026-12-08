import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useUI } from '../editor/hooks';
import type { DrawSettings } from '../editor/state';
import { Icon } from '../ui/icons';
import { Section, Slider } from './controls';
import { useBrand } from './brand';
import { COBALT } from '../doc/colors';
import { addLibraryItem, dragProps, type LibraryItem } from './library';
import { SKETCH_PRESETS, sketchStickyElements, type SketchFill } from '../canvas/sketch';

const TOOLS: { id: DrawSettings['tool']; label: string; icon: string }[] = [
  { id: 'pen', label: 'Pen', icon: 'pen' },
  { id: 'sketch', label: 'Sketch', icon: 'bezier' },
  { id: 'marker', label: 'Marker', icon: 'marker' },
  { id: 'highlighter', label: 'Highlight', icon: 'highlighter' },
  { id: 'glow', label: 'Glow', icon: 'glow' },
  { id: 'eraser', label: 'Eraser', icon: 'eraser' },
];

const COLORS = ['#0B0B0D', '#FFFFFF', COBALT, '#0AA0FF', '#FF4B39', '#FF3C8E', '#FFE600', '#3EDD8A', '#9AA2EA', '#7B5CFF', '#FF9F1A', '#8A8A96', '#123B2C', '#F3E2C7'];

const FILL_STYLES: [SketchFill, string][] = [
  ['hachure', 'Hatch'],
  ['crosshatch', 'Cross'],
  ['solid', 'Solid'],
  ['none', 'Hollow'],
];

const ROUGHNESS_MODES: [number, string][] = [
  [0.5, 'Clean'],
  [1.2, 'Sketchy'],
  [2.1, 'Rough'],
];

const STICKY_COLORS = ['#FFE600', '#FFD1E8', '#C9F5DE', '#D6ECFF'];

export default function DrawPanel() {
  const editor = useEditor();
  const draw = useUI((s) => s.draw);
  const tool = useUI((s) => s.tool);
  const brand = useBrand();
  const [fillStyle, setFillStyle] = useState<SketchFill>('hachure');
  const [roughness, setRoughness] = useState(1.2);
  const [fillColor, setFillColor] = useState('#C7D0FF');

  useEffect(() => {
    editor.ui.set({ tool: 'draw', selection: [] });
    return () => {
      if (editor.state.tool === 'draw') editor.ui.set({ tool: 'select' });
    };
  }, [editor]);

  const set = (p: Partial<DrawSettings>) => editor.ui.set({ draw: { ...draw, ...p }, tool: 'draw' });

  const sketchStroke = draw.color === '#FFFFFF' ? '#0B0B0D' : draw.color;

  return (
    <>
      <div className="grid-3" style={{ gap: 6 }}>
        {TOOLS.map((t) => (
          <button key={t.id} className={`effect-tile ${draw.tool === t.id && tool === 'draw' ? 'is-on' : ''}`} onClick={() => set({ tool: t.id })} title={t.label}>
            <span className="face" style={{ fontSize: 0, aspectRatio: '1.35' }}>
              <span style={{ color: t.id === 'eraser' ? 'var(--ink)' : draw.color === '#FFFFFF' ? 'var(--ink)' : draw.color }}>
                <Icon name={t.icon} size={22} />
              </span>
            </span>
            {t.label}
          </button>
        ))}
      </div>

      {draw.tool !== 'eraser' ? (
        <>
          <Section title="Ink">
            <div className="swatches">
              {[...new Set([...brand.colors, ...COLORS])].slice(0, 21).map((c) => (
                <button key={c} className={`swatch ${draw.color === c ? 'is-on' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} />
              ))}
            </div>
          </Section>
          <Section title="Weight">
            <Slider value={draw.width} min={1} max={60} onChange={(width) => set({ width })} />
            <div style={{ height: 48, display: 'grid', placeItems: 'center', background: 'var(--paper)', borderRadius: 12 }}>
              <svg width="220" height="40" viewBox="0 0 220 40">
                <path
                  d="M10 28 C 50 4, 80 36, 110 20 S 170 6, 210 18"
                  fill="none"
                  stroke={draw.color}
                  strokeOpacity={draw.tool === 'highlighter' ? 0.42 : 1}
                  strokeWidth={Math.min(26, draw.tool === 'marker' ? draw.width * 2.2 : draw.tool === 'highlighter' ? draw.width * 3.4 : draw.width)}
                  strokeLinecap={draw.tool === 'highlighter' ? 'square' : 'round'}
                />
                {draw.tool === 'sketch' ? (
                  <path
                    d="M11 26 C 48 7, 82 33, 112 22 S 168 8, 209 16"
                    fill="none"
                    stroke={draw.color}
                    strokeOpacity={0.72}
                    strokeWidth={Math.max(1, Math.min(20, draw.width * 0.72))}
                    strokeLinecap="round"
                  />
                ) : null}
              </svg>
            </div>
          </Section>
        </>
      ) : (
        <p className="hint" style={{ marginTop: 10 }}>
          Drag over drawings to erase them. Other elements stay put.
        </p>
      )}

      <Section title="Hand-drawn sketch (Excalidraw style)">
        <div className="row-between" style={{ gap: 6, marginBottom: 6 }}>
          <span className="hint" style={{ margin: 0 }}>Sloppiness</span>
          <div className="chips" style={{ gap: 4 }}>
            {ROUGHNESS_MODES.map(([r, label]) => (
              <button key={label} className={`chip font-mini-chip ${roughness === r ? 'is-on' : ''}`} onClick={() => setRoughness(r)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="row-between" style={{ gap: 6, marginBottom: 8 }}>
          <span className="hint" style={{ margin: 0 }}>Fill</span>
          <div className="chips" style={{ gap: 4 }}>
            {FILL_STYLES.map(([fs, label]) => (
              <button key={fs} className={`chip font-mini-chip ${fillStyle === fs ? 'is-on' : ''}`} onClick={() => setFillStyle(fs)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {fillStyle !== 'none' ? (
          <div className="chips" style={{ gap: 6, marginBottom: 10 }}>
            {['#C7D0FF', '#FFE699', '#B9F2D4', '#FFC7D9', '#FFCFC7', '#D9CEFF'].map((c) => (
              <button
                key={c}
                className={`swatch ${fillColor === c ? 'is-on' : ''}`}
                style={{ width: 22, height: 22, background: c }}
                onClick={() => setFillColor(c)}
                title={`Fill tint ${c}`}
              />
            ))}
          </div>
        ) : null}
        <div className="grid-3">
          {SKETCH_PRESETS.map((preset) => {
            const svg = preset.svg({
              stroke: sketchStroke,
              fill: fillColor,
              fillStyle,
              roughness,
              strokeWidth: Math.max(2.4, Math.min(6, draw.width * 0.45)),
            });
            const item: LibraryItem = {
              kind: 'svg',
              svg,
              name: preset.label,
              source: `designer-sketch:${preset.id}`,
              w: preset.w,
              h: preset.h,
            };
            return (
              <button
                key={preset.id}
                className="sketch-tile"
                title={`Place ${preset.label}`}
                onClick={() => {
                  editor.ui.set({ tool: 'select' });
                  addLibraryItem(editor, item);
                }}
                {...dragProps(item)}
              >
                <span className="sketch-tile-svg" dangerouslySetInnerHTML={{ __html: svg.replace('<svg', '<svg width="100%" height="100%"') }} />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Whiteboard stickies & tools">
        <div className="grid-4" style={{ marginBottom: 8 }}>
          {STICKY_COLORS.map((c) => {
            const item = (): LibraryItem => ({ kind: 'elements', elements: sketchStickyElements(c) });
            return (
              <button
                key={c}
                className="shape-tile"
                title="Hand-drawn sticky note"
                onClick={() => {
                  editor.ui.set({ tool: 'select' });
                  addLibraryItem(editor, item());
                }}
                {...dragProps(item)}
              >
                <span style={{ width: 28, height: 28, borderRadius: 5, background: c, boxShadow: 'inset 0 0 0 1.5px rgba(11,11,13,0.45)', display: 'block' }} />
              </button>
            );
          })}
        </div>
        <div className="grid-2">
          <button className="btn btn-outline" onClick={() => editor.ui.set({ tool: 'pen', penEditId: null, selection: [] })}>
            <Icon name="bezier" size={14} /> Bezier pen
          </button>
          <button className="btn btn-outline" onClick={() => editor.ui.set({ tool: 'select' })}>
            <Icon name="cursor" size={14} /> Select (Esc)
          </button>
        </div>
      </Section>

      <Section title="Tips">
        <p className="hint" style={{ margin: 0 }}>
          Use <b>Sketch</b> for Excalidraw double-pass ink strokes, or click any hand-drawn shape above to drop editable vector art. Press <kbd>Esc</kbd> to stop drawing.
        </p>
      </Section>
    </>
  );
}
