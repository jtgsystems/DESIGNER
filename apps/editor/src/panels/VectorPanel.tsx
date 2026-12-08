import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { ImageElement } from '../doc/types';
import { makeSvg } from '../doc/factory';
import { pickFiles } from '../io/upload';
import { Icon } from '../ui/icons';
import { Section, Slider } from './controls';
import { VECTOR_PRESETS, vectorizeSource, type VectorizeOptions, type VectorizeResult } from '../tools/vectorize';

function downloadSvg(svg: string, name: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/\.[^.]+$/, '') || 'vector'}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function VectorPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const selectedImg = useDoc((s) => {
    const el = s.elements[sel[0]];
    return el?.type === 'image' && el.assetId ? (el as ImageElement) : undefined;
  });

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [sourceName, setSourceName] = useState<string>('vectorized');
  const [opts, setOpts] = useState<VectorizeOptions>(VECTOR_PRESETS[0].opts);
  const [activePreset, setActivePreset] = useState<string>('logo');
  const [result, setResult] = useState<VectorizeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const runId = useRef(0);

  const canvasUrl = selectedImg?.assetId ? editor.doc.assetUrl(selectedImg.assetId) : undefined;
  const activeSource: string | File | null = uploadedFile ?? canvasUrl ?? null;

  useEffect(() => {
    if (uploadedFile) {
      setSourceName(uploadedFile.name);
    } else if (selectedImg) {
      setSourceName(selectedImg.name || 'vectorized-photo');
    }
  }, [uploadedFile, selectedImg]);

  // Automatically re-trace whenever source or tuning parameters change (debounced 140ms).
  useEffect(() => {
    if (!activeSource) {
      setResult(null);
      setError(null);
      return;
    }
    const id = ++runId.current;
    setBusy(true);
    setError(null);
    const t = setTimeout(async () => {
      try {
        const res = await vectorizeSource(activeSource, opts);
        if (runId.current !== id) return;
        setResult(res);
      } catch (e) {
        if (runId.current !== id) return;
        setError(e instanceof Error ? e.message : 'Could not vectorize image');
        setResult(null);
      } finally {
        if (runId.current === id) setBusy(false);
      }
    }, 140);
    return () => clearTimeout(t);
  }, [activeSource, opts]);

  const update = (patch: Partial<VectorizeOptions>) => {
    setActivePreset('custom');
    setOpts((prev) => ({ ...prev, ...patch }));
  };

  const pickImage = async () => {
    const [file] = await pickFiles('image/*');
    if (file) setUploadedFile(file);
  };

  const placeOnCanvas = (replace: boolean) => {
    if (!result) return;
    if (replace && selectedImg && !uploadedFile) {
      const svgEl = makeSvg(result.svg, {
        x: selectedImg.x,
        y: selectedImg.y,
        w: selectedImg.w,
        h: selectedImg.h,
        rotation: selectedImg.rotation,
        name: `${sourceName} (Vector)`,
        source: 'designer-vectorize',
      });
      const pid = editor.s.elementPage[selectedImg.id];
      editor.doc.transact(() => {
        editor.doc.addElement(pid, svgEl);
        editor.doc.deleteElements([selectedImg.id]);
      });
      editor.select([svgEl.id]);
      editor.toast('Replaced photo with editable vector SVG');
      return;
    }
    const maxDim = Math.min(editor.s.meta.width, editor.s.meta.height) * 0.55;
    const scale = maxDim / Math.max(result.width, result.height, 1);
    const svgEl = makeSvg(result.svg, {
      w: Math.round(result.width * scale),
      h: Math.round(result.height * scale),
      name: `${sourceName} (Vector)`,
      source: 'designer-vectorize',
    });
    editor.add([svgEl]);
    editor.toast('Added editable vector to canvas');
  };

  const copySvg = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.svg);
      editor.toast('SVG code copied to clipboard');
    } catch {
      editor.toast('Could not access clipboard');
    }
  };

  const previewHtml = useMemo(() => {
    if (!result) return '';
    return result.svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ');
  }, [result]);

  return (
    <>
      <div
        className={`dropzone vector-drop ${over ? 'is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
          if (f) setUploadedFile(f);
        }}
      >
        <div className="row-between" style={{ gap: 8, width: '100%' }}>
          <div style={{ textAlign: 'left', minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 13 }}>
              {uploadedFile ? uploadedFile.name : selectedImg ? `Selected: ${selectedImg.name || 'Photo'}` : 'Image to Vector SVG'}
            </div>
            <div className="hint" style={{ margin: '2px 0 0' }}>
              {activeSource ? 'Live offline vector tracer · ready to export' : 'Select a photo on the page or upload PNG / JPG / WebP'}
            </div>
          </div>
          <button className="btn btn-sm btn-ink" onClick={pickImage}>
            <Icon name="upload" size={13} /> {uploadedFile ? 'Change' : 'Upload'}
          </button>
        </div>
        {uploadedFile && canvasUrl ? (
          <button className="link-btn" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => setUploadedFile(null)}>
            Use selected canvas photo instead
          </button>
        ) : null}
      </div>

      {/* Live vectorized SVG preview box */}
      <div className="vector-preview-stage">
        {result ? (
          <div className="vector-preview-canvas" dangerouslySetInnerHTML={{ __html: previewHtml }} />
        ) : busy ? (
          <span className="hint">Tracing vector paths…</span>
        ) : error ? (
          <span className="hint">{error}</span>
        ) : (
          <div className="vector-empty">
            <Icon name="bezier" size={28} />
            <span>Drop a logo, sketch or photo above to trace crisp export-ready SVG curves</span>
          </div>
        )}
        {busy && result ? <span className="vector-busy-badge">Updating…</span> : null}
      </div>

      {result ? (
        <div className="vector-stats">
          <span>{result.pathCount} layers</span>
          <span>·</span>
          <span>{result.colors.length} colours</span>
          <span>·</span>
          <span>{(result.bytes / 1024).toFixed(1)} KB SVG</span>
        </div>
      ) : null}

      {result && result.colors.length ? (
        <div className="vector-palette" title="Extracted vector palette (recolourable on canvas)">
          {result.colors.map((c) => (
            <i key={c} style={{ background: c }} title={c} />
          ))}
        </div>
      ) : null}

      {result ? (
        <div className="vector-actions">
          <button className="btn btn-primary btn-block" onClick={() => placeOnCanvas(false)}>
            <Icon name="plus" size={14} /> Place vector on canvas
          </button>
          {selectedImg && !uploadedFile ? (
            <button className="btn btn-outline btn-block" onClick={() => placeOnCanvas(true)}>
              <Icon name="bezier" size={14} /> Replace selected photo with vector
            </button>
          ) : null}
          <div className="grid-2">
            <button className="btn btn-ink" onClick={() => downloadSvg(result.svg, sourceName)}>
              <Icon name="download" size={14} /> Export .SVG
            </button>
            <button className="btn btn-outline" onClick={copySvg}>
              <Icon name="duplicate" size={14} /> Copy SVG
            </button>
          </div>
        </div>
      ) : null}

      <Section title="Trace style">
        <div className="chips">
          {VECTOR_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`chip ${activePreset === p.id ? 'is-on' : ''}`}
              onClick={() => {
                setActivePreset(p.id);
                setOpts(p.opts);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Precision & cleanup">
        <div className="seg" style={{ width: '100%', marginBottom: 10 }}>
          <button className={opts.mode === 'color' ? 'is-on' : ''} onClick={() => update({ mode: 'color' })}>
            Multi-colour
          </button>
          <button className={opts.mode === 'mono' ? 'is-on' : ''} onClick={() => update({ mode: 'mono' })}>
            Black &amp; White
          </button>
        </div>

        {opts.mode === 'color' ? (
          <>
            <span className="label">Colours</span>
            <Slider value={opts.colors} min={2} max={24} onChange={(colors) => update({ colors })} />
          </>
        ) : (
          <>
            <span className="label">Ink threshold</span>
            <Slider value={opts.threshold} min={20} max={235} onChange={(threshold) => update({ threshold })} />
          </>
        )}

        <span className="label">Curve smoothness</span>
        <Slider value={Math.round(opts.smoothness * 10)} min={4} max={30} onChange={(v) => update({ smoothness: v / 10 })} />

        <span className="label">Despeckle noise</span>
        <Slider value={opts.despeckle} min={0} max={60} unit="px" onChange={(despeckle) => update({ despeckle })} />

        <span className="label">Trace resolution</span>
        <Slider value={opts.maxSize} min={180} max={640} step={20} unit="px" onChange={(maxSize) => update({ maxSize })} />

        <div className="chips" style={{ marginTop: 10 }}>
          <button className={`chip ${opts.removeBg ? 'is-on' : ''}`} onClick={() => update({ removeBg: !opts.removeBg })}>
            Remove background
          </button>
          <button className={`chip ${opts.outlineOnly ? 'is-on' : ''}`} onClick={() => update({ outlineOnly: !opts.outlineOnly })}>
            Outlines only
          </button>
        </div>
      </Section>
    </>
  );
}
