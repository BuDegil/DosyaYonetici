import { useEffect, useState } from 'react';
import { FileQuestion, Loader2 } from 'lucide-react';
import type { Entry, FileContent, FileEngine } from '@/engine';
import { formatBytes, formatDate, fileKind } from '@/lib/format';
import { useWorkspace } from '@/state/workspaceStore';

export function PreviewPanel({ engine, root, entry, onClose }: {
  engine: FileEngine;
  root: string;
  entry: Entry | null;
  onClose(): void;
}) {
  const [content, setContent] = useState<FileContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tags = useWorkspace((s) => s.tags);

  useEffect(() => {
    if (!entry || entry.kind !== 'file') { setContent(null); setError(null); return; }
    let cancelled = false;
    setLoading(true);
    setError(null);
    engine.read(joinRel(root, entry.name))
      .then((c) => { if (!cancelled) setContent(c); })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Okuma hatası'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [engine, root, entry]);

  if (!entry) {
    return (
      <aside className="hidden w-72 shrink-0 flex-col gap-3 border-l border-line bg-surface/60 p-3 xl:flex" aria-label="Önizleme">
        <div className="grid flex-1 place-items-center text-center text-sm text-inkDim">
          <div className="flex flex-col items-center gap-2">
            <FileQuestion size={28} />
            <span>Önizlemek için bir dosya seçin</span>
          </div>
        </div>
      </aside>
    );
  }

  const kind = fileKind(entry.kind, entry.ext);
  const matchedTags = tags.filter((t) => t.matches.includes(entry.name));

  return (
    <aside className="animate-fade-in flex w-72 shrink-0 flex-col border-l border-line bg-surface/60" aria-label="Önizleme">
      <header className="flex items-center justify-between border-b border-line px-3 py-2">
        <h3 className="truncate text-[13px] font-semibold">{entry.name}</h3>
        <button type="button" onClick={onClose} className="focus-ring rounded p-1 text-inkDim hover:text-ink" aria-label="Önizlemeyi kapat">✕</button>
      </header>

      <div className="grid min-h-0 flex-1 place-items-center overflow-hidden p-2">
        {loading ? (
          <Loader2 className="animate-spin text-inkDim" size={22} />
        ) : error ? (
          <p className="text-center text-[13px] text-bad">{error}</p>
        ) : entry.kind === 'file' && content ? (
          <PreviewContent content={content} name={entry.name} />
        ) : (
          <p className="text-center text-[13px] text-inkDim">Klasör önizlemesi yok</p>
        )}
      </div>

      <dl className="space-y-1 border-t border-line p-3 text-[12px]">
        <Row k="Tür" v={kind} />
        <Row k="Boyut" v={entry.kind === 'file' ? formatBytes(entry.bytes) : '—'} />
        <Row k="Değiştirme" v={formatDate(entry.modified)} />
        {entry.ext && <Row k="Uzantı" v={`.${entry.ext}`} />}
        {matchedTags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {matchedTags.map((t) => (
              <span key={t.id} className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: `${t.color}22`, color: t.color }}>{t.name}</span>
            ))}
          </div>
        )}
      </dl>
    </aside>
  );
}

function PreviewContent({ content, name }: { content: FileContent; name: string }) {
  switch (content.kind) {
    case 'text':
      return (
        <pre className="h-full w-full overflow-auto whitespace-pre-wrap rounded-lg bg-app p-2 text-[12px] leading-relaxed">{content.data}</pre>
      );
    case 'image':
      return <img src={content.data} alt={name} className="max-h-full max-w-full rounded-lg object-contain" />;
    case 'audio':
      return content.data
        ? <audio controls src={content.data} className="w-full" />
        : <Unavailable label="Ses önizleme" />;
    case 'video':
      return content.data
        ? <video controls src={content.data} className="max-h-full max-w-full rounded-lg" />
        : <Unavailable label="Video önizleme" />;
    case 'pdf':
      return content.data
        ? <iframe src={content.data} title={name} className="h-full w-full rounded-lg border-0" />
        : <Unavailable label="PDF önizleme" />;
    default:
      return <Unavailable label="Bu tür için önizleme" />;
  }
}

function Unavailable({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line p-4 text-center text-[12px] text-inkDim">
      {label} bu modda kullanılamıyor.<br />Masaüstü motoru gerekli.
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-inkDim">{k}</dt>
      <dd className="truncate text-right">{v}</dd>
    </div>
  );
}

function joinRel(root: string, name: string): string {
  const sep = root.includes('\\') ? '\\' : '/';
  void sep;
  return name;
}
