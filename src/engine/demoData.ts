import type { Entry, ListParams, ListResult } from './types';
import { LIST_SCHEMA } from './types';

export interface DemoNode {
  name: string;
  kind: 'file' | 'directory';
  bytes?: number;
  modified?: number;
  children?: DemoNode[];
}

function dir(name: string, children: DemoNode[] = []): DemoNode {
  return { name, kind: 'directory', children };
}
function file(name: string, bytes: number, modified = Date.now() - Math.floor(Math.random() * 9e8)): DemoNode {
  return { name, kind: 'file', bytes, modified };
}

export const DEMO_TREE: DemoNode = dir('C:', [
  dir('Users', [
    dir('oyku', [
      dir('Belgeler', [
        file('teklif-2026.pdf', 482_133),
        file('butce.xlsx', 88_412),
        file('notlar.md', 2_310),
        dir('Arsiv', [file('2024-rapor.pdf', 1_204_882), file('eski-taslak.docx', 44_102)]),
      ]),
      dir('Resimler', [
        file('istanbul-01.jpg', 3_882_004),
        file('istanbul-02.jpg', 4_112_730),
        file('dokume.png', 220_140),
        dir('Duzenlenmis', [file('kapak-final.jpg', 2_450_000)]),
      ]),
      dir('Muzik', [file('kayit-01.mp3', 6_204_882), file('kayit-02.mp3', 5_882_133)]),
      dir('Videolar', [file('tanitim.mp4', 88_402_133)]),
      dir('Projeler', [
        dir('ortakdosya', [file('README.md', 4_120), file('paket.json', 1_204)]),
        file('planlar.txt', 12_040),
      ]),
    ]),
  ]),
  dir('Program Files', [dir('OrtakDosya', [file('ortak.exe', 1_802_004)])]),
  dir('Windows', [dir('System32', [file('kernel.dll', 2_004_112)])]),
  file('bootmgr', 408_112),
]);

export function resolveNode(root: string, relative: string): DemoNode | null {
  const parts = relative.split(/[\\/]/).filter(Boolean);
  let node = root.endsWith(':') ? DEMO_TREE : DEMO_TREE;
  for (const part of parts) {
    const next = node.children?.find((c) => c.name.toLowerCase() === part.toLowerCase());
    if (!next) return null;
    node = next;
  }
  return node;
}

export function listDemo(params: ListParams): ListResult {
  const node = resolveNode(params.root, params.relative);
  if (!node || node.kind !== 'directory') {
    return { schema: LIST_SCHEMA, status: 'error', total: 0, skipped: 0, offset: params.offset, returned: 0, entries: [], message: 'Klasör bulunamadı' };
  }
  let entries: Entry[] = (node.children ?? []).map((c) => ({
    name: c.name,
    kind: c.kind,
    bytes: c.bytes ?? 0,
    hidden: c.name.startsWith('.'),
    modified: c.modified,
    ext: c.kind === 'file' ? (c.name.split('.').pop() ?? '') : undefined,
  }));
  if (!params.showHidden) entries = entries.filter((e) => !e.hidden);
  if (params.query) {
    const q = params.query.toLowerCase();
    entries = entries.filter((e) => e.name.toLowerCase().includes(q));
  }
  entries.sort((a, b) => (a.kind !== b.kind ? (a.kind === 'directory' ? -1 : 1) : a.name.localeCompare(b.name, 'tr')));
  const total = entries.length;
  const page = entries.slice(params.offset, params.offset + params.limit);
  return {
    schema: LIST_SCHEMA,
    status: 'ok',
    total,
    skipped: params.offset,
    offset: params.offset,
    returned: page.length,
    entries: page,
  };
}
