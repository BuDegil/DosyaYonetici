import { useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import { ACCENTS, useSettings } from '@/state/settingsStore';
import { Modal, Select, Toggle } from '@/ui/primitives';

export function SettingsDialog({ onClose }: { onClose(): void }) {
  const { settings, set } = useSettings();
  const [color, setColor] = useState(settings.glassColor);
  const [opacity, setOpacity] = useState(settings.glassOpacity);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  function updateGlass(c: string, o: number) {
    setColor(c);
    setOpacity(o);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      set('glassColor', c);
      set('glassOpacity', o);
    }, 200);
  }

  return (
    <Modal title="Ayarlar" onClose={onClose} width="max-w-md">
      <div className="space-y-5">
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Palette size={14} /> Görünüm</h3>
          <Select label="Tema" value={settings.theme} onChange={(v) => set('theme', v as 'dark' | 'light')}
            options={[{ value: 'dark', label: 'Koyu' }, { value: 'light', label: 'Açık' }]} />
          <div>
            <p className="mb-1.5 text-[13px] text-inkDim">Vurgu rengi</p>
            <div className="flex gap-2">
              {Object.entries(ACCENTS).map(([key, a]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={a.label}
                  aria-pressed={settings.accent === key}
                  onClick={() => set('accent', key)}
                  className={`focus-ring h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                    settings.accent === key ? 'border-ink' : 'border-transparent'
                  }`}
                  style={{ background: `hsl(${a.hue} 72% 46%)` }}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] text-inkDim">Cam rengi ve saydamlığı</p>
            <div className="flex items-center gap-3">
              <input type="color" value={color} onChange={(e) => updateGlass(e.target.value, opacity)}
                className="h-8 w-10 cursor-pointer rounded border border-line bg-surface" aria-label="Cam rengi" />
              <input type="range" min={0.1} max={1} step={0.05} value={opacity}
                onChange={(e) => updateGlass(color, Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]" aria-label="Cam saydamlığı" />
              <span className="w-10 text-right text-[12px] tabular-nums text-inkDim">{Math.round(opacity * 100)}%</span>
            </div>
          </div>
          <Toggle label="Düşük kaynak modu (animasyon/blur kapat)" checked={settings.lowResource} onChange={(v) => set('lowResource', v)} />
        </section>

        <section className="space-y-2 border-t border-line pt-4">
          <h3 className="text-[13px] font-semibold">Davranış</h3>
          <Toggle label="Gizli dosyaları göster" checked={settings.showHidden} onChange={(v) => set('showHidden', v)} />
          <Toggle label="Araç çubuğunu otomatik gizle" checked={settings.autoHideToolbar} onChange={(v) => set('autoHideToolbar', v)} />
          <Toggle label="Boşta karanlıkta solma" checked={settings.inactivityFade} onChange={(v) => set('inactivityFade', v)} />
        </section>

        <section className="space-y-2 border-t border-line pt-4">
          <h3 className="text-[13px] font-semibold">Motor</h3>
          <Select label="Dosya motoru" value={settings.engineMode} onChange={(v) => set('engineMode', v as typeof settings.engineMode)}
            options={[
              { value: 'auto', label: 'Otomatik (varsa yerel)' },
              { value: 'demo', label: 'Demo veri (tarayıcı)' },
              { value: 'native', label: 'Masaüstü (yerel IPC)' },
            ]} />
          <p className="text-[12px] leading-relaxed text-inkDim">
            Tarayıcı modunda yıkıcı işlemler (taşı, sil, yeniden adlandır) simüle edilmez; yalnızca masaüstü
            motoruna bağlıyken çalışır.
          </p>
        </section>
      </div>
    </Modal>
  );
}
