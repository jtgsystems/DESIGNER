import { makeImage, makeLine, makeShape, makeText } from '../doc/factory';
import type { Element, Fill } from '../doc/types';
import { COBALT } from '../doc/colors';

export type WebThemeId = 'light' | 'dark' | 'editorial';
export type WebSectionCategory = 'nav' | 'hero' | 'features' | 'proof' | 'pricing' | 'cta';

export interface WebTheme {
  id: WebThemeId;
  label: string;
  pageBg: string;
  surface: string;
  surfaceAlt: string;
  cardBg: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  accentSoft: string;
  ctaBg: string;
  ctaInk: string;
  headingFont: string;
  bodyFont: string;
}

export const WEB_THEMES: Record<WebThemeId, WebTheme> = {
  light: {
    id: 'light',
    label: 'Light',
    pageBg: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceAlt: '#F6F7FB',
    cardBg: '#FFFFFF',
    border: '#E2E4EC',
    ink: '#0B0B0D',
    muted: '#5A5E6E',
    accent: COBALT,
    accentInk: '#FFFFFF',
    accentSoft: '#E9EDFF',
    ctaBg: '#0B0B0D',
    ctaInk: '#FFFFFF',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    pageBg: '#090A0F',
    surface: '#090A0F',
    surfaceAlt: '#11131C',
    cardBg: '#151824',
    border: '#262A3B',
    ink: '#F5F7FF',
    muted: '#9BA2B8',
    accent: '#4F6BFF',
    accentInk: '#FFFFFF',
    accentSoft: '#1D2546',
    ctaBg: '#4F6BFF',
    ctaInk: '#FFFFFF',
    headingFont: 'Space Grotesk',
    bodyFont: 'Inter',
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    pageBg: '#F9F6F0',
    surface: '#F9F6F0',
    surfaceAlt: '#F0EBE1',
    cardBg: '#FFFFFF',
    border: '#DDD4C6',
    ink: '#171512',
    muted: '#665E52',
    accent: '#C84B2A',
    accentInk: '#FFFFFF',
    accentSoft: '#F8E3DC',
    ctaBg: '#171512',
    ctaInk: '#F9F6F0',
    headingFont: 'Instrument Serif',
    bodyFont: 'Plus Jakarta Sans',
  },
};

export interface WebSectionSpec {
  id: string;
  label: string;
  category: WebSectionCategory;
  note: string;
  height: number; // natural height at 1440px desktop width
  previewSvg: string;
  build: (theme: WebTheme) => Element[];
}

export interface WebComponentSpec {
  id: string;
  label: string;
  note: string;
  build: (theme: WebTheme) => Element[];
}

export interface WebStarterSpec {
  id: string;
  label: string;
  note: string;
  defaultTheme: WebThemeId;
  sections: string[];
}

const solid = (color: string): Fill => ({ type: 'solid', color });
const border = (color: string, width = 1.5) => ({ color, width, dash: 'solid' as const });
const mkGid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

function band(t: WebTheme, h: number, bg: string, name: string, gid?: string) {
  return makeShape('rect', {
    x: 0,
    y: 0,
    w: 1440,
    h,
    radius: 0,
    fill: solid(bg),
    name,
    groupId: gid,
  });
}

function pillButton(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill: string,
  color: string,
  fontFamily: string,
  link?: string,
  stroke?: string,
  gid?: string,
): Element[] {
  return [
    makeShape('pill', {
      x,
      y,
      w,
      h,
      fill: solid(fill),
      stroke: stroke ? border(stroke, 2) : undefined,
      link,
      name: `${label} button`,
      groupId: gid,
    }),
    makeText({
      x,
      y: y + Math.round((h - 24) / 2),
      w,
      h: 26,
      text: label,
      fontFamily,
      fontSize: 16,
      fontWeight: 600,
      color,
      align: 'center',
      link,
      name: `${label} label`,
      groupId: gid,
    }),
  ];
}

export const WEB_SECTIONS: WebSectionSpec[] = [
  {
    id: 'navbar',
    label: 'Top Navbar',
    category: 'nav',
    note: 'Logo, links & CTA',
    height: 88,
    previewSvg: `<svg viewBox="0 0 120 34" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="116" height="26" rx="4" fill="#F4F5F9" stroke="#D2D6E2"/><rect x="8" y="13" width="18" height="8" rx="2" fill="#181A20"/><rect x="44" y="15" width="10" height="4" rx="2" fill="#9AA0B0"/><rect x="58" y="15" width="10" height="4" rx="2" fill="#9AA0B0"/><rect x="72" y="15" width="10" height="4" rx="2" fill="#9AA0B0"/><rect x="92" y="11" width="20" height="12" rx="6" fill="#1F3CFF"/></svg>`,
    build: (t) => {
      const g = mkGid('nav');
      const links = [
        ['Features', '#features', 520],
        ['Showcase', '#showcase', 650],
        ['Pricing', '#pricing', 790],
        ['Contact', '#contact', 910],
      ] as const;
      return [
        band(t, 88, t.surface, 'Navbar background', g),
        makeLine({ x: 0, y: 86, w: 1440, h: 4, color: t.border, width: 1, dash: 'solid', name: 'Navbar border', groupId: g }),
        makeShape('rect', { x: 80, y: 26, w: 36, h: 36, radius: 10, fill: solid(t.accent), link: '#top', name: 'Brand icon', groupId: g }),
        makeText({ x: 128, y: 31, w: 180, h: 28, text: 'Northstar', fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ink, link: '#top', name: 'Brand name', groupId: g }),
        ...links.map(([text, href, x]) =>
          makeText({ x, y: 33, w: 110, h: 24, text, fontFamily: t.bodyFont, fontSize: 16, fontWeight: 500, color: t.muted, align: 'center', link: href, name: `Nav ${text}`, groupId: g }),
        ),
        ...pillButton(1200, 21, 160, 46, 'Get Started', t.accent, t.accentInk, t.bodyFont, '#contact', undefined, g),
      ];
    },
  },
  {
    id: 'hero-split',
    label: 'Split Hero',
    category: 'hero',
    note: 'Headline, CTAs + image slot',
    height: 620,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="10" y="14" width="22" height="5" rx="2.5" fill="#DCE3FF"/><rect x="10" y="24" width="44" height="7" rx="2" fill="#181A20"/><rect x="10" y="34" width="38" height="7" rx="2" fill="#181A20"/><rect x="10" y="47" width="20" height="9" rx="4.5" fill="#1F3CFF"/><rect x="34" y="47" width="20" height="9" rx="4.5" fill="#FFFFFF" stroke="#C7CCDA"/><rect x="64" y="12" width="46" height="44" rx="5" fill="#E4E7F2"/></svg>`,
    build: (t) => {
      const g = mkGid('hero');
      return [
        band(t, 620, t.surface, 'Hero background', g),
        makeShape('pill', { x: 80, y: 92, w: 220, h: 34, fill: solid(t.accentSoft), name: 'Eyebrow pill', groupId: g }),
        makeText({ x: 80, y: 100, w: 220, h: 20, text: 'NEW · RELEASE 2.0', fontFamily: t.bodyFont, fontSize: 12, fontWeight: 700, letterSpacing: 1.2, color: t.accent, align: 'center', name: 'Eyebrow text', groupId: g }),
        makeText({ x: 80, y: 146, w: 600, h: 170, text: 'Design and ship websites at studio speed.', fontFamily: t.headingFont, fontSize: 64, fontWeight: 700, lineHeight: 1.06, color: t.ink, name: 'Hero headline', groupId: g }),
        makeText({ x: 80, y: 334, w: 540, h: 90, text: 'Drag responsive sections onto your canvas, customize typography and colours, and export clean standalone HTML in one click.', fontFamily: t.bodyFont, fontSize: 20, fontWeight: 400, lineHeight: 1.5, color: t.muted, name: 'Hero subcopy', groupId: g }),
        ...pillButton(80, 450, 196, 56, 'Start Free Trial', t.accent, t.accentInk, t.bodyFont, '#pricing', undefined, g),
        ...pillButton(292, 450, 180, 56, 'View Demo', t.surface, t.ink, t.bodyFont, '#showcase', t.border, g),
        makeImage({ x: 740, y: 76, w: 620, h: 468, radius: 22, name: 'Hero visual (drop photo)', groupId: g }),
      ];
    },
  },
  {
    id: 'hero-centered',
    label: 'Centered SaaS Hero',
    category: 'hero',
    note: 'Big headline + browser slot',
    height: 760,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="44" y="8" width="32" height="5" rx="2.5" fill="#DCE3FF"/><rect x="26" y="16" width="68" height="7" rx="2" fill="#181A20"/><rect x="40" y="26" width="18" height="7" rx="3.5" fill="#1F3CFF"/><rect x="62" y="26" width="18" height="7" rx="3.5" fill="#FFFFFF" stroke="#C7CCDA"/><rect x="18" y="38" width="84" height="24" rx="4" fill="#E4E7F2"/></svg>`,
    build: (t) => {
      const g = mkGid('chero');
      return [
        band(t, 760, t.surface, 'Centered hero background', g),
        makeShape('pill', { x: 580, y: 58, w: 280, h: 34, fill: solid(t.accentSoft), name: 'Announcement pill', groupId: g }),
        makeText({ x: 580, y: 66, w: 280, h: 20, text: 'BUILT FOR MODERN TEAMS', fontFamily: t.bodyFont, fontSize: 12, fontWeight: 700, letterSpacing: 1.1, color: t.accent, align: 'center', name: 'Announcement text', groupId: g }),
        makeText({ x: 220, y: 112, w: 1000, h: 140, text: 'One visual workspace for every web launch.', fontFamily: t.headingFont, fontSize: 68, fontWeight: 700, lineHeight: 1.05, color: t.ink, align: 'center', name: 'Hero title', groupId: g }),
        makeText({ x: 340, y: 260, w: 760, h: 68, text: 'Compose landing pages visually with pixel-sharp typography, drag-and-drop sections, and instant responsive HTML export.', fontFamily: t.bodyFont, fontSize: 20, lineHeight: 1.5, color: t.muted, align: 'center', name: 'Hero subtitle', groupId: g }),
        ...pillButton(524, 344, 188, 54, 'Launch Now', t.accent, t.accentInk, t.bodyFont, '#pricing', undefined, g),
        ...pillButton(728, 344, 188, 54, 'See Features', t.surface, t.ink, t.bodyFont, '#features', t.border, g),
        makeShape('rect', { x: 180, y: 430, w: 1080, h: 292, radius: 18, fill: solid(t.surfaceAlt), stroke: border(t.border, 2), name: 'Browser shell', groupId: g }),
        makeShape('ellipse', { x: 202, y: 446, w: 12, h: 12, fill: solid('#FF5F56'), name: 'Dot red', groupId: g }),
        makeShape('ellipse', { x: 222, y: 446, w: 12, h: 12, fill: solid('#FFBD2E'), name: 'Dot yellow', groupId: g }),
        makeShape('ellipse', { x: 242, y: 446, w: 12, h: 12, fill: solid('#27C93F'), name: 'Dot green', groupId: g }),
        makeImage({ x: 196, y: 472, w: 1048, h: 234, radius: 10, name: 'Product screenshot slot', groupId: g }),
      ];
    },
  },
  {
    id: 'features-3col',
    label: '3-Column Features',
    category: 'features',
    note: 'Title + 3 feature cards',
    height: 460,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="34" y="10" width="52" height="6" rx="2" fill="#181A20"/><rect x="10" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="45" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="80" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="15" y="29" width="8" height="8" rx="2" fill="#1F3CFF"/><rect x="50" y="29" width="8" height="8" rx="2" fill="#1F3CFF"/><rect x="85" y="29" width="8" height="8" rx="2" fill="#1F3CFF"/></svg>`,
    build: (t) => {
      const g = mkGid('feat3');
      const cards = [
        ['01', 'Visual Drag & Drop', 'Arrange full-width sections, cards, and callouts directly on the page with smart snapping guides.'],
        ['02', 'Studio Typography', 'Pair 40+ built-in offline studio fonts with crisp vertical rhythm and instant theme consistency.'],
        ['03', 'One-Click HTML Export', 'Download a standalone responsive HTML5 file with embedded fonts and working navigation links.'],
      ];
      const out: Element[] = [
        band(t, 460, t.surfaceAlt, 'Features background', g),
        makeText({ x: 80, y: 56, w: 720, h: 52, text: 'Everything you need to launch faster', fontFamily: t.headingFont, fontSize: 40, fontWeight: 700, color: t.ink, name: 'Features heading', groupId: g }),
      ];
      cards.forEach(([num, title, body], i) => {
        const x = 80 + i * 436;
        out.push(
          makeShape('rect', { x, y: 136, w: 408, h: 264, radius: 18, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: `Feature card ${i + 1}`, groupId: g }),
          makeShape('rect', { x: x + 28, y: 164, w: 46, h: 46, radius: 12, fill: solid(t.accentSoft), name: `Badge ${i + 1}`, groupId: g }),
          makeText({ x: x + 28, y: 175, w: 46, h: 24, text: num, fontFamily: t.headingFont, fontSize: 18, fontWeight: 700, color: t.accent, align: 'center', name: `Num ${i + 1}`, groupId: g }),
          makeText({ x: x + 28, y: 230, w: 352, h: 34, text: title, fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ink, name: `Title ${i + 1}`, groupId: g }),
          makeText({ x: x + 28, y: 274, w: 352, h: 100, text: body, fontFamily: t.bodyFont, fontSize: 16, lineHeight: 1.55, color: t.muted, name: `Body ${i + 1}`, groupId: g }),
        );
      });
      return out;
    },
  },
  {
    id: 'bento-grid',
    label: 'Bento Feature Grid',
    category: 'features',
    note: 'Asymmetric 2+1 showcase',
    height: 540,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="10" y="10" width="60" height="48" rx="5" fill="#E4E7F2"/><rect x="74" y="10" width="36" height="22" rx="5" fill="#1F3CFF"/><rect x="74" y="36" width="36" height="22" rx="5" fill="#FFFFFF" stroke="#D2D6E2"/></svg>`,
    build: (t) => {
      const g = mkGid('bento');
      return [
        band(t, 540, t.surface, 'Bento background', g),
        makeShape('rect', { x: 80, y: 48, w: 760, h: 444, radius: 22, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Bento main card', groupId: g }),
        makeText({ x: 116, y: 80, w: 688, h: 42, text: 'Pixel-accurate canvas to live browser', fontFamily: t.headingFont, fontSize: 30, fontWeight: 700, color: t.ink, name: 'Bento headline', groupId: g }),
        makeImage({ x: 116, y: 140, w: 688, h: 318, radius: 14, name: 'Bento showcase image', groupId: g }),
        makeShape('rect', { x: 868, y: 48, w: 492, h: 208, radius: 22, fill: solid(t.accent), name: 'Bento accent card', groupId: g }),
        makeText({ x: 904, y: 82, w: 420, h: 42, text: '100% Offline Ready', fontFamily: t.headingFont, fontSize: 28, fontWeight: 700, color: t.accentInk, name: 'Accent card title', groupId: g }),
        makeText({ x: 904, y: 132, w: 420, h: 90, text: 'Zero vendor lock-in. Export a single HTML file you can host anywhere in seconds.', fontFamily: t.bodyFont, fontSize: 17, lineHeight: 1.5, color: t.accentInk, name: 'Accent card copy', groupId: g }),
        makeShape('rect', { x: 868, y: 284, w: 492, h: 208, radius: 22, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Bento secondary card', groupId: g }),
        makeText({ x: 904, y: 318, w: 420, h: 42, text: 'Clickable Navigation', fontFamily: t.headingFont, fontSize: 28, fontWeight: 700, color: t.ink, name: 'Secondary title', groupId: g }),
        makeText({ x: 904, y: 368, w: 420, h: 90, text: 'Attach URLs or #section anchors to any button, navbar link, or card.', fontFamily: t.bodyFont, fontSize: 17, lineHeight: 1.5, color: t.muted, name: 'Secondary copy', groupId: g }),
      ];
    },
  },
  {
    id: 'stats-strip',
    label: 'Stats / Metrics Bar',
    category: 'proof',
    note: '4 bold KPI numbers',
    height: 220,
    previewSvg: `<svg viewBox="0 0 120 44" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="116" height="36" rx="4" fill="#11131C"/><rect x="12" y="14" width="18" height="8" rx="2" fill="#FFFFFF"/><rect x="38" y="14" width="18" height="8" rx="2" fill="#FFFFFF"/><rect x="64" y="14" width="18" height="8" rx="2" fill="#FFFFFF"/><rect x="90" y="14" width="18" height="8" rx="2" fill="#FFFFFF"/></svg>`,
    build: (t) => {
      const g = mkGid('stats');
      const items = [
        ['99.98%', 'Uptime SLA'],
        ['42 ms', 'Median latency'],
        ['120K+', 'Pages shipped'],
        ['4.9 ★', 'Customer rating'],
      ];
      const out: Element[] = [band(t, 220, t.ctaBg, 'Metrics band', g)];
      items.forEach(([val, lbl], i) => {
        const x = 80 + i * 326;
        out.push(
          makeText({ x, y: 60, w: 300, h: 60, text: val, fontFamily: t.headingFont, fontSize: 48, fontWeight: 700, color: t.ctaInk, align: 'center', name: `KPI ${i + 1}`, groupId: g }),
          makeText({ x, y: 128, w: 300, h: 28, text: lbl, fontFamily: t.bodyFont, fontSize: 16, fontWeight: 500, color: t.ctaInk, opacity: 0.78, align: 'center', name: `KPI label ${i + 1}`, groupId: g }),
        );
      });
      return out;
    },
  },
  {
    id: 'testimonials',
    label: 'Testimonials (3-Card)',
    category: 'proof',
    note: 'Quotes, stars & authors',
    height: 440,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="36" y="10" width="48" height="6" rx="2" fill="#181A20"/><rect x="10" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="45" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="80" y="24" width="30" height="34" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/></svg>`,
    build: (t) => {
      const g = mkGid('testi');
      const quotes = [
        ['“We rebuilt our entire product site in an afternoon and exported clean HTML straight to production.”', 'Maya Lin', 'Head of Design, Vela'],
        ['“Drag-and-drop sections with real studio fonts saved us days of back-and-forth engineering handoffs.”', 'Jordan Brooks', 'Founder, Harbor Labs'],
        ['“Every button link and section layout came out crisp on desktop and mobile with zero cleanup.”', 'Elena Alvarez', 'Creative Director, Kova'],
      ];
      const out: Element[] = [
        band(t, 440, t.surfaceAlt, 'Testimonials background', g),
        makeText({ x: 80, y: 50, w: 720, h: 48, text: 'Loved by teams who ship fast', fontFamily: t.headingFont, fontSize: 38, fontWeight: 700, color: t.ink, name: 'Testimonials heading', groupId: g }),
      ];
      quotes.forEach(([q, name, role], i) => {
        const x = 80 + i * 436;
        out.push(
          makeShape('rect', { x, y: 126, w: 408, h: 258, radius: 18, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: `Quote card ${i + 1}`, groupId: g }),
          makeText({ x: x + 28, y: 152, w: 200, h: 22, text: '★★★★★', fontFamily: t.bodyFont, fontSize: 16, color: '#F59E0B', name: `Stars ${i + 1}`, groupId: g }),
          makeText({ x: x + 28, y: 186, w: 352, h: 112, text: q, fontFamily: t.bodyFont, fontSize: 16, lineHeight: 1.55, color: t.ink, name: `Quote ${i + 1}`, groupId: g }),
          makeShape('ellipse', { x: x + 28, y: 318, w: 40, h: 40, fill: solid(t.accentSoft), name: `Avatar ${i + 1}`, groupId: g }),
          makeText({ x: x + 80, y: 316, w: 280, h: 24, text: name, fontFamily: t.headingFont, fontSize: 16, fontWeight: 700, color: t.ink, name: `Author ${i + 1}`, groupId: g }),
          makeText({ x: x + 80, y: 340, w: 280, h: 20, text: role, fontFamily: t.bodyFont, fontSize: 13, color: t.muted, name: `Role ${i + 1}`, groupId: g }),
        );
      });
      return out;
    },
  },
  {
    id: 'pricing-3tier',
    label: '3-Tier Pricing',
    category: 'pricing',
    note: 'Starter, Pro & Enterprise',
    height: 600,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="10" y="14" width="30" height="46" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="45" y="10" width="30" height="50" rx="4" fill="#FFFFFF" stroke="#1F3CFF" stroke-width="1.5"/><rect x="80" y="14" width="30" height="46" rx="4" fill="#FFFFFF" stroke="#D2D6E2"/></svg>`,
    build: (t) => {
      const g = mkGid('price');
      const tiers = [
        { name: 'Starter', price: '$0', note: 'For personal sites & experiments', perks: '✓ Unlimited pages\n✓ 40+ Studio fonts\n✓ HTML5 & PNG export', cta: 'Start Free', featured: false },
        { name: 'Pro Studio', price: '$29', note: 'For agencies & product teams', perks: '✓ Custom brand kits\n✓ Multi-page sites\n✓ Priority vector tools\n✓ Commercial license', cta: 'Choose Pro', featured: true },
        { name: 'Enterprise', price: 'Custom', note: 'For large design orgs', perks: '✓ Dedicated onboarding\n✓ SSO & team libraries\n✓ Custom export hooks', cta: 'Contact Sales', featured: false },
      ];
      const out: Element[] = [
        band(t, 600, t.surface, 'Pricing background', g),
        makeText({ x: 320, y: 46, w: 800, h: 52, text: 'Simple, transparent pricing', fontFamily: t.headingFont, fontSize: 42, fontWeight: 700, color: t.ink, align: 'center', name: 'Pricing title', groupId: g }),
      ];
      tiers.forEach((tier, i) => {
        const x = 80 + i * 436;
        out.push(
          makeShape('rect', {
            x,
            y: 124,
            w: 408,
            h: 424,
            radius: 20,
            fill: solid(t.cardBg),
            stroke: border(tier.featured ? t.accent : t.border, tier.featured ? 3 : 1.5),
            name: `${tier.name} card`,
            groupId: g,
          }),
          ...(tier.featured
            ? [
                makeShape('pill', { x: x + 282, y: 146, w: 98, h: 28, fill: solid(t.accentSoft), name: 'Popular badge', groupId: g }),
                makeText({ x: x + 282, y: 152, w: 98, h: 18, text: 'POPULAR', fontFamily: t.bodyFont, fontSize: 11, fontWeight: 700, color: t.accent, align: 'center', name: 'Popular text', groupId: g }),
              ]
            : []),
          makeText({ x: x + 32, y: 154, w: 230, h: 30, text: tier.name, fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ink, name: `${tier.name} label`, groupId: g }),
          makeText({ x: x + 32, y: 196, w: 344, h: 58, text: tier.price, fontFamily: t.headingFont, fontSize: 48, fontWeight: 700, color: t.ink, name: `${tier.name} price`, groupId: g }),
          makeText({ x: x + 32, y: 260, w: 344, h: 26, text: tier.note, fontFamily: t.bodyFont, fontSize: 15, color: t.muted, name: `${tier.name} note`, groupId: g }),
          makeText({ x: x + 32, y: 304, w: 344, h: 136, text: tier.perks, fontFamily: t.bodyFont, fontSize: 16, lineHeight: 1.75, color: t.ink, name: `${tier.name} perks`, groupId: g }),
          ...pillButton(
            x + 32,
            468,
            344,
            52,
            tier.cta,
            tier.featured ? t.accent : t.surfaceAlt,
            tier.featured ? t.accentInk : t.ink,
            t.bodyFont,
            '#contact',
            tier.featured ? undefined : t.border,
            g,
          ),
        );
      });
      return out;
    },
  },
  {
    id: 'faq',
    label: 'FAQ Section',
    category: 'proof',
    note: '4 clean Q&A rows',
    height: 460,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="18" y="14" width="84" height="8" rx="2" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="18" y="26" width="84" height="8" rx="2" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="18" y="38" width="84" height="8" rx="2" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="18" y="50" width="84" height="8" rx="2" fill="#FFFFFF" stroke="#D2D6E2"/></svg>`,
    build: (t) => {
      const g = mkGid('faq');
      const items = [
        ['Can I export a standalone HTML website?', 'Yes — click Export .HTML in the Web panel or Export dialog to download a single self-contained HTML5 file.'],
        ['Do buttons and navbar links work in the exported site?', 'Every element with a Link URL or #section anchor exports as a real clickable hyperlink with smooth scrolling.'],
        ['Are the studio fonts embedded automatically?', 'Yes — custom offline Studio WOFF2 fonts are embedded directly inside the exported HTML file.'],
      ];
      const out: Element[] = [
        band(t, 460, t.surfaceAlt, 'FAQ background', g),
        makeText({ x: 220, y: 44, w: 1000, h: 48, text: 'Frequently asked questions', fontFamily: t.headingFont, fontSize: 38, fontWeight: 700, color: t.ink, align: 'center', name: 'FAQ heading', groupId: g }),
      ];
      items.forEach(([q, a], i) => {
        const y = 118 + i * 104;
        out.push(
          makeShape('rect', { x: 220, y, w: 1000, h: 88, radius: 14, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: `FAQ card ${i + 1}`, groupId: g }),
          makeText({ x: 248, y: y + 14, w: 944, h: 28, text: q, fontFamily: t.headingFont, fontSize: 19, fontWeight: 700, color: t.ink, name: `FAQ Q${i + 1}`, groupId: g }),
          makeText({ x: 248, y: y + 46, w: 944, h: 30, text: a, fontFamily: t.bodyFont, fontSize: 15, color: t.muted, name: `FAQ A${i + 1}`, groupId: g }),
        );
      });
      return out;
    },
  },
  {
    id: 'contact-form',
    label: 'Contact Form',
    category: 'cta',
    note: 'Lead form & contact info',
    height: 480,
    previewSvg: `<svg viewBox="0 0 120 68" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="64" rx="4" fill="#F8F9FC" stroke="#D2D6E2"/><rect x="10" y="16" width="38" height="8" rx="2" fill="#181A20"/><rect x="10" y="28" width="32" height="4" rx="2" fill="#9AA0B0"/><rect x="58" y="10" width="52" height="48" rx="5" fill="#FFFFFF" stroke="#D2D6E2"/><rect x="64" y="17" width="40" height="8" rx="2" fill="#F1F3F8"/><rect x="64" y="29" width="40" height="12" rx="2" fill="#F1F3F8"/><rect x="64" y="45" width="40" height="8" rx="4" fill="#1F3CFF"/></svg>`,
    build: (t) => {
      const g = mkGid('contact');
      return [
        band(t, 480, t.surface, 'Contact background', g),
        makeText({ x: 80, y: 84, w: 500, h: 52, text: 'Let’s build something remarkable.', fontFamily: t.headingFont, fontSize: 42, fontWeight: 700, lineHeight: 1.1, color: t.ink, name: 'Contact title', groupId: g }),
        makeText({ x: 80, y: 196, w: 480, h: 80, text: 'Tell us about your project, timeline, or custom integration needs. We respond within one business day.', fontFamily: t.bodyFont, fontSize: 18, lineHeight: 1.55, color: t.muted, name: 'Contact copy', groupId: g }),
        makeText({ x: 80, y: 300, w: 400, h: 28, text: 'hello@northstar.studio', fontFamily: t.headingFont, fontSize: 18, fontWeight: 600, color: t.accent, link: 'mailto:hello@northstar.studio', name: 'Contact email', groupId: g }),
        makeShape('rect', { x: 640, y: 48, w: 720, h: 384, radius: 22, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Form card', groupId: g }),
        makeText({ x: 680, y: 78, w: 200, h: 22, text: 'Your name', fontFamily: t.bodyFont, fontSize: 14, fontWeight: 600, color: t.ink, name: 'Name label', groupId: g }),
        makeShape('rect', { x: 680, y: 104, w: 308, h: 48, radius: 10, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Name input', groupId: g }),
        makeText({ x: 1012, y: 78, w: 200, h: 22, text: 'Work email', fontFamily: t.bodyFont, fontSize: 14, fontWeight: 600, color: t.ink, name: 'Email label', groupId: g }),
        makeShape('rect', { x: 1012, y: 104, w: 308, h: 48, radius: 10, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Email input', groupId: g }),
        makeText({ x: 680, y: 172, w: 200, h: 22, text: 'Project details', fontFamily: t.bodyFont, fontSize: 14, fontWeight: 600, color: t.ink, name: 'Message label', groupId: g }),
        makeShape('rect', { x: 680, y: 198, w: 640, h: 124, radius: 10, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Message input', groupId: g }),
        ...pillButton(680, 344, 640, 52, 'Send Message', t.accent, t.accentInk, t.bodyFont, 'mailto:hello@northstar.studio', undefined, g),
      ];
    },
  },
  {
    id: 'cta-banner',
    label: 'CTA Banner',
    category: 'cta',
    note: 'High-contrast conversion bar',
    height: 280,
    previewSvg: `<svg viewBox="0 0 120 48" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="116" height="40" rx="6" fill="#1F3CFF"/><rect x="14" y="15" width="52" height="7" rx="2" fill="#FFFFFF"/><rect x="14" y="26" width="38" height="4" rx="2" fill="#B8C4FF"/><rect x="82" y="16" width="26" height="14" rx="7" fill="#FFFFFF"/></svg>`,
    build: (t) => {
      const g = mkGid('cta');
      return [
        band(t, 280, t.surface, 'CTA outer', g),
        makeShape('rect', { x: 80, y: 32, w: 1280, h: 216, radius: 26, fill: solid(t.accent), name: 'CTA banner card', groupId: g }),
        makeText({ x: 136, y: 80, w: 780, h: 52, text: 'Ready to publish your next site?', fontFamily: t.headingFont, fontSize: 40, fontWeight: 700, color: t.accentInk, name: 'CTA heading', groupId: g }),
        makeText({ x: 136, y: 142, w: 740, h: 36, text: 'Start designing visually and export responsive HTML5 in seconds.', fontFamily: t.bodyFont, fontSize: 19, color: t.accentInk, opacity: 0.88, name: 'CTA subtitle', groupId: g }),
        ...pillButton(1060, 110, 240, 58, 'Get Started Free', '#FFFFFF', '#0B0B0D', t.bodyFont, '#contact', undefined, g),
      ];
    },
  },
  {
    id: 'footer',
    label: 'Multi-Column Footer',
    category: 'nav',
    note: 'Brand + 3 link columns',
    height: 300,
    previewSvg: `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="116" height="48" rx="4" fill="#11131C"/><rect x="10" y="12" width="24" height="6" rx="2" fill="#FFFFFF"/><rect x="54" y="12" width="14" height="4" rx="1" fill="#8E95A8"/><rect x="76" y="12" width="14" height="4" rx="1" fill="#8E95A8"/><rect x="98" y="12" width="14" height="4" rx="1" fill="#8E95A8"/><rect x="10" y="38" width="100" height="2" fill="#2A2F42"/></svg>`,
    build: (t) => {
      const g = mkGid('foot');
      const cols = [
        ['Product', 'Features\nTemplates\nPricing\nChangelog', 660],
        ['Company', 'About\nCareers\nBlog\nPress', 910],
        ['Legal', 'Privacy\nTerms\nSecurity\nStatus', 1160],
      ] as const;
      return [
        band(t, 300, t.ctaBg, 'Footer background', g),
        makeShape('rect', { x: 80, y: 54, w: 34, h: 34, radius: 9, fill: solid(t.accent), name: 'Footer mark', groupId: g }),
        makeText({ x: 126, y: 58, w: 200, h: 28, text: 'Northstar', fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ctaInk, name: 'Footer brand', groupId: g }),
        makeText({ x: 80, y: 106, w: 420, h: 60, text: 'Visual website design crafted in DESIGNER. Export clean, responsive HTML anywhere.', fontFamily: t.bodyFont, fontSize: 15, lineHeight: 1.55, color: t.ctaInk, opacity: 0.72, name: 'Footer tagline', groupId: g }),
        ...cols.flatMap(([head, list, x]) => [
          makeText({ x, y: 54, w: 180, h: 24, text: head, fontFamily: t.headingFont, fontSize: 15, fontWeight: 700, color: t.ctaInk, name: `Footer ${head}`, groupId: g }),
          makeText({ x, y: 88, w: 180, h: 112, text: list, fontFamily: t.bodyFont, fontSize: 14, lineHeight: 1.85, color: t.ctaInk, opacity: 0.72, name: `Footer ${head} links`, groupId: g }),
        ]),
        makeLine({ x: 80, y: 230, w: 1280, h: 4, color: t.border, width: 1, dash: 'solid', opacity: 0.35, name: 'Footer divider', groupId: g }),
        makeText({ x: 80, y: 250, w: 500, h: 22, text: '© 2026 Northstar Studio. All rights reserved.', fontFamily: t.bodyFont, fontSize: 13, color: t.ctaInk, opacity: 0.6, name: 'Copyright', groupId: g }),
      ];
    },
  },
];

export const WEB_COMPONENTS: WebComponentSpec[] = [
  {
    id: 'btn-primary',
    label: 'Primary Button',
    note: 'Clickable pill CTA',
    build: (t) => pillButton(0, 0, 200, 52, 'Get Started', t.accent, t.accentInk, t.bodyFont, 'https://example.com', undefined, mkGid('btn')),
  },
  {
    id: 'btn-outline',
    label: 'Outline Button',
    note: 'Secondary action',
    build: (t) => pillButton(0, 0, 190, 52, 'Learn More', t.surface, t.ink, t.bodyFont, '#features', t.border, mkGid('obtn')),
  },
  {
    id: 'badge',
    label: 'Eyebrow Badge',
    note: 'Tag or status pill',
    build: (t) => {
      const g = mkGid('bdg');
      return [
        makeShape('pill', { x: 0, y: 0, w: 186, h: 34, fill: solid(t.accentSoft), name: 'Badge pill', groupId: g }),
        makeText({ x: 0, y: 8, w: 186, h: 20, text: 'NEW FEATURE', fontFamily: t.bodyFont, fontSize: 12, fontWeight: 700, letterSpacing: 1.1, color: t.accent, align: 'center', name: 'Badge text', groupId: g }),
      ];
    },
  },
  {
    id: 'nav-pill',
    label: 'Floating Nav',
    note: 'Glass pill header',
    build: (t) => {
      const g = mkGid('fnav');
      return [
        makeShape('pill', { x: 0, y: 0, w: 720, h: 64, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Floating bar', groupId: g }),
        makeText({ x: 28, y: 19, w: 130, h: 26, text: 'Studio', fontFamily: t.headingFont, fontSize: 20, fontWeight: 700, color: t.ink, link: '#top', name: 'Logo', groupId: g }),
        makeText({ x: 200, y: 21, w: 90, h: 22, text: 'Work', fontFamily: t.bodyFont, fontSize: 15, fontWeight: 500, color: t.muted, align: 'center', link: '#work', name: 'Link Work', groupId: g }),
        makeText({ x: 300, y: 21, w: 90, h: 22, text: 'Pricing', fontFamily: t.bodyFont, fontSize: 15, fontWeight: 500, color: t.muted, align: 'center', link: '#pricing', name: 'Link Pricing', groupId: g }),
        makeText({ x: 400, y: 21, w: 90, h: 22, text: 'About', fontFamily: t.bodyFont, fontSize: 15, fontWeight: 500, color: t.muted, align: 'center', link: '#about', name: 'Link About', groupId: g }),
        ...pillButton(564, 11, 140, 42, 'Book Call', t.accent, t.accentInk, t.bodyFont, '#contact', undefined, g),
      ];
    },
  },
  {
    id: 'input-field',
    label: 'Input Field',
    note: 'Form label + box',
    build: (t) => {
      const g = mkGid('inp');
      return [
        makeText({ x: 0, y: 0, w: 360, h: 22, text: 'Email address', fontFamily: t.bodyFont, fontSize: 14, fontWeight: 600, color: t.ink, name: 'Input label', groupId: g }),
        makeShape('rect', { x: 0, y: 28, w: 360, h: 48, radius: 10, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Input box', groupId: g }),
        makeText({ x: 16, y: 42, w: 328, h: 22, text: 'you@company.com', fontFamily: t.bodyFont, fontSize: 15, color: t.muted, name: 'Placeholder', groupId: g }),
      ];
    },
  },
  {
    id: 'email-signup',
    label: 'Email Signup Bar',
    note: 'Inline waitlist form',
    build: (t) => {
      const g = mkGid('signup');
      return [
        makeShape('pill', { x: 0, y: 0, w: 500, h: 60, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Signup shell', groupId: g }),
        makeText({ x: 24, y: 19, w: 290, h: 24, text: 'Enter your work email...', fontFamily: t.bodyFont, fontSize: 15, color: t.muted, name: 'Signup placeholder', groupId: g }),
        ...pillButton(340, 7, 152, 46, 'Join Waitlist', t.accent, t.accentInk, t.bodyFont, '#contact', undefined, g),
      ];
    },
  },
  {
    id: 'feature-card',
    label: 'Feature Card',
    note: 'Icon, title & copy',
    build: (t) => {
      const g = mkGid('fcard');
      return [
        makeShape('rect', { x: 0, y: 0, w: 380, h: 250, radius: 18, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Card frame', groupId: g }),
        makeShape('rect', { x: 28, y: 28, w: 46, h: 46, radius: 12, fill: solid(t.accentSoft), name: 'Icon tile', groupId: g }),
        makeText({ x: 28, y: 94, w: 324, h: 32, text: 'Lightning Performance', fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ink, name: 'Card title', groupId: g }),
        makeText({ x: 28, y: 136, w: 324, h: 88, text: 'Built for instant loads and clean semantic markup across desktop and mobile.', fontFamily: t.bodyFont, fontSize: 15, lineHeight: 1.55, color: t.muted, name: 'Card copy', groupId: g }),
      ];
    },
  },
  {
    id: 'pricing-card',
    label: 'Pricing Card',
    note: 'Single plan box',
    build: (t) => {
      const g = mkGid('pcard');
      return [
        makeShape('rect', { x: 0, y: 0, w: 360, h: 410, radius: 20, fill: solid(t.cardBg), stroke: border(t.accent, 2.5), name: 'Plan card', groupId: g }),
        makeText({ x: 28, y: 28, w: 304, h: 28, text: 'Pro Plan', fontFamily: t.headingFont, fontSize: 22, fontWeight: 700, color: t.ink, name: 'Plan title', groupId: g }),
        makeText({ x: 28, y: 70, w: 304, h: 56, text: '$29 / mo', fontFamily: t.headingFont, fontSize: 44, fontWeight: 700, color: t.ink, name: 'Plan price', groupId: g }),
        makeText({ x: 28, y: 146, w: 304, h: 160, text: '✓ Unlimited projects\n✓ Custom studio fonts\n✓ HTML5 website export\n✓ Vector trace tools', fontFamily: t.bodyFont, fontSize: 16, lineHeight: 1.85, color: t.ink, name: 'Plan perks', groupId: g }),
        ...pillButton(28, 332, 304, 52, 'Get Started', t.accent, t.accentInk, t.bodyFont, '#contact', undefined, g),
      ];
    },
  },
  {
    id: 'browser-frame',
    label: 'Browser Mockup',
    note: 'Drop-ready screenshot',
    build: (t) => {
      const g = mkGid('bframe');
      return [
        makeShape('rect', { x: 0, y: 0, w: 720, h: 460, radius: 16, fill: solid(t.surfaceAlt), stroke: border(t.border, 1.5), name: 'Browser chrome', groupId: g }),
        makeShape('ellipse', { x: 18, y: 16, w: 12, h: 12, fill: solid('#FF5F56'), name: 'Dot 1', groupId: g }),
        makeShape('ellipse', { x: 38, y: 16, w: 12, h: 12, fill: solid('#FFBD2E'), name: 'Dot 2', groupId: g }),
        makeShape('ellipse', { x: 58, y: 16, w: 12, h: 12, fill: solid('#27C93F'), name: 'Dot 3', groupId: g }),
        makeShape('pill', { x: 180, y: 11, w: 360, h: 22, fill: solid(t.cardBg), name: 'URL bar', groupId: g }),
        makeImage({ x: 12, y: 44, w: 696, h: 404, radius: 8, name: 'Website screen slot', groupId: g }),
      ];
    },
  },
  {
    id: 'testimonial-card',
    label: 'Quote Card',
    note: 'Single review card',
    build: (t) => {
      const g = mkGid('qcard');
      return [
        makeShape('rect', { x: 0, y: 0, w: 400, h: 240, radius: 18, fill: solid(t.cardBg), stroke: border(t.border, 1.5), name: 'Review card', groupId: g }),
        makeText({ x: 28, y: 24, w: 160, h: 22, text: '★★★★★', fontFamily: t.bodyFont, fontSize: 16, color: '#F59E0B', name: 'Stars', groupId: g }),
        makeText({ x: 28, y: 56, w: 344, h: 100, text: '“The fastest way we have found to turn ideas into real responsive websites.”', fontFamily: t.bodyFont, fontSize: 16, lineHeight: 1.55, color: t.ink, name: 'Quote', groupId: g }),
        makeText({ x: 28, y: 178, w: 344, h: 24, text: 'Alex Rivera · Product Lead', fontFamily: t.headingFont, fontSize: 15, fontWeight: 700, color: t.muted, name: 'Reviewer', groupId: g }),
      ];
    },
  },
];

export const WEB_STARTERS: WebStarterSpec[] = [
  {
    id: 'saas-landing',
    label: 'SaaS Product Landing',
    note: 'Navbar, Hero, Features, Metrics, Pricing & Footer',
    defaultTheme: 'light',
    sections: ['navbar', 'hero-centered', 'features-3col', 'stats-strip', 'pricing-3tier', 'cta-banner', 'footer'],
  },
  {
    id: 'studio-portfolio',
    label: 'Creative Studio',
    note: 'Editorial Split Hero, Bento Grid, Quotes & Contact',
    defaultTheme: 'editorial',
    sections: ['navbar', 'hero-split', 'bento-grid', 'testimonials', 'contact-form', 'footer'],
  },
  {
    id: 'dark-launch',
    label: 'Dark Startup Launch',
    note: 'High-contrast dark Hero, Stats, FAQ & CTA',
    defaultTheme: 'dark',
    sections: ['navbar', 'hero-split', 'stats-strip', 'features-3col', 'faq', 'cta-banner', 'footer'],
  },
  {
    id: 'agency-site',
    label: 'Agency & Services',
    note: 'Split Hero, 3-Col Services, Reviews & Lead Form',
    defaultTheme: 'light',
    sections: ['navbar', 'hero-split', 'features-3col', 'testimonials', 'contact-form', 'footer'],
  },
];

export function buildWebsiteSection(sectionId: string, themeId: WebThemeId = 'light'): { elements: Element[]; height: number } {
  const spec = WEB_SECTIONS.find((s) => s.id === sectionId);
  if (!spec) throw new Error(`Unknown web section: ${sectionId}`);
  const theme = WEB_THEMES[themeId];
  return { elements: spec.build(theme), height: spec.height };
}

export function buildWebsiteStarter(starterId: string, themeId?: WebThemeId): { elements: Element[]; width: number; height: number; bg: string } {
  const starter = WEB_STARTERS.find((s) => s.id === starterId);
  if (!starter) throw new Error(`Unknown web starter: ${starterId}`);
  const theme = WEB_THEMES[themeId ?? starter.defaultTheme];
  const all: Element[] = [];
  let y = 0;
  for (const secId of starter.sections) {
    const { elements, height } = buildWebsiteSection(secId, theme.id);
    for (const el of elements) {
      all.push({ ...el, y: el.y + y } as Element);
    }
    y += height;
  }
  return { elements: all, width: 1440, height: y, bg: theme.pageBg };
}
