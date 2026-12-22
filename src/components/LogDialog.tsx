import { useSyncExternalStore } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { OrtakLog } from '@/diagnostics/OrtakLog';
import { Modal } from '@/ui/primitives';

export function LogDialog({ onClose }: { onClose(): void }) {
  const records = useSyncExternalStore(
    (cb) => OrtakLog.subscribe(cb),
    () => OrtakLog.all().length,
  );

  const all = OrtakLog.all().slice(-300).reverse();

  function download() {
    const blob = new Blob([OrtakLog.jsonl()], { type: 'application/jsonl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ortaklog-${new Date().toISOString().slice(0, 10)}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Modal title="OrtakLog — Tanılama" onClose={onClose} width="max-w-2xl">
      <div className="flex items-center justify-between pb-2">
        <p className="text-[12px] text-inkDim">{records} kayıt · yerel, yapılandırılmış JSONL · dosya içeriği veya kimlik bilgisi tutulmaz</p>
        <div className="flex gap-2">
          <button type="button" onClick={download} className="focus-ring flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12px] hover:bg-surface2">
            <Download size={13} /> Dışa aktar
          </button>
          <button type="button" onClick={() => OrtakLog.clear()} className="focus-ring flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12px] text-bad hover:bg-bad/10">
            <Trash2 size={13} /> Temizle
          </button>
        </div>
      </div>
      <div className="max-h-[50vh] overflow-y-auto rounded-lg border border-line bg-app p-2 font-mono text-[11px] leading-relaxed">
        {all.length === 0 ? (
          <p className="p-4 text-center text-inkDim">Kayıt yok.</p>
        ) : (
          all.map((r, i) => (
            <div key={i} className="flex gap-2 border-b border-line/40 py-0.5 last:border-0">
              <span className="shrink-0 text-inkDim">{new Date(r.t).toLocaleTimeString('tr-TR')}</span>
              <span className={`shrink-0 w-11 ${levelColor(r.level)}`}>{r.level}</span>
              <span className="shrink-0 w-20 truncate text-accent">{r.scope}</span>
              <span className="shrink-0">{r.event}</span>
              {r.detail && <span className="truncate text-inkDim">{JSON.stringify(r.detail)}</span>}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}

function levelColor(level: string): string {
  switch (level) {
    case 'error': return 'text-bad';
    case 'warn': return 'text-warn';
    case 'info': return 'text-ok';
    default: return 'text-inkDim';
  }
}
