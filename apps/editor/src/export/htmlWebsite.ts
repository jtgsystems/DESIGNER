import type { DesignDoc } from '../doc/design';
import type { DesignSnapshot, Element, Id } from '../doc/types';
import { pageSvg } from './render';
import { safeLink } from '../render/safe';

export interface WebsiteLinkBox {
  href: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WebsiteAnchorPoint {
  id: string;
  y: number;
}

export interface WebsitePageArtifact {
  id: string;
  title: string;
  svg: string;
  bgColor: string;
  links: WebsiteLinkBox[];
  anchors: WebsiteAnchorPoint[];
}

export interface WebsiteHtmlInput {
  title: string;
  width: number;
  height: number;
  pages: WebsitePageArtifact[];
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeWebHref(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#') && /^#[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) return trimmed;
  return safeLink(trimmed) ?? null;
}

export function inferSectionAnchors(elements: Element[]): WebsiteAnchorPoint[] {
  const seen = new Set<string>();
  const out: WebsiteAnchorPoint[] = [];
  const rules: [RegExp, string][] = [
    [/\bfeatures?\b/i, 'features'],
    [/\b(showcase|bento|work|portfolio)\b/i, 'showcase'],
    [/\bpricing\b/i, 'pricing'],
    [/\b(contact|send message|get in touch|lead)\b/i, 'contact'],
    [/\b(faq|frequently asked)\b/i, 'faq'],
    [/\b(about|testimonials?|loved by)\b/i, 'about'],
  ];
  const sorted = [...elements].sort((a, b) => a.y - b.y);
  for (const el of sorted) {
    const text = `${el.name ?? ''} ${el.type === 'text' ? el.text : ''}`;
    for (const [rx, slug] of rules) {
      if (!seen.has(slug) && rx.test(text)) {
        seen.add(slug);
        out.push({ id: slug, y: Math.max(0, el.y) });
      }
    }
  }
  return out;
}

export function buildWebsiteHtml(input: WebsiteHtmlInput): string {
  const title = escHtml(input.title || 'Website');
  const W = Math.max(1, input.width);
  const H = Math.max(1, input.height);
  const firstBg = input.pages[0]?.bgColor || '#ffffff';
  const multi = input.pages.length > 1;

  const navHtml = multi
    ? `<nav class="ds-site-nav" aria-label="Pages">${input.pages
        .map(
          (p, i) =>
            `<a href="#page-${i + 1}" class="ds-site-nav-link">${escHtml(p.title || `Page ${i + 1}`)}</a>`,
        )
        .join('')}</nav>`
    : '';

  const sectionsHtml = input.pages
    .map((p, idx) => {
      const responsiveSvg = p.svg.replace(
        /<svg\b([^>]*)>/,
        (_, attrs: string) =>
          `<svg${attrs.replace(/\s+(width|height)="[^"]*"/g, '')} width="100%" height="100%" preserveAspectRatio="xMidYMin meet">`,
      );
      const anchorsHtml = p.anchors
        .map((a) => {
          const topPct = ((a.y / H) * 100).toFixed(4);
          return `<span id="${escHtml(a.id)}" class="ds-anchor" style="top:${topPct}%" aria-hidden="true"></span>`;
        })
        .join('\n');
      const linksHtml = p.links
        .map((l) => {
          const left = ((l.x / W) * 100).toFixed(4);
          const top = ((l.y / H) * 100).toFixed(4);
          const width = ((l.w / W) * 100).toFixed(4);
          const height = ((l.h / H) * 100).toFixed(4);
          const external = /^https?:\/\//i.test(l.href);
          const target = external ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a class="ds-link" href="${escHtml(l.href)}" aria-label="${escHtml(l.label)}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%"${target}></a>`;
        })
        .join('\n');
      return `<section id="page-${idx + 1}" class="ds-page" style="background:${escHtml(p.bgColor)}">
  <div class="ds-stage">
    ${responsiveSvg}
    ${anchorsHtml}
    ${linksHtml}
  </div>
</section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <meta name="generator" content="DESIGNER Website Studio" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      padding: 0;
      background: ${escHtml(firstBg)};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .ds-site-nav {
      position: sticky;
      top: 0;
      z-index: 40;
      display: flex;
      justify-content: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 10px 16px;
      background: rgba(15, 17, 23, 0.86);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    }
    .ds-site-nav-link {
      color: #f4f6ff;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 999px;
      transition: background 0.15s ease;
    }
    .ds-site-nav-link:hover,
    .ds-site-nav-link:focus-visible {
      background: rgba(255, 255, 255, 0.14);
      outline: none;
    }
    .ds-page {
      width: 100%;
      display: flex;
      justify-content: center;
    }
    .ds-stage {
      position: relative;
      width: 100%;
      max-width: ${W}px;
      aspect-ratio: ${W} / ${H};
      overflow: hidden;
    }
    .ds-stage > svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .ds-anchor {
      position: absolute;
      left: 0;
      width: 1px;
      height: 1px;
      pointer-events: none;
    }
    .ds-link {
      position: absolute;
      display: block;
      z-index: 10;
      border-radius: 10px;
      cursor: pointer;
      transition: background 0.15s ease, box-shadow 0.15s ease;
    }
    .ds-link:hover {
      background: rgba(31, 60, 255, 0.06);
    }
    .ds-link:focus-visible {
      outline: 2px solid #1f3cff;
      outline-offset: 2px;
    }
  </style>
</head>
<body id="top">
  ${navHtml}
  <main>
    ${sectionsHtml}
  </main>
</body>
</html>
`;
}

export async function renderWebsiteHtml(
  doc: DesignDoc,
  snap: DesignSnapshot,
  pageIds: Id[],
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  const ids = pageIds.length ? pageIds : snap.pageOrder;
  const pages: WebsitePageArtifact[] = [];
  for (let i = 0; i < ids.length; i++) {
    const pid = ids[i];
    const page = snap.pages[pid];
    if (!page) continue;
    const svg = await pageSvg(doc, snap, pid, { embedFonts: true });
    const bgColor = page.background.type === 'solid' ? page.background.color : '#ffffff';
    const els: Element[] = [];
    const links: WebsiteLinkBox[] = [];
    for (const eid of page.elementIds) {
      const el = snap.elements[eid];
      if (!el || el.hidden) continue;
      els.push(el);
      const href = sanitizeWebHref(el.link);
      if (href) {
        links.push({
          href,
          label: el.name || (el.type === 'text' ? el.text.slice(0, 60) : href),
          x: el.x,
          y: el.y,
          w: el.w,
          h: el.h,
        });
      }
    }
    pages.push({
      id: pid,
      title: page.name || `Page ${i + 1}`,
      svg,
      bgColor,
      links,
      anchors: inferSectionAnchors(els),
    });
    onProgress?.(i + 1, ids.length);
  }
  return buildWebsiteHtml({
    title: snap.meta.title || 'Website',
    width: snap.meta.width,
    height: snap.meta.height,
    pages,
  });
}
