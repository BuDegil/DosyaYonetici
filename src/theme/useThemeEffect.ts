import { useEffect } from 'react';
import { useSettings, ACCENTS } from '@/state/settingsStore';

export function useThemeEffect() {
  const { settings } = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    const accent = ACCENTS[settings.accent] ?? ACCENTS.teal;
    root.style.setProperty('--accent-h', String(accent.hue));
    root.style.setProperty('--glass-color', settings.glassColor);
    root.style.setProperty('--glass-alpha', String(settings.glassOpacity));
    root.classList.toggle('low-resource', settings.lowResource);
  }, [settings]);
}
