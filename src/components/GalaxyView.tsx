import { useEffect, useMemo, useRef, useState } from 'react';
import { Grid3X3, Loader2, Search, ZoomIn, ZoomOut } from 'lucide-react';
import type { FileEngine } from '@/engine';
import type { Entry } from '@/engine';
import { Modal, IconButton } from '@/ui/primitives';
import { useWorkspace } from '@/state/workspaceStore';
import { fileKind } from '@/lib/format';
import { OrtakLog } from '@/diagnostics/OrtakLog';

interface Star {
  name: string;
  path: string;
  kind: 'directory' | 'file';
  bytes: number;
  ext?: string;
  x: number;
  y: number;
  size: number;
  hue: number;
}

const TYPE_HUES: Record<string, number> = {
  Klasör: 210, Resim: 30, Ses: 300, Video: 340, PDF: 0, Belge: 50, Tablo: 140, Arşiv: 260, Uygulama: 180, Metin: 190, Dosya: 220,
};

/**
 * File Galaxy — 2D spatial file browser (canvas).
 * Drives = galaxies, folders = star systems, files = nodes.
 * Layout is purely visual: physical paths are never modified.
 */
export function GalaxyView({ engine, root, onClose }: { engine: FileEngine; root: string; onClose(): void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stars, setStars] = useState<Star[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Star | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const addTab = useWorkspace((s) => s.addTab);
  const activePanelId = useWorkspace((s) => s.activePanelId);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const collected: Star[] = [];
      const dirs = [{ path: '', depth: 0 }];
      let visited = 0;
      while (dirs.length > 0 && visited < 40 && !cancelled) {
        const { path, depth } = dirs.shift()!;
        visited += 1;
        const rel = path.startsWith('C:') && path !== 'C:' ? path.slice(3) : path === 'C:' ? '' : path;
        const res = await engine.list({ root, relative: rel, offset: 0, limit: 200 });
        if (res.status !== 'ok') continue;
        for (const entry of res.entries) {
          const star = toStar(entry, path, depth);
          if (star) collected.push(star);
          if (entry.kind === 'directory' && depth < 2) {
            dirs.push({ path: joinChild(path, entry.name), depth: depth + 1 });
          }
        }
      }
      if (!cancelled) {
        setStars(layout(collected));
        setLoading(false);
        OrtakLog.info('galaxy', 'layout.done', { stars: collected.length });
      }
    })();
    return () => { cancelled = true; };
  }, [engine, root]);

  const filtered = useMemo(
    () => (query ? stars.filter((s) => s.name.toLowerCase().includes(query.toLowerCase())) : stars),
    [stars, query],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    function draw() {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      if (canvas!.width !== w * dpr) { canvas!.width = w * dpr; canvas!.height = h * dpr; }
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const grad = ctx!.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 1.4);
      grad.addColorStop(0, '#0d1526');
      grad.addColorStop(1, '#05080f');
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, w, h);

      // starfield
      ctx!.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < 90; i += 1) {
        const sx = ((i * 977) % w);
        const sy = ((i * 613) % h);
        ctx!.fillRect(sx, sy, 1, 1);
      }

      ctx!.save();
      ctx!.translate(w / 2 + pan.x, h / 2 + pan.y);
      ctx!.scale(zoom, zoom);

      for (const star of filtered) {
        const r = star.size;
        const hue = star.hue;
        const isSel = selected?.name === star.name && selected?.path === star.path;
        // glow
        const glow = ctx!.createRadialGradient(star.x, star.y, 0, star.x, star.y, r * 3);
        glow.addColorStop(0, `hsla(${hue}, 80%, 65%, ${isSel ? 0.9 : 0.45})`);
        glow.addColorStop(1, 'transparent');
        ctx!.fillStyle = glow;
        ctx!.fillRect(star.x - r * 3, star.y - r * 3, r * 6, r * 6);
        ctx!.fillStyle = `hsl(${hue}, 75%, ${isSel ? 75 : 62}%)`;
        ctx!.beginPath();
        ctx!.arc(star.x, star.y, r, 0, Math.PI * 2);
        ctx!.fill();
        if (zoom > 0.8 || isSel || star.kind === 'directory') {
          ctx!.fillStyle = 'rgba(230,237,247,0.85)';
          ctx!.font = `${star.kind === 'directory' ? 600 : 400} 11px Inter, sans-serif`;
          ctx!.textAlign = 'center';
          ctx!.fillText(star.name.slice(0, 22), star.x, star.y + r + 13);
        }
      }
      ctx!.restore();
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [filtered, zoom, pan, selected]);

  function hitTest(clientX: number, clientY: number): Star | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - canvas.clientWidth / 2 - pan.x) / zoom;
    const y = (clientY - rect.top - canvas.clientHeight / 2 - pan.y) / zoom;
    for (const s of filtered) {
      if ((s.x - x) ** 2 + (s.y - y) ** 2 <= (s.size + 4) ** 2) return s;
    }
    return null;
  }

  return (
    <Modal title="Dosya Galaksisi" onClose={onClose} width="max-w-5xl">
      <div className="flex items-center gap-2 pb-2">
        <div className="relative flex-1">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-inkDim" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Yıldız ara…"
            className="focus-ring w-full rounded-lg border border-line bg-app py-1 pl-7 pr-2 text-[13px] placeholder:text-inkDim"
          />
        </div>
        <IconButton title="Uzaklaş" onClick={() => setZoom((z) => Math.max(0.3, z - 0.15))}><ZoomOut size={15} /></IconButton>
        <IconButton title="Yaklaş" onClick={() => setZoom((z) => Math.min(3, z + 0.15))}><ZoomIn size={15} /></IconButton>
        <IconButton title="Ortala" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}><Grid3X3 size={15} /></IconButton>
      </div>

      <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line">
        <canvas
          ref={canvasRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          onMouseDown={(e) => { dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }; }}
          onMouseMove={(e) => {
            if (!dragRef.current) return;
            setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
          }}
          onMouseUp={() => { dragRef.current = null; }}
          onMouseLeave={() => { dragRef.current = null; }}
          onClick={(e) => {
            const hit = hitTest(e.clientX, e.clientY);
            setSelected(hit);
          }}
          onDoubleClick={(e) => {
            const hit = hitTest(e.clientX, e.clientY);
            if (hit?.kind === 'directory' && activePanelId) {
              addTab(activePanelId, hit.path);
              onClose();
            }
          }}
          role="application"
          aria-label="Galaksi görünümü — sürükle, yakınlaş, çift tıkla"
        />
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="animate-spin text-white" size={26} />
          </div>
        )}
        {selected && (
          <div className="absolute bottom-2 left-2 rounded-lg border border-line bg-elevated/90 px-3 py-2 text-[12px]">
            <p className="font-semibold">{selected.name}</p>
            <p className="text-inkDim">{fileKind(selected.kind, selected.ext)} · {selected.path}</p>
            {selected.kind === 'directory' && (
              <p className="mt-0.5 text-[11px] text-accent">Çift tıkla → bu klasörü sekmede aç</p>
            )}
          </div>
        )}
      </div>
      <p className="pt-2 text-[11px] text-inkDim">
        Galaksi yerleşimi yalnızca görseldir — dosyaların gerçek konumları hiçbir zaman değiştirilmez.
      </p>
    </Modal>
  );
}

function toStar(entry: Entry, parentPath: string, depth: number): Star | null {
  const kind = fileKind(entry.kind, entry.ext);
  const hue = TYPE_HUES[kind] ?? 220;
  return {
    name: entry.name,
    path: entry.kind === 'directory' ? joinChild(parentPath, entry.name) : parentPath,
    kind: entry.kind,
    bytes: entry.bytes,
    ext: entry.ext,
    x: 0,
    y: 0,
    size: entry.kind === 'directory' ? Math.max(7, Math.min(16, 8 + depth)) : Math.max(3, Math.min(11, Math.log10(Math.max(entry.bytes, 1)))),
    hue,
  };
}

function layout(stars: Star[]): Star[] {
  const dirs = stars.filter((s) => s.kind === 'directory');
  const files = stars.filter((s) => s.kind === 'file');
  const placed: Star[] = [];
  const R = 260;
  dirs.forEach((d, i) => {
    const angle = (i / Math.max(dirs.length, 1)) * Math.PI * 2;
    d.x = Math.cos(angle) * R * 0.55;
    d.y = Math.sin(angle) * R * 0.55;
    placed.push(d);
  });
  files.forEach((f, i) => {
    // cluster near a directory pseudo-randomly but deterministically
    const host = dirs[i % Math.max(dirs.length, 1)];
    const angle = (i * 2.399) % (Math.PI * 2);
    const radius = 40 + ((i * 37) % 130);
    f.x = (host ? host.x : 0) + Math.cos(angle) * radius;
    f.y = (host ? host.y : 0) + Math.sin(angle) * radius;
    placed.push(f);
  });
  return placed;
}

function joinChild(parent: string, name: string): string {
  const sep = parent.includes('\\') ? '\\' : '/';
  return parent.endsWith(sep) || parent === '' ? parent + name : parent + sep + name;
}
