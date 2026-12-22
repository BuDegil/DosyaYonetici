import { describe, it, expect } from 'vitest';
import { listDemo, resolveNode, DEMO_TREE } from '../src/engine/demoData';
import { DemoEngine } from '../src/engine/demoEngine';
import { NativeEngine } from '../src/engine/nativeEngine';
import { buildPlan, planUndo } from '../src/ops/operations';
import { formatBytes, parentPath, joinPath, fileKind } from '../src/lib/format';
import type { Entry } from '../src/engine/types';

describe('demo data', () => {
  it('resolves nested nodes', () => {
    expect(resolveNode('C:', 'Users\\oyku')?.kind).toBe('directory');
    expect(resolveNode('C:', 'Users\\oyku\\Belgeler')?.children?.length).toBeGreaterThan(0);
    expect(resolveNode('C:', 'yol\\yok')).toBeNull();
  });

  it('paginates and sorts directories first', () => {
    const all = listDemo({ root: 'C:', relative: 'Users\\oyku', offset: 0, limit: 100 });
    expect(all.status).toBe('ok');
    expect(all.returned).toBe(all.total);
    const paged = listDemo({ root: 'C:', relative: 'Users\\oyku', offset: 0, limit: 2 });
    expect(paged.returned).toBe(2);
    expect(paged.total).toBe(all.total);
    expect(paged.entries[0].kind).toBe('directory');
  });

  it('filters hidden and search queries', () => {
    const hidden = listDemo({ root: 'C:', relative: '', offset: 0, limit: 10, showHidden: true });
    const hiddenCount = hidden.entries.filter((e) => e.hidden).length;
    const visible = listDemo({ root: 'C:', relative: '', offset: 0, limit: 10 });
    expect(visible.entries.every((e) => !e.hidden)).toBe(true);
    expect(visible.entries.length + hiddenCount).toBe(hidden.entries.length);
    const q = listDemo({ root: 'C:', relative: 'Users\\oyku', offset: 0, limit: 10, query: 'belge' });
    expect(q.entries.every((e) => e.name.toLowerCase().includes('belge'))).toBe(true);
  });

  it('returns error status for missing folders', () => {
    const res = listDemo({ root: 'C:', relative: 'Yok\\Boyle\\Klasor', offset: 0, limit: 10 });
    expect(res.status).toBe('error');
    expect(res.entries).toEqual([]);
  });
});

describe('demo engine — destructive ops never simulate success', () => {
  it('executeTransfer reports unavailable', async () => {
    const engine = new DemoEngine();
    const plan = { operation: 'recycle' as const, items: [{ name: 'a.txt', sourceRelative: 'a.txt', targetRelative: 'b/a.txt', conflict: false, bytes: 1 }] };
    const res = await engine.executeTransfer(plan);
    expect(res.status).toBe('unavailable');
    expect(res.results.every((r) => !r.ok)).toBe(true);
  });

  it('list contract shape is stable', async () => {
    const engine = new DemoEngine();
    const res = await engine.list({ root: 'C:', relative: '', offset: 0, limit: 5 });
    expect(res.schema).toBe(1);
    expect(res.status).toBe('ok');
    expect(res.returned).toBe(res.entries.length);
    expect(res.entries.length).toBeLessThanOrEqual(5);
    const entry = res.entries[0];
    expect(typeof entry.name).toBe('string');
    expect(['file', 'directory']).toContain(entry.kind);
    expect(typeof entry.bytes).toBe('number');
    expect(typeof entry.hidden).toBe('boolean');
  });
});

describe('native engine without bridge', () => {
  it('reports unavailable, never fake success', async () => {
    const engine = new NativeEngine();
    const res = await engine.list({ root: 'C:', relative: '', offset: 0, limit: 5 });
    expect(res.status).toBe('unavailable');
    const tr = await engine.executeTransfer({ operation: 'move', items: [] });
    expect(tr.status).toBe('unavailable');
  });
});

describe('transfer planning', () => {
  const entries: Entry[] = [
    { name: 'a.txt', kind: 'file', bytes: 10, hidden: false },
    { name: 'resim.png', kind: 'file', bytes: 20, hidden: false },
  ];

  it('marks conflicts against existing target names', () => {
    const plan = buildPlan('copy', entries, 'src', 'dst', ['A.TXT']);
    expect(plan.items[0].conflict).toBe(true);
    expect(plan.items[1].conflict).toBe(false);
  });

  it('conflict check is case-insensitive on Windows-style targets', () => {
    const plan = buildPlan('move', entries, 'src', 'dst', ['RESIM.PNG']);
    expect(plan.items[1].conflict).toBe(true);
  });

  it('undo plan inverts recycle into move', () => {
    const journal = {
      id: 'j1', at: Date.now(), operation: 'recycle' as const, engine: 'demo', root: 'C:',
      items: [{ name: 'a.txt', sourceRelative: 'src\\a.txt', targetRelative: 'recycle\\a.txt', conflict: false, bytes: 10 }],
      results: [{ name: 'a.txt', ok: true }],
    };
    const undo = planUndo(journal);
    expect(undo?.operation).toBe('move');
    expect(undo?.items[0].sourceRelative).toBe('recycle\\a.txt');
    expect(undo?.items[0].targetRelative).toBe('src\\a.txt');
  });
});

describe('format helpers', () => {
  it('formats bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1048576)).toBe('1 MB');
  });

  it('splits and joins windows paths', () => {
    expect(parentPath('C:\\Users\\oyku')).toBe('C:\\Users');
    expect(joinPath('C:', 'Users', 'oyku')).toBe('C:\\Users\\oyku');
    expect(joinPath('C:', '', 'bootmgr')).toBe('C:\\bootmgr');
    expect(fileKind('file', 'png')).toBe('Resim');
    expect(fileKind('directory')).toBe('Klasör');
  });

  it('demo tree root exists', () => {
    expect(DEMO_TREE.name).toBe('C:');
  });
});
