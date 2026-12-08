import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import {
  FONTS,
  STUDIO_FONTS,
  WEIGHT_NAMES,
  ensureFont,
  fontInfo,
  fontsVersion,
  nearestWeight,
  onFontsChange,
  previewFont,
  searchFonts,
  type FontCategory,
  type FontInfo,
} from '../fonts/fonts';
import { addCustomFont } from '../fonts/custom';
import { pickFiles } from '../io/upload';
import { addLibraryItem } from './library';
import { TEXT_PRESETS } from '../doc/factory';
import { Search, Section, Slider } from './controls';
import { useBrand } from './brand';
import type { TextElement } from '../doc/types';
import { Icon } from '../ui/icons';

type FilterTab = FontCategory | 'all' | 'studio';
type ViewMode = 'cards' | 'list';

const CATS: [FilterTab, string][] = [
  ['all', 'All'],
  ['studio', `Studio (${STUDIO_FONTS.length})`],
  ['sans', 'Sans'],
  ['serif', 'Serif'],
  ['display', 'Display'],
  ['hand', 'Handwritten'],
  ['mono', 'Mono'],
];

const SAMPLE_PRESETS: [string, string][] = [
  ['Headline', 'Design without limits'],
  ['Editorial', 'Modern craft & form'],
  ['Alphabet', 'Aa Bb Cc 0123456789'],
  ['Poster', 'STUDIO EDITION 2026'],
];

// The 'tavla:' localStorage prefix stays on purpose so saved settings survive the rename.
function recent(): string[] {
  try {
    return JSON.parse(localStorage.getItem('tavla:recent-fonts') ?? '[]');
  } catch {
    return [];
  }
}
function pushRecent(f: string) {
  localStorage.setItem('tavla:recent-fonts', JSON.stringify([f, ...recent().filter((x) => x !== f)].slice(0, 8)));
}

export default function FontPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const selectedEl = useDoc((s) => s.elements[sel[0]]);
  const text = selectedEl?.type === 'text' ? (selectedEl as TextElement) : undefined;
  const brand = useBrand();

  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FilterTab>('all');
  const [view, setView] = useState<ViewMode>('cards');
  const [sample, setSample] = useState('');
  const [previewSize, setPreviewSize] = useState(22);
  const [previewWeight, setPreviewWeight] = useState<400 | 700>(400);
  const [previewItalic, setPreviewItalic] = useState(false);
  const [limit, setLimit] = useState(60);
  const [ver, setVer] = useState(fontsVersion);

  useEffect(() => onFontsChange(() => setVer(fontsVersion())) as () => void, []);

  const list = useMemo(() => searchFonts(q, cat), [q, cat, ver]);
  const customFonts = useMemo(() => FONTS.filter((f) => f.source === 'custom'), [ver]);
  useEffect(() => setLimit(view === 'cards' ? 60 : 90), [q, cat, view]);

  // If the user hasn't typed custom preview text, mirror the selected canvas text box (first line)
  // so every font card previews their real headline automatically.
  const selectedSnippet = useMemo(() => {
    const raw = text?.text?.replace(/\s+/g, ' ').trim();
    return raw ? raw.slice(0, 44) : '';
  }, [text?.text]);

  const activeSample = sample.trim() || selectedSnippet || SAMPLE_PRESETS[0][1];

  const choose = (family: string, forcedWeight?: number) => {
    pushRecent(family);
    ensureFont(family, forcedWeight ?? previewWeight, previewItalic).then(() => editor.refitAllText());
    const hasTarget = editor.selected().some((el) => el.type === 'text' || el.type === 'chart' || el.type === 'table');
    if (hasTarget) {
      editor.updateSelected((el) =>
        el.type === 'text'
          ? {
              fontFamily: family,
              fontWeight: nearestWeight(family, forcedWeight ?? el.fontWeight),
            }
          : el.type === 'chart' || el.type === 'table'
            ? { fontFamily: family }
            : null,
      );
      return;
    }
    // No text element selected: drop a ready-to-edit heading onto the page in the chosen font.
    addLibraryItem(editor, {
      kind: 'text',
      patch: {
        ...TEXT_PRESETS.heading,
        text: activeSample,
        fontFamily: family,
        fontWeight: nearestWeight(family, forcedWeight ?? 700),
      },
    });
  };

  const uploadFonts = async () => {
    const files = await pickFiles('.ttf,.otf,.woff,.woff2');
    let lastFamily: string | null = null;
    for (const f of files) {
      try {
        lastFamily = await addCustomFont(f);
        editor.toast(`${lastFamily} added and ready offline`);
      } catch {
        editor.toast(`Could not read ${f.name}`);
      }
    }
    if (lastFamily) choose(lastFamily);
  };

  const current = text?.fontFamily;
  const info = current ? fontInfo(current) : undefined;
  const brandFonts = [...new Set([brand.fonts.heading, brand.fonts.subheading, brand.fonts.body])];
  const recents = recent();

  return (
    <>
      <Search value={q} onChange={setQ} placeholder={`Search ${FONTS.length.toLocaleString('en')} fonts or styles (swiss, luxury, poster…)`} />

      <div className="chips" style={{ margin: '10px 0 8px' }}>
        {CATS.map(([id, label]) => (
          <button key={id} className={`chip ${cat === id ? 'is-on' : ''}`} onClick={() => setCat(id)}>
            {label}
          </button>
        ))}
      </div>

      {/* Live Preview Studio controls */}
      <div className="font-preview-bar">
        <div className="row-between" style={{ gap: 6, marginBottom: 6 }}>
          <span className="font-preview-label">Live preview</span>
          <div className="seg" style={{ height: 24 }}>
            <button className={view === 'cards' ? 'is-on' : ''} onClick={() => setView('cards')} title="Type specimen cards">
              Specimens
            </button>
            <button className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')} title="Compact list">
              Compact
            </button>
          </div>
        </div>
        <div className="field" style={{ height: 32, marginBottom: 6 }}>
          <input
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder={selectedSnippet ? `Mirroring canvas: “${selectedSnippet}”` : 'Type preview text…'}
            aria-label="Preview text"
          />
          {sample ? (
            <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => setSample('')} title="Reset preview text">
              <Icon name="close" size={12} />
            </button>
          ) : null}
        </div>
        <div className="chips" style={{ gap: 4, marginBottom: 8 }}>
          {SAMPLE_PRESETS.map(([label, val]) => (
            <button
              key={label}
              className={`chip font-mini-chip ${sample === val ? 'is-on' : ''}`}
              onClick={() => setSample(sample === val ? '' : val)}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'cards' ? (
          <div className="font-preview-controls">
            <div style={{ flex: 1, minWidth: 0 }}>
              <Slider value={previewSize} min={16} max={34} unit="px" onChange={setPreviewSize} />
            </div>
            <div className="row" style={{ gap: 4 }}>
              <button
                className={`chip font-mini-chip ${previewWeight === 700 ? 'is-on' : ''}`}
                onClick={() => setPreviewWeight((w) => (w === 700 ? 400 : 700))}
                title="Toggle bold specimen preview"
              >
                B
              </button>
              <button
                className={`chip font-mini-chip ${previewItalic ? 'is-on' : ''}`}
                style={{ fontStyle: 'italic' }}
                onClick={() => setPreviewItalic((v) => !v)}
                title="Toggle italic specimen preview"
              >
                I
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <button className="btn btn-outline btn-block" style={{ marginBottom: 8 }} onClick={uploadFonts}>
        <Icon name="upload" size={14} /> Upload custom font (.woff2, .ttf, .otf)
      </button>

      {/* Active font specimen inspector */}
      {info && text ? (
        <div className="font-active-hero">
          <div className="font-active-top">
            <div
              className="font-active-glyph"
              style={{
                fontFamily: `"${info.family}", var(--font)`,
                fontWeight: text.fontWeight,
                fontStyle: text.italic ? 'italic' : 'normal',
              }}
            >
              Aa
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="font-active-name">{info.family}</div>
              <div className="hint" style={{ margin: 0 }}>
                {[info.foundry, info.tag, info.source === 'studio' ? 'Offline' : info.source === 'custom' ? 'Custom' : 'Google']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </div>
          {info.weights.length > 1 ? (
            <div className="chips" style={{ marginTop: 8 }}>
              {info.weights.map((w) => (
                <button
                  key={w}
                  className={`chip ${text.fontWeight === w ? 'is-on' : ''}`}
                  style={{ fontWeight: w, fontFamily: `"${info.family}", var(--font)` }}
                  onClick={() => editor.updateSelected((el) => (el.type === 'text' ? { fontWeight: w } : null))}
                >
                  {WEIGHT_NAMES[w] ?? w}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {!q && cat === 'all' ? (
        <>
          {customFonts.length ? (
            <Section title="Your custom fonts">
              <div className={view === 'cards' ? 'font-cards' : undefined}>
                {customFonts.map((f) => (
                  <FontItem
                    key={'c' + f.family}
                    family={f.family}
                    info={f}
                    on={f.family === current}
                    view={view}
                    sample={activeSample}
                    size={previewSize}
                    weight={previewWeight}
                    italic={previewItalic}
                    onPick={choose}
                  />
                ))}
              </div>
            </Section>
          ) : null}
          <Section title="Brand fonts">
            <div className={view === 'cards' ? 'font-cards' : undefined}>
              {brandFonts.map((f) => (
                <FontItem
                  key={'b' + f}
                  family={f}
                  info={fontInfo(f)}
                  on={f === current}
                  view={view}
                  sample={activeSample}
                  size={previewSize}
                  weight={previewWeight}
                  italic={previewItalic}
                  onPick={choose}
                />
              ))}
            </div>
          </Section>
          {recents.length ? (
            <Section title="Recently used">
              <div className={view === 'cards' ? 'font-cards' : undefined}>
                {recents.map((f) => (
                  <FontItem
                    key={'r' + f}
                    family={f}
                    info={fontInfo(f)}
                    on={f === current}
                    view={view}
                    sample={activeSample}
                    size={previewSize}
                    weight={previewWeight}
                    italic={previewItalic}
                    onPick={choose}
                  />
                ))}
              </div>
            </Section>
          ) : null}
        </>
      ) : null}

      <Section title={q ? `${list.length} results` : cat === 'studio' ? 'Studio pack · offline ready' : 'Studio & all fonts'}>
        <div className={view === 'cards' ? 'font-cards' : undefined}>
          {list.slice(0, limit).map((f) => (
            <FontItem
              key={f.family}
              family={f.family}
              info={f}
              on={f.family === current}
              view={view}
              sample={activeSample}
              size={previewSize}
              weight={previewWeight}
              italic={previewItalic}
              onPick={choose}
            />
          ))}
        </div>
        {list.length > limit ? (
          <button className="btn btn-outline btn-block" style={{ marginTop: 8 }} onClick={() => setLimit((l) => l + 90)}>
            Show more ({list.length - limit} remaining)
          </button>
        ) : null}
      </Section>
    </>
  );
}

interface FontItemProps {
  family: string;
  on: boolean;
  onPick: (f: string, weight?: number) => void;
  info?: FontInfo;
  view: ViewMode;
  sample: string;
  size: number;
  weight: 400 | 700;
  italic: boolean;
}

function FontItem({ family, on, onPick, info, view, sample, size, weight, italic }: FontItemProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const sampleToLoad = view === 'cards' ? sample : undefined;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (info?.source === 'studio' || info?.source === 'custom') {
      previewFont(family);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        previewFont(family, sampleToLoad);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [family, info?.source, sampleToLoad]);

  const badge =
    info?.source === 'custom'
      ? 'Custom'
      : info?.source === 'studio'
        ? info.tag ?? 'Studio'
        : info && info.weights.length > 1
          ? `${info.weights.length} weights`
          : null;

  if (view === 'list') {
    return (
      <button
        ref={ref}
        className="menu-item"
        style={{ height: 42, fontFamily: `"${family}", var(--font)`, fontSize: 17, background: on ? 'var(--cobalt-soft)' : undefined }}
        title={info?.foundry ? `${family} · ${info.foundry}${info.tag ? ` (${info.tag})` : ''}` : family}
        onClick={() => onPick(family)}
      >
        <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{family}</span>
        {badge ? (
          <span className="kbd" style={{ fontFamily: 'var(--font)', maxWidth: 118, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {badge}
          </span>
        ) : null}
        {on ? <Icon name="check" /> : null}
      </button>
    );
  }

  const effectiveWeight = info ? nearestWeight(family, weight) : weight;
  const effectiveItalic = italic && !!info?.italic;

  return (
    <button
      ref={ref}
      className={`font-specimen-card ${on ? 'is-on' : ''}`}
      title={info?.foundry ? `${family} · ${info.foundry}${info.tag ? ` (${info.tag})` : ''}` : family}
      onClick={() => onPick(family, effectiveWeight)}
    >
      <div className="font-specimen-meta">
        <span className="font-specimen-family">{family}</span>
        <span className="font-specimen-right">
          {badge ? <span className="kbd">{badge}</span> : null}
          {info && info.weights.length > 1 ? <span className="font-specimen-wt">{info.weights.length}w</span> : null}
          {on ? <Icon name="check" size={13} /> : null}
        </span>
      </div>
      <div
        className="font-specimen-sample"
        style={{
          fontFamily: `"${family}", var(--font)`,
          fontSize: size,
          fontWeight: effectiveWeight,
          fontStyle: effectiveItalic ? 'italic' : 'normal',
        }}
      >
        {sample}
      </div>
    </button>
  );
}
