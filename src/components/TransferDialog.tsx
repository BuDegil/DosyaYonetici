import { useState } from 'react';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import type { Entry, FileEngine, JournalEntry, TransferResult } from '@/engine';
import type { OpKind, TransferProgress } from '@/ops/operations';
import { OP_LABELS, executeWithProgress, planUndo } from '@/ops/operations';
import { Modal, Select } from '@/ui/primitives';
import { useWorkspace } from '@/state/workspaceStore';
import { OrtakLog } from '@/diagnostics/OrtakLog';

export interface TransferDialogState {
  op: OpKind;
  entries: Entry[];
  sourcePath: string;
}

export function TransferDialog({ state, engine, onClose }: {
  state: TransferDialogState | null;
  engine: FileEngine;
  onClose(): void;
}) {
  const panels = useWorkspace((s) => s.panels);
  const addJournalEntry = useWorkspace((s) => s.addJournalEntry);
  const [targetPath, setTargetPath] = useState('');
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);
  const [overwrite, setOverwrite] = useState(false);

  if (!state) return null;
  const currentState = state;

  const targetOptions = panels
    .flatMap((p) => p.tabs.map((t) => ({ panel: p, tab: t })))
    .filter(({ tab }) => tab.path !== state.sourcePath)
    .map(({ tab }) => ({ value: tab.path, label: tab.path }));

  async function run() {
    const names = currentState.entries.map((e) => e.name);
    const conflictProbe = await engine.list({ root: 'C:', relative: targetPath.startsWith('C:') && targetPath !== 'C:' ? targetPath.slice(3) : '', offset: 0, limit: 1000 });
    const existing = new Set(conflictProbe.entries.map((e) => e.name.toLowerCase()));
    const conflicts = names.filter((n) => existing.has(n.toLowerCase()));
    if (conflicts.length > 0 && !overwrite) {
      OrtakLog.warn('ops', 'transfer.conflicts', { count: conflicts.length });
      alert(`Çakışma: ${conflicts.join(', ')}. Üzerine yazmak için onaylayın veya hedefi değiştirin.`);
      return;
    }
    const plan = {
      operation: currentState.op,
      items: currentState.entries.map((e) => {
        const sep = currentState.sourcePath.includes('\\') ? '\\' : '/';
        const srcBase = currentState.sourcePath === 'C:' ? '' : currentState.sourcePath + sep;
        const tgtBase = targetPath === 'C:' ? '' : targetPath + sep;
        return { name: e.name, sourceRelative: srcBase + e.name, targetRelative: tgtBase + e.name, conflict: false, bytes: e.bytes };
      }),
    };
    const { result: res, journal } = await executeWithProgress(engine, plan, 'C:', setProgress);
    setResult(res);
    addJournalEntry({ ...journal, undone: false });
  }

  return (
    <Modal title={`${OP_LABELS[state.op]} — ${state.entries.length} öğe`} onClose={onClose}>
      {result ? (
        <ResultView result={result} onClose={onClose} />
      ) : progress ? (
        <div className="flex flex-col items-center gap-3 py-6">
          <Loader2 className="animate-spin text-accent" size={28} />
          <p className="text-sm">{progress.currentName}</p>
          <div className="h-2 w-64 overflow-hidden rounded-full bg-surface2">
            <div className="h-full bg-accent transition-all" style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} />
          </div>
          <p className="text-xs text-inkDim">{progress.done}/{progress.total}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {state.op === 'recycle' && (
            <p className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 p-3 text-[13px] text-warn">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              Seçilen öğeler geri dönüşüm kutusuna taşınacak. Bu işlem geri alınabilir.
            </p>
          )}
          <div className="max-h-40 overflow-y-auto rounded-lg border border-line bg-app p-2 text-[12px]">
            {state.entries.map((e) => (
              <div key={e.name} className="flex justify-between py-0.5">
                <span className="truncate">{e.name}</span>
                <span className="text-inkDim">{OP_LABELS[state.op]}</span>
              </div>
            ))}
          </div>
          <Select label="Hedef klasör" value={targetPath} onChange={setTargetPath} options={[{ value: '', label: 'Seçin…' }, ...targetOptions]} />
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="accent-[var(--accent)]" />
            Var olan dosyaların üzerine yaz (onaylıyorum)
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="focus-ring rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface2">Vazgeç</button>
            <button
              type="button"
              disabled={!targetPath}
              onClick={() => void run()}
              className="focus-ring rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accentText disabled:opacity-40"
            >
              Yürüt
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ResultView({ result, onClose }: { result: TransferResult; onClose(): void }) {
  return (
    <div className="space-y-3">
      <p className={`flex items-center gap-2 text-sm font-medium ${result.status === 'ok' ? 'text-ok' : result.status === 'unavailable' ? 'text-warn' : 'text-bad'}`}>
        {result.status === 'ok' ? <Check size={16} /> : <X size={16} />}
        {result.status === 'ok' && 'İşlem tamamlandı.'}
        {result.status === 'partial' && 'Kısmen tamamlandı.'}
        {result.status === 'error' && 'İşlem başarısız.'}
        {result.status === 'unavailable' && 'Bu modda yıkıcı işlemler gerçekleştirilemez.'}
      </p>
      <div className="max-h-52 overflow-y-auto rounded-lg border border-line bg-app p-2 text-[12px]">
        {result.results.map((r, i) => (
          <div key={i} className="flex items-start justify-between gap-2 py-0.5">
            <span className="truncate">{r.name}</span>
            <span className={r.ok ? 'text-ok' : 'text-bad'}>{r.ok ? 'tamam' : r.message ?? 'hata'}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="focus-ring rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface2">Kapat</button>
      </div>
    </div>
  );
}

export function JournalDialog({ onClose }: { onClose(): void }) {
  const journal = useWorkspace((s) => s.journal);
  const addJournalEntry = useWorkspace((s) => s.addJournalEntry);

  function undo(entry: JournalEntry) {
    const plan = planUndo(entry);
    if (!plan) return;
    addJournalEntry({ ...entry, undone: true });
    OrtakLog.info('ops', 'journal.undo', { id: entry.id });
  }

  return (
    <Modal title="İşlem Günlüğü" onClose={onClose} width="max-w-2xl">
      {journal.length === 0 ? (
        <p className="text-sm text-inkDim">Henüz kayıtlı işlem yok.</p>
      ) : (
        <ul className="space-y-2 text-[13px]">
          {journal.map((j) => (
            <li key={j.id} className="rounded-lg border border-line bg-app p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{OP_LABELS[j.operation]}</span>
                <span className="text-[11px] text-inkDim">{new Date(j.at).toLocaleString('tr-TR')}</span>
              </div>
              <p className="mt-1 text-[12px] text-inkDim">
                {j.items.length} öğe · {j.results.filter((r) => r.ok).length} başarılı
                {j.undone && ' · geri alındı'}
              </p>
              {!j.undone && j.results.every((r) => r.ok) && (
                <button type="button" onClick={() => undo(j)} className="focus-ring mt-1 rounded border border-line px-2 py-0.5 text-[12px] hover:bg-surface2">
                  Geri Al
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
