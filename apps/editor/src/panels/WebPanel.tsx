import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useEditor } from '../editor/Editor';
import { useDoc } from '../editor/hooks';
import { Icon } from '../ui/icons';
import { Section } from './controls';
import { addLibraryItem, dragProps } from './library';
import {
  WEB_COMPONENTS,
  WEB_SECTIONS,
  WEB_STARTERS,
  WEB_THEMES,
  buildWebsiteSection,
  buildWebsiteStarter,
  type WebSectionCategory,
  type WebThemeId,
} from './websiteBlocks';
import { download, safeName } from '../export/exporters';
import { renderWebsiteHtml } from '../export/htmlWebsite';
import { ensureFont } from '../fonts/fonts';
import { useEscape } from '../ui/useEscape';

const VIEWPORTS: { id: string; label: string; w: number; h: number }[] = [
  { id: 'web-desktop', label: 'Desktop', w: 1440, h: 2400 },
  { id: 'web-landing', label: 'Landing', w: 1440, h: 3600 },
  { id: 'web-tablet', label: 'Tablet', w: 834, h: 1600 },
  { id: 'web-mobile', label: 'Mobile', w: 390, h: 1600 },
];

const CATS: [WebSectionCategory | 'all', string][] = [
  ['all', 'All'],
  ['nav', 'Nav'],
  ['hero', 'Hero'],
  ['features', 'Features'],
  ['proof', 'Proof'],
  ['pricing', 'Pricing'],
  ['cta', 'CTA'],
];

const THEMES: WebThemeId[] = ['light', 'dark', 'editorial'];

function LivePreviewModal({
  html,
  title,
  onClose,
  onDownload,
}: {
  html: string;
  title: string;
  onClose: () => void;
  onDownload: () => void;
}) {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  useEscape(onClose);
  const frameWidth = device === 'desktop' ? '100%' : device === 'tablet' ? '768px' : '390px';
  return createPortal(
    <div className="scrim web-preview-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog web-preview-dialog" role="dialog" aria-label="Live Website Preview">
        <div className="dialog-head">
          <div className="row" style={{ gap: 10 }}>
            <Icon name="nav-web" size={18} />
            <h2>{title || 'Website preview'}</h2>
          </div>
          <div className="seg" style={{ width: 250 }}>
            <button className={device === 'desktop' ? 'is-on' : ''} onClick={() => setDevice('desktop')}>
              Desktop
            </button>
            <button className={device === 'tablet' ? 'is-on' : ''} onClick={() => setDevice('tablet')}>
              Tablet
            </button>
            <button className={device === 'mobile' ? 'is-on' : ''} onClick={() => setDevice('mobile')}>
              Mobile
            </button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-sm btn-primary" onClick={onDownload}>
              <Icon name="download" size={13} /> Export .HTML
            </button>
            <button className="icon-btn" onClick={onClose} title="Close preview">
              <Icon name="close" />
            </button>
          </div>
        </div>
        <div className="web-preview-stage">
          <iframe
            title="Live website preview"
            className="web-preview-frame"
            style={{ width: frameWidth }}
            srcDoc={html}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function WebPanel() {
  const editor = useEditor();
  const meta = useDoc((s) => s.meta);
  const [theme, setTheme] = useState<WebThemeId>('light');
  const [cat, setCat] = useState<WebSectionCategory | 'all'>('all');
  const [busy, setBusy] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  const visibleSections = cat === 'all' ? WEB_SECTIONS : WEB_SECTIONS.filter((s) => s.category === cat);

  const applyViewport = (vp: (typeof VIEWPORTS)[number]) => {
    editor.doc.transact(() => {
      editor.doc.setMeta({ width: vp.w, height: vp.h, formatId: vp.id });
    });
    window.dispatchEvent(new Event('tavla:fit'));
    editor.toast(`Canvas set to ${vp.label} (${vp.w} × ${vp.h})`);
  };

  const applyStarter = (starterId: string) => {
    const pageId = editor.state.activePageId ?? editor.s.pageOrder[0];
    if (!pageId) return;
    const built = buildWebsiteStarter(starterId, theme);
    const existing = [...(editor.s.pages[pageId]?.elementIds ?? [])];
    editor.doc.undo.stopCapturing();
    editor.doc.transact(() => {
      if (existing.length) editor.doc.deleteElements(existing);
      editor.doc.setMeta({ width: built.width, height: built.height, formatId: 'web-landing' });
      editor.doc.updatePage(pageId, { background: { type: 'solid', color: built.bg } });
      editor.doc.addElements(pageId, built.elements);
    });
    editor.ui.set({ selection: [], activePageId: pageId, editingTextId: null });
    for (const el of built.elements) {
      if (el.type === 'text') ensureFont(el.fontFamily, el.fontWeight, el.italic);
    }
    window.dispatchEvent(new Event('tavla:fit'));
    editor.toast('Website starter placed — drag or edit any section');
  };

  const buildHtmlNow = async () => {
    setBusy(true);
    try {
      const snap = editor.doc.toSnapshot();
      const pages = snap.pageOrder.filter((id) => !snap.pages[id]?.hidden);
      return await renderWebsiteHtml(editor.doc, snap, pages);
    } finally {
      setBusy(false);
    }
  };

  const openPreview = async () => {
    try {
      const html = await buildHtmlNow();
      setPreviewHtml(html);
    } catch (e) {
      editor.toast(`Preview failed: ${String((e as Error)?.message ?? e)}`);
    }
  };

  const exportHtml = async () => {
    try {
      const html = previewHtml ?? (await buildHtmlNow());
      const name = safeName(editor.s.meta.title);
      download(new Blob([html], { type: 'text/html;charset=utf-8' }), `${name}.html`);
      editor.toast(`Exported ${name}.html`);
    } catch (e) {
      editor.toast(`Export failed: ${String((e as Error)?.message ?? e)}`);
    }
  };

  const copyHtml = async () => {
    try {
      const html = await buildHtmlNow();
      await navigator.clipboard.writeText(html);
      editor.toast('Responsive HTML5 copied to clipboard');
    } catch {
      editor.toast('Could not copy HTML to clipboard');
    }
  };

  return (
    <>
      <div className="web-hero-card">
        <div className="row-between" style={{ gap: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>Drag & Drop Website Studio</div>
            <div className="hint" style={{ margin: '2px 0 0' }}>
              {meta.width} × {meta.height} px · drag sections onto canvas or click to stack
            </div>
          </div>
        </div>
        <div className="web-action-row">
          <button className="btn btn-sm btn-primary" style={{ flex: 1 }} onClick={openPreview} disabled={busy}>
            <Icon name="present" size={13} /> {busy ? 'Building…' : 'Live Preview'}
          </button>
          <button className="btn btn-sm btn-ink" onClick={exportHtml} disabled={busy}>
            <Icon name="download" size={13} /> .HTML
          </button>
          <button className="btn btn-sm btn-outline" onClick={copyHtml} disabled={busy} title="Copy standalone HTML5">
            <Icon name="copy" size={13} />
          </button>
        </div>
      </div>

      <Section title="Page viewport">
        <div className="web-chip-grid">
          {VIEWPORTS.map((vp) => {
            const active = meta.width === vp.w && meta.height === vp.h;
            return (
              <button
                key={vp.id}
                className={`pill-btn web-vp-btn ${active ? 'is-on' : ''}`}
                onClick={() => applyViewport(vp)}
                title={`${vp.w} × ${vp.h} px`}
              >
                {vp.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Website theme">
        <div className="seg" style={{ width: '100%' }}>
          {THEMES.map((tid) => (
            <button key={tid} className={theme === tid ? 'is-on' : ''} onClick={() => setTheme(tid)}>
              {WEB_THEMES[tid].label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={`Drag-and-drop sections (${WEB_SECTIONS.length})`}>
        <div className="web-cat-bar">
          {CATS.map(([id, label]) => (
            <button key={id} className={`pill-btn ${cat === id ? 'is-on' : ''}`} onClick={() => setCat(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid-2" style={{ gap: 8 }}>
          {visibleSections.map((sec) => {
            const makeItem = () => {
              const built = buildWebsiteSection(sec.id, theme);
              return { kind: 'web-section' as const, elements: built.elements, height: built.height };
            };
            return (
              <button
                key={sec.id}
                className="web-section-tile"
                title={`Drag onto page or click to stack: ${sec.label}`}
                {...dragProps(makeItem)}
                onClick={() => addLibraryItem(editor, makeItem())}
              >
                <div className="web-section-thumb" dangerouslySetInnerHTML={{ __html: sec.previewSvg }} />
                <div className="web-section-name">{sec.label}</div>
                <div className="web-section-note">{sec.note}</div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={`UI components (${WEB_COMPONENTS.length})`}>
        <div className="grid-2" style={{ gap: 6 }}>
          {WEB_COMPONENTS.map((comp) => {
            const makeItem = () => ({ kind: 'elements' as const, elements: comp.build(WEB_THEMES[theme]) });
            return (
              <button
                key={comp.id}
                className="web-comp-tile"
                title={`Drag onto page or click to place: ${comp.label}`}
                {...dragProps(makeItem)}
                onClick={() => addLibraryItem(editor, makeItem())}
              >
                <span className="web-comp-name">{comp.label}</span>
                <span className="web-comp-note">{comp.note}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Full website starters">
        <div className="stack" style={{ gap: 6 }}>
          {WEB_STARTERS.map((st) => (
            <button key={st.id} className="web-starter-btn" onClick={() => applyStarter(st.id)}>
              <div className="row-between" style={{ width: '100%' }}>
                <span style={{ fontWeight: 600, fontSize: 12.5 }}>{st.label}</span>
                <span className="hint" style={{ fontSize: 10.5 }}>
                  {st.sections.length} sections
                </span>
              </div>
              <div className="hint" style={{ margin: '2px 0 0', textAlign: 'left', fontSize: 11 }}>
                {st.note}
              </div>
            </button>
          ))}
        </div>
      </Section>

      {previewHtml ? (
        <LivePreviewModal
          html={previewHtml}
          title={meta.title || 'Website preview'}
          onClose={() => setPreviewHtml(null)}
          onDownload={exportHtml}
        />
      ) : null}
    </>
  );
}
