import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FolderTree as TreeIcon, Orbit, History, LayoutPanelLeft, Package, Plus, Settings, Shield,
  Sparkles, X,
} from 'lucide-react';
import { createEngine, type EngineMode, type Entry, type FileEngine } from '@/engine';
import { useSettings } from '@/state/settingsStore';
import { useWorkspace } from '@/state/workspaceStore';
import { useThemeEffect } from '@/theme/useThemeEffect';
import { ContextMenuProvider } from '@/ui/ContextMenu';
import { IconButton } from '@/ui/primitives';
import { FolderTree } from '@/components/FolderTree';
import { FileBrowser, type OperationRequest } from '@/components/FileBrowser';
import { PreviewPanel } from '@/components/PreviewPanel';
import { TransferDialog, JournalDialog, type TransferDialogState } from '@/components/TransferDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { GalaxyView } from '@/components/GalaxyView';
import { PluginManagerDialog } from '@/components/PluginManagerDialog';
import { VaultDialog } from '@/components/VaultDialog';
import { LogDialog } from '@/components/LogDialog';
import { OrtakLog } from '@/diagnostics/OrtakLog';

export default function App() {
  useThemeEffect();
  const settings = useSettings((s) => s.settings);
  const panels = useWorkspace((s) => s.panels);
  const activePanelId = useWorkspace((s) => s.activePanelId);
  const setActivePanel = useWorkspace((s) => s.setActivePanel);
  const addPanel = useWorkspace((s) => s.addPanel);
  const closePanel = useWorkspace((s) => s.closePanel);
  const addTab = useWorkspace((s) => s.addTab);
  const closeTab = useWorkspace((s) => s.closeTab);
  const favorites = useWorkspace((s) => s.favorites);

  const [showSidebar, setShowSidebar] = useState(true);
  const [dialog, setDialog] = useState<null | 'settings' | 'journal' | 'plugins' | 'vault' | 'log' | 'galaxy'>(null);
  const [transfer, setTransfer] = useState<TransferDialogState | null>(null);
  const [preview, setPreview] = useState<Entry | null>(null);
  const [showTools, setShowTools] = useState(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>();

  const engine: FileEngine = createEngine(settings.engineMode as EngineMode);
  const root = 'C:';

  // inactivity fade for toolbars
  useEffect(() => {
    if (!settings.inactivityFade) { setShowTools(true); return; }
    const reset = () => {
      setShowTools(true);
      clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setShowTools(false), 4000);
    };
    reset();
    window.addEventListener('mousemove', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.removeEventListener('mousemove', reset);
      window.removeEventListener('keydown', reset);
      clearTimeout(idleTimer.current);
    };
  }, [settings.inactivityFade]);

  const activePanel = panels.find((p) => p.id === activePanelId) ?? panels[0];
  const activeTab = activePanel?.tabs.find((t) => t.id === activePanel.activeTabId) ?? activePanel?.tabs[0];

  const handleTransfer: OperationRequest = useCallback((op, entries) => {
    if (!activeTab) return;
    setTransfer({ op, entries, sourcePath: activeTab.path });
  }, [activeTab]);

  // keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey) {
        const ws = useWorkspace.getState();
        switch (e.key.toLowerCase()) {
          case 't':
            if (activePanel) { e.preventDefault(); addTab(activePanel.id); OrtakLog.debug('shell', 'shortcut.newtab'); }
            break;
          case 'b':
            e.preventDefault();
            setShowSidebar((v) => !v);
            break;
          case 'w':
            if (activePanel && activeTab) {
              e.preventDefault();
              closeTab(activePanel.id, activeTab.id);
            }
            break;
          case 'f':
            e.preventDefault();
            document.querySelector<HTMLInputElement>('input[aria-label="Bu klasörde ara"]')?.focus();
            break;
          case 'z':
            if (!e.shiftKey) {
              e.preventDefault();
              setDialog('journal');
            }
            break;
          default:
            if (e.key >= '1' && e.key <= '9') {
              const idx = Number(e.key) - 1;
              const target = ws.panels[idx];
              if (target) setActivePanel(target.id);
            }
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePanel, activeTab, addTab, closeTab, setActivePanel]);

  return (
    <ContextMenuProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-app text-ink">
        {/* Title bar */}
        <header
          className={`flex shrink-0 items-center gap-2 border-b border-line px-3 py-1.5 transition-opacity ${showTools ? '' : 'toolbar-dim opacity-25 hover:!opacity-100'}`}
        >
          <div className="flex items-center gap-2 pr-2">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-accent text-accentText">
              <Sparkles size={13} />
            </span>
            <h1 className="text-[13px] font-semibold tracking-tight">OrtakDosya</h1>
            <span className="rounded bg-surface2 px-1.5 py-0.5 text-[10px] text-inkDim">{engine.info.label}</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <IconButton title="Kenar çubuğu (Ctrl+B)" active={showSidebar} onClick={() => setShowSidebar((v) => !v)}><TreeIcon size={15} /></IconButton>
            <IconButton title="Yeni panel" onClick={() => { addPanel(); OrtakLog.debug('shell', 'panel.add'); }}><LayoutPanelLeft size={15} /></IconButton>
            <IconButton title="Dosya Galaksisi" onClick={() => setDialog('galaxy')}><Orbit size={15} /></IconButton>
            <IconButton title="İşlem geçmişi / geri al (Ctrl+Z)" onClick={() => setDialog('journal')}><History size={15} /></IconButton>
            <IconButton title="Eklentiler" onClick={() => setDialog('plugins')}><Package size={15} /></IconButton>
            <IconButton title="Şifreli kasa" onClick={() => setDialog('vault')}><Shield size={15} /></IconButton>
            <IconButton title="Tanılama (OrtakLog)" onClick={() => setDialog('log')}><Sparkles size={15} /></IconButton>
            <IconButton title="Ayarlar" onClick={() => setDialog('settings')}><Settings size={15} /></IconButton>
          </div>
        </header>

        {/* Body */}
        <div className="flex min-h-0 flex-1">
          {showSidebar && (
            <aside className="w-60 shrink-0 border-r border-line bg-surface/50">
              <FolderTree engine={engine} root={root} />
            </aside>
          )}

          <main className="flex min-w-0 flex-1 gap-1.5 p-1.5" aria-label="Dosya panelleri">
            {panels.map((panel) => {
              const tab = panel.tabs.find((t) => t.id === panel.activeTabId) ?? panel.tabs[0];
              const isActive = panel.id === (activePanel?.id ?? '');
              return (
                <section
                  key={panel.id}
                  className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-surface/70 transition-colors ${
                    isActive ? 'border-accent/60' : 'border-line'
                  }`}
                  onMouseDown={() => setActivePanel(panel.id)}
                  aria-label={`Panel ${panel.id}`}
                >
                  {/* Tabs */}
                  <div className="flex items-center gap-0.5 border-b border-line px-1.5 pt-1.5" role="tablist">
                    {panel.tabs.map((t) => (
                      <div
                        key={t.id}
                        className={`group flex max-w-44 items-center gap-1.5 rounded-t-lg border border-b-0 px-2.5 py-1 text-[12px] transition-colors ${
                          t.id === tab?.id ? 'border-line bg-app text-ink' : 'border-transparent text-inkDim hover:bg-surface2'
                        }`}
                        role="tab"
                        aria-selected={t.id === tab?.id}
                      >
                        <button
                          type="button"
                          className="focus-ring truncate"
                          onClick={() => useWorkspace.setState((s) => ({
                            panels: s.panels.map((p) => (p.id === panel.id ? { ...p, activeTabId: t.id } : p)),
                          }))}
                        >
                          {t.title}
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label={`Sekmeyi kapat: ${t.title}`}
                          className="rounded p-0.5 text-inkDim opacity-0 hover:text-bad group-hover:opacity-100"
                          onClick={(e) => { e.stopPropagation(); closeTab(panel.id, t.id); }}
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                    <IconButton title="Yeni sekme (Ctrl+T)" onClick={() => addTab(panel.id)}><Plus size={13} /></IconButton>
                  </div>

                  {tab && (
                    <FileBrowser
                      engine={engine}
                      panel={panel}
                      tab={tab}
                      onPreview={setPreview}
                      onTransferRequest={handleTransfer}
                    />
                  )}

                  {panels.length > 1 && (
                    <button
                      type="button"
                      onClick={() => closePanel(panel.id)}
                      className="focus-ring absolute -right-0 -top-0"
                      style={{ display: 'none' }}
                    >
                      kapat
                    </button>
                  )}
                </section>
              );
            })}
          </main>

          {activeTab && (
            <PreviewPanel
              engine={engine}
              root={activeTab.path}
              entry={preview}
              onClose={() => setPreview(null)}
            />
          )}
        </div>

        {/* Status bar */}
        <footer className="flex shrink-0 items-center justify-between border-t border-line px-3 py-1 text-[11px] text-inkDim">
          <span>
            {favorites.length} sık kullanılan · {panels.length} panel · Ctrl: T sekme, B kenar çubuğu, W sekmeyi kapat, F ara, Z geçmiş
          </span>
          <span>{engine.info.native ? 'Yerel motor' : 'Tarayıcı modu — yıkıcı işlemler devre dışı'}</span>
        </footer>

        {/* Dialogs */}
        {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(null)} />}
        {dialog === 'journal' && <JournalDialog onClose={() => setDialog(null)} />}
        {dialog === 'plugins' && <PluginManagerDialog onClose={() => setDialog(null)} />}
        {dialog === 'vault' && <VaultDialog nativeAvailable={engine.info.native} onClose={() => setDialog(null)} />}
        {dialog === 'log' && <LogDialog onClose={() => setDialog(null)} />}
        {dialog === 'galaxy' && <GalaxyView engine={engine} root={root} onClose={() => setDialog(null)} />}
        <TransferDialog state={transfer} engine={engine} onClose={() => setTransfer(null)} />
      </div>
    </ContextMenuProvider>
  );
}
