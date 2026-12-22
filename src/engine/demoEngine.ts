import type {
  Entry, FileContent, FileEngine, EngineInfo, JournalEntry, ListParams, ListResult,
  TransferPlan, TransferResult,
} from './types';
import { LIST_SCHEMA } from './types';
import { listDemo, resolveNode } from './demoData';

export const demoInfo: EngineInfo = {
  id: 'demo',
  label: 'Demo Veri (Tarayıcı)',
  native: false,
  destructiveCapable: false,
  capabilities: ['list', 'read', 'preview', 'galaxy', 'journal-plan'],
};

export class DemoEngine implements FileEngine {
  readonly info = demoInfo;
  private journal: JournalEntry[] = [];

  async list(params: ListParams): Promise<ListResult> {
    await delay(60);
    return listDemo(params);
  }

  async read(relativePath: string): Promise<FileContent | null> {
    await delay(40);
    const ext = (relativePath.split('.').pop() ?? '').toLowerCase();
    if (['txt', 'md', 'json', 'ts', 'log'].includes(ext)) {
      return {
        kind: 'text',
        mime: 'text/plain',
        data: `OrtakDosya — demo dosya\n\nYol: ${relativePath}\n\nBu içerik tarayıcı modunda görüntülenecek örnek metindir.\nMasaüstü motoru bağlandığında gerçek dosya içeriği okunur.`,
      };
    }
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) {
      return { kind: 'image', mime: 'image/svg+xml', data: demoImage(relativePath) };
    }
    if (['mp3', 'wav', 'ogg'].includes(ext)) {
      return { kind: 'audio', mime: 'audio/mpeg', data: '' , truncated: true };
    }
    if (['mp4', 'webm'].includes(ext)) {
      return { kind: 'video', mime: 'video/mp4', data: '', truncated: true };
    }
    if (ext === 'pdf') {
      return { kind: 'pdf', mime: 'application/pdf', data: '', truncated: true };
    }
    return { kind: 'binary', mime: 'application/octet-stream', data: '', truncated: true };
  }

  async planTransfer(plan: TransferPlan): Promise<TransferPlan> {
    await delay(80);
    return { ...plan, items: plan.items.map((i) => ({ ...i, conflict: i.conflict })) };
  }

  /**
   * Demo mode: destructive operations are NEVER simulated as successful.
   * We record the plan in the journal with status 'unavailable' so the UI
   * honestly reports that the operation requires the desktop engine.
   */
  async executeTransfer(plan: TransferPlan): Promise<TransferResult> {
    await delay(60);
    const entry: JournalEntry = {
      id: `j-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: Date.now(),
      operation: plan.operation,
      engine: this.info.id,
      root: '',
      items: plan.items,
      results: plan.items.map((i) => ({
        name: i.name,
        ok: false,
        message: 'Tarayıcı modunda yıkıcı işlem gerçekleştirilemez — masaüstü motoru gerekli.',
      })),
    };
    this.journal.push(entry);
    return { status: 'unavailable', results: entry.results, journalId: entry.id };
  }

  getJournal(): JournalEntry[] {
    return this.journal;
  }
}

function demoImage(name: string): string {
  const hue = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue},60%,45%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},70%,30%)"/>
</linearGradient></defs>
<rect width="480" height="320" fill="url(#g)"/>
<circle cx="240" cy="160" r="80" fill="rgba(255,255,255,0.25)"/>
<text x="240" y="290" text-anchor="middle" fill="white" font-family="sans-serif" font-size="16" opacity="0.9">${name.split(/[\\/]/).pop()}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function demoEntryFor(relativePath: string): Entry | null {
  const node = resolveNode('C:', relativePath);
  if (!node) return null;
  return {
    name: node.name,
    kind: node.kind,
    bytes: node.bytes ?? 0,
    hidden: node.name.startsWith('.'),
    modified: node.modified,
    ext: node.kind === 'file' ? (node.name.split('.').pop() ?? '') : undefined,
  };
}
