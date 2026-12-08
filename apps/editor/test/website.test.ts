import { describe, expect, it } from 'vitest';
import {
  WEB_COMPONENTS,
  WEB_SECTIONS,
  WEB_STARTERS,
  WEB_THEMES,
  buildWebsiteSection,
  buildWebsiteStarter,
  type WebThemeId,
} from '../src/panels/websiteBlocks';
import { buildWebsiteHtml, inferSectionAnchors, sanitizeWebHref } from '../src/export/htmlWebsite';
import { FORMATS, formatById } from '../src/doc/formats';

describe('Website Studio blocks & starters', () => {
  it('registers responsive website viewport formats', () => {
    expect(formatById('web-desktop')).toMatchObject({ width: 1440, height: 2400, group: 'Web' });
    expect(formatById('web-landing')).toMatchObject({ width: 1440, height: 3600, group: 'Web' });
    expect(formatById('web-tablet')).toMatchObject({ width: 834, height: 1600, group: 'Web' });
    expect(formatById('web-mobile')).toMatchObject({ width: 390, height: 1600, group: 'Web' });
    expect(FORMATS.filter((f) => f.group === 'Web').length).toBeGreaterThanOrEqual(8);
  });

  it('builds all 12 website sections cleanly across all 3 themes with finite geometry', () => {
    const themes: WebThemeId[] = ['light', 'dark', 'editorial'];
    expect(WEB_SECTIONS.length).toBe(12);
    for (const sec of WEB_SECTIONS) {
      expect(sec.previewSvg).toContain('<svg');
      expect(sec.height).toBeGreaterThan(50);
      for (const tid of themes) {
        const { elements, height } = buildWebsiteSection(sec.id, tid);
        expect(height).toBe(sec.height);
        expect(elements.length).toBeGreaterThan(0);
        for (const el of elements) {
          expect(Number.isFinite(el.x)).toBe(true);
          expect(Number.isFinite(el.y)).toBe(true);
          expect(Number.isFinite(el.w)).toBe(true);
          expect(Number.isFinite(el.h)).toBe(true);
          expect(el.w).toBeGreaterThan(0);
          expect(el.h).toBeGreaterThan(0);
        }
      }
    }
  });

  it('builds all 10 UI components and 4 full website starters stacked sequentially without negative coords', () => {
    expect(WEB_COMPONENTS.length).toBe(10);
    for (const comp of WEB_COMPONENTS) {
      const els = comp.build(WEB_THEMES.light);
      expect(els.length).toBeGreaterThan(0);
      for (const el of els) {
        expect(el.w).toBeGreaterThan(0);
        expect(el.h).toBeGreaterThan(0);
      }
    }

    expect(WEB_STARTERS.length).toBe(4);
    for (const st of WEB_STARTERS) {
      const built = buildWebsiteStarter(st.id);
      expect(built.width).toBe(1440);
      expect(built.height).toBeGreaterThan(1800);
      expect(built.elements.length).toBeGreaterThan(25);
      for (const el of built.elements) {
        expect(el.y).toBeGreaterThanOrEqual(0);
      }
      const anchors = inferSectionAnchors(built.elements);
      expect(anchors.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('Responsive HTML5 Website Exporter', () => {
  it('sanitizes links strictly (allows https, mailto, safe #anchors; blocks javascript:)', () => {
    expect(sanitizeWebHref('#pricing')).toBe('#pricing');
    expect(sanitizeWebHref('https://example.com/demo')).toBe('https://example.com/demo');
    expect(sanitizeWebHref('mailto:hi@example.com')).toBe('mailto:hi@example.com');
    expect(sanitizeWebHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeWebHref('#bad<script>')).toBeNull();
  });

  it('emits valid responsive HTML5 with clickable overlay links, anchors, multi-page nav, and escaped title', () => {
    const html = buildWebsiteHtml({
      title: 'Northstar <Studio> & Co',
      width: 1440,
      height: 2400,
      pages: [
        {
          id: 'p1',
          title: 'Home',
          svg: '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="2400" viewBox="0 0 1440 2400"><rect width="1440" height="2400" fill="#ffffff"/></svg>',
          bgColor: '#ffffff',
          links: [
            { href: '#pricing', label: 'Pricing CTA', x: 100, y: 200, w: 180, h: 48 },
            { href: 'https://example.com', label: 'External', x: 300, y: 200, w: 180, h: 48 },
          ],
          anchors: [{ id: 'pricing', y: 1200 }],
        },
        {
          id: 'p2',
          title: 'About',
          svg: '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="2400" viewBox="0 0 1440 2400"><rect width="1440" height="2400" fill="#090A0F"/></svg>',
          bgColor: '#090A0F',
          links: [],
          anchors: [],
        },
      ],
    });
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<title>Northstar &lt;Studio&gt; &amp; Co</title>');
    expect(html).toContain('class="ds-site-nav"');
    expect(html).toContain('href="#page-2"');
    expect(html).toContain('id="pricing"');
    expect(html).toContain('href="#pricing"');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('aspect-ratio: 1440 / 2400;');
  });
});
