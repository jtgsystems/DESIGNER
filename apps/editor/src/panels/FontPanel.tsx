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
import { Search, Section } from './controls';
import { useBrand } from './brand';
import type { TextElement } from '../doc/types';
import { Icon } from '../ui/icons';

type FilterTab = FontCategory | 'all' | 'studio';

const CATS: [FilterTab, string][] = [
  ['all', 'All'],
  ['studio', `Studio (${STUDIO_FONTS.length})`],
  ['sans', 'Sans'],
  ['serif', 'Serif'],
  ['display', 'Display'],
  ['hand', 'Handwritten'],
  ['mono', 'Mono'],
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
  const text = useDoc((s) => s.elements[sel[0]]) as TextElement | undefined;
  const brand = useBrand();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FilterTab>('all');
  const [limit, setLimit] = useState(80);
  const [ver, setVer] = useState(fontsVersion);

  useEffect(() => onFontsChange(() => setVer(fontsVersion())) as () => void, []);

  const list = useMemo(() => searchFonts(q, cat), [q, cat, ver]);
  const customFonts = useMemo(() => FONTS.filter((f) => f.source === 'custom'), [ver]);
  useEffect(() => setLimit(80), [q, cat]);

  const choose = (family: string) => {
    pushRecent(family);
    ensureFont(family).then(() => editor.refitAllText());
    editor.updateSelected((el) =>
      el.type === 'text'
        ? { fontFamily: family, fontWeight: nearestWeight(family, el.fontWeight) }
        : el.type === 'chart' || el.type === 'table'
          ? { fontFamily: family }
          : null,
    );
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
      <div className="chips" style={{ margin: '10px 0 6px' }}>
        {CATS.map(([id, label]) => (
          <button key={id} className={`chip ${cat === id ? 'is-on' : ''}`} onClick={() => setCat(id)}>
            {label}
          </button>
        ))}
      </div>
      <button className="btn btn-outline btn-block" style={{ marginBottom: 8 }} onClick={uploadFonts}>
        <Icon name="upload" size={14} /> Upload custom font (.woff2, .ttf, .otf)
      </button>
      {info && info.weights.length > 1 && text ? (
        <Section title={`${current} weights`}>
          <div className="chips">
            {info.weights.map((w) => (
              <button
                key={w}
                className={`chip ${text.fontWeight === w ? 'is-on' : ''}`}
                style={{ fontWeight: w, fontFamily: `"${current}"` }}
                onClick={() => editor.updateSelected((el) => (el.type === 'text' ? { fontWeight: w } : null))}
              >
                {WEIGHT_NAMES[w] ?? w}
              </button>
            ))}
          </div>
        </Section>
      ) : null}
      {!q && cat === 'all' ? (
        <>
          {customFonts.length ? (
            <Section title="Your custom fonts">
              {customFonts.map((f) => (
                <FontRow key={'c' + f.family} family={f.family} info={f} on={f.family === current} onPick={choose} />
              ))}
            </Section>
          ) : null}
          <Section title="Brand fonts">
            {brandFonts.map((f) => (
              <FontRow key={'b' + f} family={f} info={fontInfo(f)} on={f === current} onPick={choose} />
            ))}
          </Section>
          {recents.length ? (
            <Section title="Recently used">
              {recents.map((f) => (
                <FontRow key={'r' + f} family={f} info={fontInfo(f)} on={f === current} onPick={choose} />
              ))}
            </Section>
          ) : null}
        </>
      ) : null}
      <Section title={q ? `${list.length} results` : cat === 'studio' ? 'Studio pack · offline ready' : 'Studio & all fonts'}>
        {list.slice(0, limit).map((f) => (
          <FontRow key={f.family} family={f.family} info={f} on={f.family === current} onPick={choose} />
        ))}
        {list.length > limit ? (
          <button className="btn btn-outline btn-block" onClick={() => setLimit((l) => l + 120)}>
            Show more
          </button>
        ) : null}
      </Section>
    </>
  );
}

function FontRow({ family, on, onPick, info }: { family: string; on: boolean; onPick: (f: string) => void; info?: FontInfo }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (info?.source === 'studio' || info?.source === 'custom') {
      previewFont(family);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        previewFont(family);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [family, info?.source]);
  const badge =
    info?.source === 'custom'
      ? 'Custom'
      : info?.source === 'studio'
        ? info.tag ?? 'Studio'
        : info && info.weights.length > 1
          ? `${info.weights.length} weights`
          : null;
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
