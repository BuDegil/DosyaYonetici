import { useEffect, useState } from 'react';
import { Lock, Package, ShieldCheck, Upload } from 'lucide-react';
import { Modal, Select, Toggle } from '@/ui/primitives';

export interface PluginDef {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  permissions: string[];
  description: string;
}

const BUILTIN_PLUGINS: PluginDef[] = [
  {
    id: 'dup-finder', name: 'Kopya Bulucu', version: '1.2.0', enabled: true,
    permissions: ['fs:read'], description: 'Belirtilen klasörlerde içerik benzerliğiyle kopya dosyaları bulur.',
  },
  {
    id: 'disk-analyzer', name: 'Disk Analizi', version: '1.0.3', enabled: true,
    permissions: ['fs:read'], description: 'Klasör boyutlarını görselleştirir, en büyük öğeleri listeler.',
  },
  {
    id: 'folder-diff', name: 'Klasör Karşılaştırma', version: '0.9.1', enabled: false,
    permissions: ['fs:read'], description: 'İki klasörü karşılaştırır, farkları raporlar.',
  },
  {
    id: 'sync', name: 'Eşitleme', version: '0.8.0', enabled: false,
    permissions: ['fs:read', 'fs:write'], description: 'İki klasörü tek yönlü eşitler. Önce kuru çalıştırma önerilir.',
  },
  {
    id: 'ocr', name: 'OCR', version: '0.5.0', enabled: false,
    permissions: ['fs:read', 'cpu'], description: 'Resimlerden metin çıkarır (masaüstü motoru gerekir).',
  },
];

/**
 * Local plugin manager. Plugins run in isolated workers and only get the
 * permissions explicitly listed here. In browser demo mode no code is loaded —
 * the manager itself is functional and versioned.
 */
export function PluginManagerDialog({ onClose }: { onClose(): void }) {
  const [plugins, setPlugins] = useState<PluginDef[]>(() => {
    try {
      const raw = localStorage.getItem('ortakdosya.plugins.v1');
      return raw ? JSON.parse(raw) : BUILTIN_PLUGINS;
    } catch {
      return BUILTIN_PLUGINS;
    }
  });

  useEffect(() => {
    localStorage.setItem('ortakdosya.plugins.v1', JSON.stringify(plugins));
  }, [plugins]);

  function toggle(id: string, enabled: boolean) {
    setPlugins((ps) => ps.map((p) => (p.id === id ? { ...p, enabled } : p)));
  }

  return (
    <Modal title="Eklenti Yöneticisi" onClose={onClose} width="max-w-2xl">
      <div className="space-y-2">
        {plugins.map((p) => (
          <div key={p.id} className="rounded-xl border border-line bg-app p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[13px] font-semibold">
                  <Package size={14} className="text-accent" />
                  {p.name}
                  <span className="rounded bg-surface2 px-1.5 py-0.5 text-[10px] text-inkDim">v{p.version}</span>
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-inkDim">{p.description}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {p.permissions.map((perm) => (
                    <span key={perm} className="flex items-center gap-1 rounded-full bg-surface2 px-2 py-0.5 text-[10px] text-inkDim">
                      {perm.startsWith('fs:write') ? <ShieldCheck size={10} /> : <Lock size={10} />}
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
              <Toggle label="" checked={p.enabled} onChange={(v) => toggle(p.id, v)} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-inkDim">
        <Upload size={14} className="mt-0.5 shrink-0" />
        Yerel eklenti yükleme: eklentiler izole worker içinde çalışır, yalnızca listelenen izinlere sahiptir.
        Tarayıcı demosunda harici kod yüklenmez.
      </p>
    </Modal>
  );
}
