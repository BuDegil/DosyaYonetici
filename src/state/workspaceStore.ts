import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { JournalEntry } from '@/engine';

export interface Workspace {
  id: string;
  name: string;
  root: string;
}

export interface Favorite {
  id: string;
  name: string;
  path: string;
  group: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  matches: string[];
}

export interface Tab {
  id: string;
  title: string;
  path: string;
  history: string[];
  historyIndex: number;
  viewMode?: 'list' | 'grid';
}

export interface Panel {
  id: string;
  tabs: Tab[];
  activeTabId: string;
  /** flex ratio within the split layout; 0 means closed */
  size: number;
}

interface WorkspaceState {
  workspaceId: string;
  workspaces: Workspace[];
  panels: Panel[];
  activePanelId: string;
  favorites: Favorite[];
  tags: Tag[];
  journal: JournalEntry[];
  selection: string[];
  // actions
  setActivePanel(id: string): void;
  addPanel(): void;
  closePanel(id: string): void;
  setPanelSize(id: string, size: number): void;
  addTab(panelId: string, path?: string): void;
  closeTab(panelId: string, tabId: string): void;
  navigate(panelId: string, tabId: string, path: string): void;
  navigateBack(panelId: string, tabId: string): void;
  navigateForward(panelId: string, tabId: string): void;
  setSelection(paths: string[]): void;
  addFavorite(name: string, path: string, group?: string): void;
  removeFavorite(id: string): void;
  addTag(name: string, color: string, matches: string[]): void;
  removeTag(id: string): void;
  addJournalEntry(entry: JournalEntry): void;
  setWorkspace(id: string): void;
  addWorkspace(name: string, root: string): string;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeTab(path = 'C:\\Users\\oyku\\Belgeler'): Tab {
  return { id: uid('tab'), title: path.split('\\').pop() || path, path, history: [path], historyIndex: 0 };
}

function makePanel(path?: string): Panel {
  const tab = makeTab(path);
  return { id: uid('panel'), tabs: [tab], activeTabId: tab.id, size: 1 };
}

interface PersistedWorkspace {
  workspaceId: string;
  workspaces: Workspace[];
  panels: Panel[];
  activePanelId: string;
  favorites: Favorite[];
  tags: Tag[];
}

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaceId: 'default',
      workspaces: [{ id: 'default', name: 'Genel', root: 'C:\\Users\\oyku' }],
      panels: [makePanel()],
      activePanelId: '',
      favorites: [
        { id: 'f1', name: 'Belgeler', path: 'C:\\Users\\oyku\\Belgeler', group: 'Sık Kullanılanlar' },
        { id: 'f2', name: 'Resimler', path: 'C:\\Users\\oyku\\Resimler', group: 'Sık Kullanılanlar' },
        { id: 'f3', name: 'Projeler', path: 'C:\\Users\\oyku\\Projeler', group: 'İş' },
      ],
      tags: [
        { id: 't1', name: 'Önemli', color: '#f59e0b', matches: ['teklif-2026.pdf'] },
        { id: 't2', name: 'Taslak', color: '#38bdf8', matches: ['notlar.md'] },
      ],
      journal: [],
      selection: [],

      setActivePanel: (id) => set({ activePanelId: id }),
      addPanel: () =>
        set((s) => {
          const p = makePanel();
          return { panels: [...s.panels, { ...p, size: 1 }], activePanelId: p.id };
        }),
      closePanel: (id) =>
        set((s) => {
          if (s.panels.length <= 1) return s;
          const panels = s.panels.filter((p) => p.id !== id);
          return {
            panels: panels.map((p) => ({ ...p, size: 1 })),
            activePanelId: s.activePanelId === id ? panels[0].id : s.activePanelId,
          };
        }),
      setPanelSize: (id, size) =>
        set((s) => ({ panels: s.panels.map((p) => (p.id === id ? { ...p, size } : p)) })),
      addTab: (panelId, path) =>
        set((s) => ({
          panels: s.panels.map((p) => {
            if (p.id !== panelId) return p;
            const tab = makeTab(path);
            return { ...p, tabs: [...p.tabs, tab], activeTabId: tab.id };
          }),
        })),
      closeTab: (panelId, tabId) =>
        set((s) => ({
          panels: s.panels.map((p) => {
            if (p.id !== panelId) return p;
            if (p.tabs.length <= 1) return p;
            const tabs = p.tabs.filter((t) => t.id !== tabId);
            return { ...p, tabs, activeTabId: p.activeTabId === tabId ? tabs[tabs.length - 1].id : p.activeTabId };
          }),
        })),
      navigate: (panelId, tabId, path) =>
        set((s) => ({
          panels: s.panels.map((p) => {
            if (p.id !== panelId) return p;
            return {
              ...p,
              tabs: p.tabs.map((t) => {
                if (t.id !== tabId) return t;
                const history = [...t.history.slice(0, t.historyIndex + 1), path];
                return { ...t, path, title: path.split('\\').pop() || path, history, historyIndex: history.length - 1 };
              }),
            };
          }),
        })),
      navigateBack: (panelId, tabId) =>
        set((s) => ({
          panels: s.panels.map((p) => {
            if (p.id !== panelId) return p;
            return {
              ...p,
              tabs: p.tabs.map((t) => {
                if (t.id !== tabId || t.historyIndex <= 0) return t;
                const historyIndex = t.historyIndex - 1;
                const path = t.history[historyIndex];
                return { ...t, historyIndex, path, title: path.split('\\').pop() || path };
              }),
            };
          }),
        })),
      navigateForward: (panelId, tabId) =>
        set((s) => ({
          panels: s.panels.map((p) => {
            if (p.id !== panelId) return p;
            return {
              ...p,
              tabs: p.tabs.map((t) => {
                if (t.id !== tabId || t.historyIndex >= t.history.length - 1) return t;
                const historyIndex = t.historyIndex + 1;
                const path = t.history[historyIndex];
                return { ...t, historyIndex, path, title: path.split('\\').pop() || path };
              }),
            };
          }),
        })),
      setSelection: (paths) => set({ selection: paths }),
      addFavorite: (name, path, group = 'Sık Kullanılanlar') =>
        set((s) => ({ favorites: [...s.favorites, { id: uid('fav'), name, path, group }] })),
      removeFavorite: (id) => set((s) => ({ favorites: s.favorites.filter((f) => f.id !== id) })),
      addTag: (name, color, matches) => set((s) => ({ tags: [...s.tags, { id: uid('tag'), name, color, matches }] })),
      removeTag: (id) => set((s) => ({ tags: s.tags.filter((t) => t.id !== id) })),
      addJournalEntry: (entry) => set((s) => ({ journal: [entry, ...s.journal].slice(0, 200) })),
      setWorkspace: (id) => set({ workspaceId: id }),
      addWorkspace: (name, root) => {
        const id = uid('ws');
        set((s) => ({ workspaces: [...s.workspaces, { id, name, root }], workspaceId: id }));
        return id;
      },
    }),
    {
      name: 'ortakdosya.workspace.v1',
      partialize: (s): PersistedWorkspace => ({
        workspaceId: s.workspaceId,
        workspaces: s.workspaces,
        panels: s.panels,
        activePanelId: s.activePanelId,
        favorites: s.favorites,
        tags: s.tags,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && !state.activePanelId && state.panels.length > 0) {
          state.setActivePanel(state.panels[0].id);
        }
      },
    },
  ),
);

export function activePanel(s: WorkspaceState): Panel | undefined {
  return s.panels.find((p) => p.id === s.activePanelId) ?? s.panels[0];
}

export function activeTab(p: Panel | undefined): Tab | undefined {
  if (!p) return undefined;
  return p.tabs.find((t) => t.id === p.activeTabId) ?? p.tabs[0];
}
