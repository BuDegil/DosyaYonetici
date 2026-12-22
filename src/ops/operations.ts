import type { Entry, FileEngine, JournalEntry, TransferPlan, TransferResult, TransferItemResult } from '@/engine';
import { OrtakLog } from '@/diagnostics/OrtakLog';

export interface TransferProgress {
  done: number;
  total: number;
  currentName: string;
}

export interface ConflictInfo {
  plan: TransferPlan;
}

export type OpKind = TransferPlan['operation'];

export const OP_LABELS: Record<OpKind, string> = {
  copy: 'Kopyala',
  move: 'Taşı',
  rename: 'Yeniden Adlandır',
  recycle: 'Geri Dönüşüm Kutusuna Taşı',
};

/**
 * Builds a transfer plan. Conflict detection: demo/native engines report
 * existing target names; we mark conflicts but never auto-overwrite.
 */
export function buildPlan(
  operation: OpKind,
  entries: Entry[],
  sourceRelative: string,
  targetRelative: string,
  existingTargetNames: string[],
  renameMap?: Map<string, string>,
): TransferPlan {
  const targetSet = new Set(existingTargetNames.map((n) => n.toLowerCase()));
  const items = entries.map((e) => {
    const newName = renameMap?.get(e.name) ?? e.name;
    const isRename = operation === 'rename';
    const conflict = isRename
      ? newName !== e.name && targetSet.has(newName.toLowerCase())
      : targetSet.has(newName.toLowerCase());
    const sep = sourceRelative.includes('\\') ? '\\' : '/';
    const base = sourceRelative === '' ? '' : sourceRelative.endsWith(sep) ? sourceRelative : sourceRelative + sep;
    return {
      name: newName,
      sourceRelative: base + e.name,
      targetRelative: (targetRelative === '' ? '' : targetRelative) + (isRename ? '' : newName),
      conflict,
      bytes: e.bytes,
    };
  });
  return { operation, items };
}

export async function executeWithProgress(
  engine: FileEngine,
  plan: TransferPlan,
  root: string,
  onProgress: (p: TransferProgress) => void,
): Promise<{ result: TransferResult; journal: JournalEntry }> {
  OrtakLog.info('ops', 'transfer.start', { op: plan.operation, items: plan.items.length });
  const results: TransferItemResult[] = [];
  let done = 0;
  for (const item of plan.items) {
    onProgress({ done, total: plan.items.length, currentName: item.name });
    const single: TransferPlan = { operation: plan.operation, items: [item] };
    const res = await engine.executeTransfer(single);
    results.push(...res.results);
    done += 1;
    onProgress({ done, total: plan.items.length, currentName: item.name });
  }
  const hasFail = results.some((r) => !r.ok);
  const allFail = results.every((r) => !r.ok);
  const status: TransferResult['status'] = allFail ? 'error' : hasFail ? 'partial' : 'ok';
  const journal: JournalEntry = {
    id: `j-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    operation: plan.operation,
    engine: engine.info.id,
    root,
    items: plan.items,
    results,
  };
  OrtakLog.info('ops', 'transfer.done', { op: plan.operation, ok: results.filter((r) => r.ok).length, fail: results.filter((r) => !r.ok).length });
  return { result: { status, results, journalId: journal.id }, journal };
}

/** Undo: plans the inverse operation from a journal entry. Demo/native engines validate again. */
export function planUndo(entry: JournalEntry): TransferPlan | null {
  if (entry.undone) return null;
  const failed = entry.results.some((r) => !r.ok);
  if (failed) return null;
  switch (entry.operation) {
    case 'copy':
      return { operation: 'recycle', items: entry.items.map((i) => ({ ...i, sourceRelative: i.targetRelative, targetRelative: i.sourceRelative, conflict: false })) };
    case 'move':
      return { operation: 'move', items: entry.items.map((i) => ({ ...i, sourceRelative: i.targetRelative, targetRelative: i.sourceRelative, conflict: false })) };
    case 'recycle':
      return { operation: 'move', items: entry.items.map((i) => ({ ...i, sourceRelative: i.targetRelative, targetRelative: i.sourceRelative, conflict: false })) };
    default:
      return null;
  }
}
