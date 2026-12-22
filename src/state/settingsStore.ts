import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EngineMode } from '@/engine';

export type ThemeMode = 'dark' | 'light';

export interface Settings {
  theme: ThemeMode;
  accent: string;
  glassColor: string;
  glassOpacity: number;
  lowResource: boolean;
  showHidden: boolean;
  viewMode: 'list' | 'grid';
  engineMode: EngineMode;
  autoHideToolbar: boolean;
  inactivityFade: boolean;
  language: 'tr';
}

export const ACCENTS: Record<string, { label: string; hue: number }> = {
  teal: { label: 'Turkuaz', hue: 172 },
  blue: { label: 'Mavi', hue: 214 },
  amber: { label: 'Kehribar', hue: 38 },
  rose: { label: 'Gül', hue: 348 },
  green: { label: 'Yeşil', hue: 130 },
};

interface SettingsState {
  settings: Settings;
  set<K extends keyof Settings>(key: K, value: Settings[K]): void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      settings: {
        theme: 'dark',
        accent: 'teal',
        glassColor: '#0f172a',
        glassOpacity: 0.7,
        lowResource: false,
        showHidden: false,
        viewMode: 'list',
        engineMode: 'auto',
        autoHideToolbar: false,
        inactivityFade: false,
        language: 'tr',
      },
      set: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
    }),
    { name: 'ortakdosya.settings.v1' },
  ),
);
