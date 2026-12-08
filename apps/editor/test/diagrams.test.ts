import { describe, expect, it } from 'vitest';
import { SHAPE_KINDS, pathToNodes, penPath, shapePath } from '../src/render/shapes';
import { ARCH_ICONS, DIAGRAM_NODES, DIAGRAM_STARTERS, buildDiagramNode } from '../src/panels/diagrams';
import { cloneElements } from '../src/doc/design';

describe('DESIGNER shapes & diagram assets', () => {
  it('provides 41 categorized native vector shapes with valid closed Pen-editable paths', () => {
    expect(SHAPE_KINDS.length).toBe(41);
    const seen = new Set<string>();
    for (const { kind, group } of SHAPE_KINDS) {
      expect(seen.has(kind), `duplicate shape kind: ${kind}`).toBe(false);
      seen.add(kind);
      expect(['basic', 'flowchart', 'arrows', 'organic']).toContain(group);
      const d = shapePath(kind, 240, 160, 8);
      expect(d.startsWith('M')).toBe(true);
      expect(d.endsWith('Z')).toBe(true);
      expect(d).not.toContain('NaN');
      const nodes = pathToNodes(d);
      expect(nodes, `pathToNodes returned null for ${kind}`).not.toBeNull();
      expect(penPath(nodes!, true)).not.toContain('NaN');
    }
  });

  it('builds every flowchart diagram node with shape + centered editable label', () => {
    expect(DIAGRAM_NODES.length).toBe(12);
    for (const preset of DIAGRAM_NODES) {
      const els = buildDiagramNode(preset);
      expect(els.length).toBe(2);
      expect(els[0].type).toBe('shape');
      expect(els[1].type).toBe('text');
      expect(els[0].groupId).toBeDefined();
      expect(els[0].groupId).toBe(els[1].groupId);
    }
  });

  it('builds every starter diagram with valid live sticky connectors that survive cloning', () => {
    expect(DIAGRAM_STARTERS.length).toBe(8);
    for (const starter of DIAGRAM_STARTERS) {
      const raw = starter.build();
      expect(raw.length).toBeGreaterThanOrEqual(2);
      const ids = new Set(raw.map((e) => e.id));
      for (const el of raw) {
        if (el.type === 'line') {
          if (el.from) expect(ids.has(el.from), `${starter.id}: missing from ${el.from}`).toBe(true);
          if (el.to) expect(ids.has(el.to), `${starter.id}: missing to ${el.to}`).toBe(true);
        }
      }
      // Verify cloneElements remaps connector from/to IDs cleanly (as addLibraryItem does).
      const cloned = cloneElements(raw);
      const clonedIds = new Set(cloned.map((e) => e.id));
      for (const el of cloned) {
        if (el.type === 'line') {
          if (el.from) expect(clonedIds.has(el.from)).toBe(true);
          if (el.to) expect(clonedIds.has(el.to)).toBe(true);
        }
      }
    }
  });

  it('ships 24 valid offline SVG architecture icons', () => {
    expect(ARCH_ICONS.length).toBe(24);
    const seen = new Set<string>();
    for (const icon of ARCH_ICONS) {
      expect(seen.has(icon.id)).toBe(false);
      seen.add(icon.id);
      expect(icon.svg.startsWith('<svg ')).toBe(true);
      expect(icon.svg.endsWith('</svg>')).toBe(true);
      expect(icon.svg).toContain('viewBox="0 0 64 64"');
    }
  });
});
