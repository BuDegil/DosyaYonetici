import type { Entry, FileContent, FileEngine, EngineInfo, ListParams, ListResult, TransferPlan, TransferResult } from './types';
import { LIST_SCHEMA } from './types';

/**
 * Native desktop engine adapter.
 *
 * Talks to a Rust/C++ host over a typed IPC bridge exposed on
 * window.__ORTAK_NATIVE__ (injected by the desktop shell / Tauri / Electron
 * preload). All calls are JSON-serializable and use the shared core contract.
 *
 * In the browser this bridge is absent; every method then reports
 * status:'unavailable' instead of pretending success.
 */
export interface NativeBridge {
  list(root: string, relative: string, offset: number, limit: number, opts?: { query?: string; showHidden?: boolean }): Promise<unknown>;
  read(relativePath: string): Promise<unknown>;
  executeTransfer(plan: TransferPlan): Promise<unknown>;
  checksum?(relativePath: string): Promise<string>;
}

declare global {
  interface Window {
    __ORTAK_NATIVE__?: NativeBridge;
  }
}

export const nativeInfo: EngineInfo = {
  id: 'native',
  label: 'Masaüstü Motoru (Yerel)',
  native: true,
  destructiveCapable: true,
  capabilities: ['list', 'read', 'copy', 'move', 'rename', 'recycle', 'checksum', 'acl', 'vault'],
};

export class NativeEngine implements FileEngine {
  readonly info = nativeInfo;

  private bridge(): NativeBridge | null {
    return typeof window !== 'undefined' ? window.__ORTAK_NATIVE__ ?? null : null;
  }

  async list(params: ListParams): Promise<ListResult> {
    const bridge = this.bridge();
    if (!bridge) return unavailable(params);
    try {
      const raw = await bridge.list(params.root, params.relative, params.offset, params.limit, {
        query: params.query,
        showHidden: params.showHidden,
      });
      return normalizeList(raw, params);
    } catch (err) {
      return {
        schema: LIST_SCHEMA,
        status: 'error',
        total: 0, skipped: 0, offset: params.offset, returned: 0, entries: [],
        message: err instanceof Error ? err.message : 'Yerel motor listeleme hatası',
      };
    }
  }

  async read(relativePath: string): Promise<FileContent | null> {
    const bridge = this.bridge();
    if (!bridge) return null;
    return bridge.read(relativePath) as Promise<FileContent | null>;
  }

  async planTransfer(plan: TransferPlan): Promise<TransferPlan> {
    // Conflict detection runs client-side against fresh listings; the native
    // layer performs authoritative checks at execution time.
    return plan;
  }

  async executeTransfer(plan: TransferPlan): Promise<TransferResult> {
    const bridge = this.bridge();
    if (!bridge) {
      return {
        status: 'unavailable',
        results: plan.items.map((i) => ({ name: i.name, ok: false, message: 'Masaüstü motoru yok — işlem yapılmadı.' })),
      };
    }
    try {
      const res = (await bridge.executeTransfer(plan)) as TransferResult;
      return res;
    } catch (err) {
      return {
        status: 'error',
        results: plan.items.map((i) => ({ name: i.name, ok: false, message: err instanceof Error ? err.message : 'İletişim hatası' })),
      };
    }
  }
}

function normalizeList(raw: unknown, params: ListParams): ListResult {
  const r = raw as Partial<ListResult> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.entries)) {
    return {
      schema: LIST_SCHEMA, status: 'error', total: 0, skipped: 0, offset: params.offset, returned: 0, entries: [],
      message: 'Motor yanıtı beklenen biçimde değil',
    };
  }
  return {
    schema: LIST_SCHEMA,
    status: r.status === 'ok' ? 'ok' : 'error',
    total: Number(r.total ?? r.entries.length),
    skipped: Number(r.skipped ?? params.offset),
    offset: Number(r.offset ?? params.offset),
    returned: r.entries.length,
    entries: r.entries.map(normalizeEntry),
    message: r.message,
  };
}

function normalizeEntry(e: unknown): Entry {
  const t = e as Partial<Entry>;
  return {
    name: String(t.name ?? ''),
    kind: t.kind === 'directory' ? 'directory' : 'file',
    bytes: Number(t.bytes ?? 0),
    hidden: Boolean(t.hidden),
    modified: t.modified !== undefined ? Number(t.modified) : undefined,
    ext: t.ext,
  };
}

function unavailable(params: ListParams): ListResult {
  return {
    schema: LIST_SCHEMA,
    status: 'unavailable',
    total: 0,
    skipped: params.offset,
    offset: params.offset,
    returned: 0,
    entries: [],
    message: 'Masaüstü motoru mevcut değil. Tarayıcı modunda demo veri kullanın.',
  };
}

export function hasNativeBridge(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__ORTAK_NATIVE__);
}
