import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUp, ChevronRight, Folder, Grid2X2, List, Loader2, RotateCw, Search, Star,
} from 'lucide-react';
import type { Entry, FileEngine } from '@/engine';
import type { Panel, Tab } from '@/state/workspaceStore';
import { useWorkspace } from '@/state/workspaceStore';
import { useSettings } from '@/state/settingsStore';
import { useContextMenu } from '@/ui/ContextMenu';
import { IconButton } from '@/ui/primitives';
import { formatBytes, formatDate, fileKind, joinPath, parentPath } from '@/lib/format';
import { OrtakLog } from '@/diagnostics/OrtakLog';

const PAGE_SIZE = 100;

export type OperationRequest = (op: 'copy' | 'move' | 'recycle', entries: Entry[]) => void;

export function FileBrowser({ engine, panel, tab, onPreview, onTransferRequest }: {
  engine: FileEngine;
  panel: Panel;
  tab: Tab;
  onPreview(entry: Entry): void;
  onTransferRequest: OperationRequest;
}) {
  const { settings } = useSettingsSafe();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const ctx = useContextMenu();
  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef(false);

  const viewMode = settings.viewMode;
  const showHidden = settings.showHidden;
  const lowResource = settings.lowResource;

  useEffect(() => {
    setSelected(new Set());
    setQuery('');
  }, [tab.id]);

  const loadPage = useCallback(async (offset: number, append: boolean) => {
    setLoading(true);
    setError(null);
    abortRef.current = !append ? false : abortRef.current;
    try {
      const res = await engine.list({
        root: 'C:',
        relative: tab.path.startsWith('C:') && tab.path !== 'C:' ? tab.path.slice(3) : tab.path === 'C:' ? '' : tab.path,
        offset,
        limit: PAGE_SIZE,
        query: query || undefined,
        showHidden,
      });
      if (abortRef.current) return;
      if (res.status === 'ok') {
        setEntries((prev) => (append ? [...prev, ...res.entries] : res.entries));
        setTotal(res.total);
        OrtakLog.debug('browser', 'list.ok', { path: tab.path, total: res.total, returned: res.returned });
      } else {
        if (!append) { setEntries([]); setTotal(0); }
        setError(res.message ?? 'Liste alınamadı');
        OrtakLog.warn('browser', 'list.fail', { path: tab.path, msg: res.message ?? null });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Beklenmeyen hata');
    } finally {
      setLoading(false);
    }
  }, [engine, tab.path, query, showHidden]);

  useEffect(() => {
    void loadPage(0, false);
  }, [loadPage, tab.path]);

  const canLoadMore = entries.length < total && !loading;
  const loadMore = useCallback(() => {
    if (canLoadMore) void loadPage(entries.length, true);
  }, [canLoadMore, entries.length, loadPage]);

  function openEntry(entry: Entry) {
    if (entry.kind === 'directory') {
      const next = joinPath(tab.path, '', entry.name);
      useWorkspace.getState().navigate(panel.id, tab.id, next);
    } else {
      onPreview(entry);
    }
  }

  function toggleSelect(entry: Entry, additive: boolean) {
    setSelected((prev) => {
      const next = additive ? new Set(prev) : new Set<string>();
      const key = entry.name;
      if (additive && prev.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const selectedEntries = useMemo(
    () => entries.filter((e) => selected.has(e.name)),
    [entries, selected],
  );

  function rowMenu(e: React.MouseEvent, entry: Entry | null) {
    e.preventDefault();
    const targets = entry ? (selected.has(entry.name) ? selectedEntries : [entry]) : [];
    ctx.open(e.clientX, e.clientY, targets.length === 0 ? [
      {
        label: 'Gizli dosyaları göster/geç',
        onSelect: () => useSettingsSafe().set('showHidden', !showHidden),
      },
    ] : [
      { label: 'Aç', disabled: entry?.kind !== 'directory', onSelect: () => entry && openEntry(entry) },
      { label: 'Önizle', disabled: entry?.kind !== 'file', onSelect: () => entry && onPreview(entry) },
      { label: 'Sık kullanılara ekle', disabled: entry?.kind !== 'directory', onSelect: () => entry && useWorkspace.getState().addFavorite(entry.name, joinPath(tab.path, '', entry.name)) },
      { label: 'Kopyala…', onSelect: () => onTransferRequest('copy', targets) },
      { label: 'Taşı…', disabled: !engine.info.destructiveCapable, onSelect: () => onTransferRequest('move', targets) },
      { label: 'Geri dönüşüme gönder…', danger: true, disabled: !engine.info.destructiveCapable, onSelect: () => onTransferRequest('recycle', targets) },
      {
        label: 'Yeniden adlandır…',
        disabled: targets.length !== 1 || !engine.info.destructiveCapable,
        onSelect: () => {
          const target = targets[0];
          const newName = window.prompt('Yeni ad:', target.name);
          if (!newName || newName === target.name) return;
          onTransferRequest('rename' as never, [target]);
          OrtakLog.info('browser', 'rename.requested', { name: target.name });
        },
      },
    ]);
  }

  const crumbs = useMemo(() => splitPath(tab.path), [tab.path]);

  return (
    <div className="flex h-full min-h-0 flex-col" onContextMenu={(e) => rowMenu(e, null)}>
      {/* Breadcrumb + toolbar */}
      <div className="flex items-center gap-1 border-b border-line px-2 py-1.5">
        <IconButton title="Geri" onClick={() => useWorkspace.getState().navigateBack(panel.id, tab.id)}><ArrowLeft size={16} /></IconButton>
        <IconButton title="İleri" onClick={() => useWorkspace.getState().navigateForward(panel.id, tab.id)}><ArrowRight size={16} /></IconButton>
        <IconButton title="Üst klasör" onClick={() => useWorkspace.getState().navigate(panel.id, tab.id, parentPath(tab.path))}><ArrowUp size={16} /></IconButton>
        <IconButton title="Yenile" onClick={() => void loadPage(0, false)}><RotateCw size={15} /></IconButton>

        <nav aria-label="Konum" className="mx-2 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-lg bg-app px-2 py-1 text-[13px]">
          {crumbs.map((c, i) => (
            <span key={c.path} className="flex shrink-0 items-center">
              {i > 0 && <ChevronRight size={13} className="text-inkDim" />}
              <button
                type="button"
                className="focus-ring rounded px-1.5 py-0.5 hover:bg-surface2 hover:text-accent"
                onClick={() => useWorkspace.getState().navigate(panel.id, tab.id, c.path)}
              >
                {c.label}
              </button>
            </span>
          ))}
        </nav>

        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-inkDim" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ara…"
            aria-label="Bu klasörde ara"
            className="focus-ring w-36 rounded-lg border border-line bg-app py-1 pl-7 pr-2 text-[13px] placeholder:text-inkDim"
          />
        </div>
        <IconButton title="Liste görünümü" active={viewMode === 'list'} onClick={() => useSettingsSafe().set('viewMode', 'list')}><List size={16} /></IconButton>
        <IconButton title="Izgara görünümü" active={viewMode === 'grid'} onClick={() => useSettingsSafe().set('viewMode', 'grid')}><Grid2X2 size={16} /></IconButton>
      </div>

      {/* Status strip */}
      <div className="flex items-center justify-between border-b border-line px-3 py-1 text-[11px] text-inkDim">
        <span>{total} öğe · {selected.size} seçili · {engine.info.label}</span>
        <span className="flex items-center gap-1">
          {loading && <Loader2 size={12} className="animate-spin" />}
          {error && <span className="text-bad">{error}</span>}
        </span>
      </div>

      {/* Content */}
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto" data-low-resource={lowResource}>
        {viewMode === 'list' ? (
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface text-[11px] uppercase tracking-wider text-inkDim">
              <tr>
                <th className="px-3 py-2 font-medium">Ad</th>
                <th className="px-3 py-2 font-medium">Tür</th>
                <th className="px-3 py-2 font-medium text-right">Boyut</th>
                <th className="px-3 py-2 font-medium">Değiştirme</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <FileRow
                  key={entry.name}
                  entry={entry}
                  selected={selected.has(entry.name)}
                  onSelect={(additive) => toggleSelect(entry, additive)}
                  onOpen={() => openEntry(entry)}
                  onMenu={(e) => rowMenu(e, entry)}
                  onDragStart={(e) => e.dataTransfer.setData('application/ortak-entry', JSON.stringify({ path: tab.path, name: entry.name }))}
                />
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2 p-3">
            {entries.map((entry) => (
              <FileCard
                key={entry.name}
                entry={entry}
                selected={selected.has(entry.name)}
                onSelect={(additive) => toggleSelect(entry, additive)}
                onOpen={() => openEntry(entry)}
                onMenu={(e) => rowMenu(e, entry)}
                onDragStart={(e) => e.dataTransfer.setData('application/ortak-entry', JSON.stringify({ path: tab.path, name: entry.name }))}
              />
            ))}
          </div>
        )}
        {canLoadMore && (
          <div className="grid place-items-center p-3">
            <button type="button" onClick={loadMore} className="focus-ring rounded-lg border border-line px-3 py-1.5 text-[13px] hover:bg-surface2">
              Daha fazla yükle ({entries.length}/{total})
            </button>
          </div>
        )}
        {entries.length === 0 && !loading && !error && (
          <div className="grid place-items-center p-8 text-sm text-inkDim">Bu klasör boş.</div>
        )}
      </div>
    </div>
  );
}

function FileRow({ entry, selected, onSelect, onOpen, onMenu, onDragStart }: {
  entry: Entry;
  selected: boolean;
  onSelect(additive: boolean): void;
  onOpen(): void;
  onMenu(e: React.MouseEvent): void;
  onDragStart(e: React.DragEvent): void;
}) {
  const kind = fileKind(entry.kind, entry.ext);
  return (
    <tr
      className={`cursor-default border-b border-line/50 transition-colors ${
        selected ? 'bg-accentSoft' : 'hover:bg-surface2'
      }`}
      onClick={(e) => onSelect(e.ctrlKey || e.metaKey || e.shiftKey)}
      onDoubleClick={onOpen}
      onContextMenu={onMenu}
      draggable
      onDragStart={onDragStart}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
    >
      <td className="flex items-center gap-2 px-3 py-1.5">
        {entry.kind === 'directory' ? <Folder size={15} className="shrink-0 text-accent" /> : <FileGlyph kind={kind} />}
        <span className="truncate">{entry.name}</span>
        {entry.hidden && <span className="rounded bg-surface2 px-1 text-[10px] text-inkDim">gizli</span>}
      </td>
      <td className="px-3 py-1.5 text-inkDim">{kind}</td>
      <td className="px-3 py-1.5 text-right tabular-nums text-inkDim">{entry.kind === 'file' ? formatBytes(entry.bytes) : '—'}</td>
      <td className="px-3 py-1.5 text-inkDim">{formatDate(entry.modified)}</td>
    </tr>
  );
}

function FileCard({ entry, selected, onSelect, onOpen, onMenu, onDragStart }: {
  entry: Entry;
  selected: boolean;
  onSelect(additive: boolean): void;
  onOpen(): void;
  onMenu(e: React.MouseEvent): void;
  onDragStart(e: React.DragEvent): void;
}) {
  const kind = fileKind(entry.kind, entry.ext);
  return (
    <button
      type="button"
      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors ${
        selected ? 'border-accent bg-accentSoft' : 'border-transparent hover:border-line hover:bg-surface2'
      }`}
      onClick={(e) => onSelect(e.ctrlKey || e.metaKey)}
      onDoubleClick={onOpen}
      onContextMenu={onMenu}
      draggable
      onDragStart={onDragStart}
    >
      {entry.kind === 'directory'
        ? <Folder size={30} className="text-accent" strokeWidth={1.5} />
        : <FileGlyph kind={kind} size={30} />}
      <span className="line-clamp-2 text-[12px] leading-tight">{entry.name}</span>
      <span className="text-[10px] text-inkDim">{entry.kind === 'file' ? formatBytes(entry.bytes) : 'Klasör'}</span>
    </button>
  );
}

function FileGlyph({ kind, size = 15 }: { kind: string; size?: number }) {
  const glyph: Record<string, string> = {
    Resim: '🖼️', Ses: '🎵', Video: '🎬', PDF: '📕', Belge: '📄', Tablo: '📊', Arşiv: '🗜️', Uygulama: '⚙️', Metin: '📄', Dosya: '📄',
  };
  return <span style={{ fontSize: size - 2, lineHeight: 1 }} role="img" aria-label={kind}>{glyph[kind] ?? '📄'}</span>;
}

function splitPath(path: string): { label: string; path: string }[] {
  const sep = path.includes('\\') ? '\\' : '/';
  const parts = path.split(sep).filter(Boolean);
  const crumbs: { label: string; path: string }[] = [];
  let acc = '';
  parts.forEach((part, i) => {
    if (i === 0) {
      acc = part.endsWith(':') ? part + sep : part;
      crumbs.push({ label: part, path: acc });
    } else {
      acc = acc.endsWith(sep) ? acc + part : acc + sep + part;
      crumbs.push({ label: part, path: acc });
    }
  });
  return crumbs;
}

function useSettingsSafe() {
  return useSettings();
}
