import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, HardDrive, Star } from 'lucide-react';
import type { FileEngine } from '@/engine';
import { useContextMenu } from '@/ui/ContextMenu';
import { useWorkspace } from '@/state/workspaceStore';

interface TreeNode {
  name: string;
  path: string;
  loaded: boolean;
  expanded: boolean;
  children: TreeNode[];
}

function initialTree(root: string): TreeNode {
  return { name: root, path: root, loaded: false, expanded: true, children: [] };
}

export function FolderTree({ engine, root }: { engine: FileEngine; root: string }) {
  const [tree, setTree] = useState<TreeNode>(() => initialTree(root));
  const { panels, activePanelId, addTab, favorites, removeFavorite } = useWorkspace();
  const ctx = useContextMenu();
  const activePanel = panels.find((p) => p.id === activePanelId) ?? panels[0];
  const currentPath = activePanel?.tabs.find((t) => t.id === activePanel.activeTabId)?.path ?? '';

  useEffect(() => {
    setTree(initialTree(root));
  }, [root]);

  async function loadChildren(node: TreeNode) {
    const res = await engine.list({ root, relative: parentOf(node.path, root), offset: 0, limit: 500 });
    const children: TreeNode[] = res.entries
      .filter((e) => e.kind === 'directory')
      .map((e) => ({
        name: e.name,
        path: joinChild(node.path, e.name),
        loaded: false,
        expanded: false,
        children: [],
      }));
    setTree((prev) => updateNode(prev, node.path, (n) => ({ ...n, loaded: true, children })));
  }

  useEffect(() => {
    if (!tree.loaded) void loadChildren(tree);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tree.loaded]);

  function toggle(node: TreeNode) {
    if (!node.loaded) {
      void loadChildren(node);
    }
    setTree((prev) => updateNode(prev, node.path, (n) => ({ ...n, expanded: !n.expanded })));
  }

  function select(node: TreeNode) {
    if (!activePanel) return;
    addTab(activePanel.id, node.path);
  }

  function rowMenu(e: React.MouseEvent, node: TreeNode) {
    e.preventDefault();
    e.stopPropagation();
    ctx.open(e.clientX, e.clientY, [
      { label: 'Yeni sekmede aç', onSelect: () => select(node) },
      {
        label: 'Sık kullanılanlara ekle',
        onSelect: () => useWorkspace.getState().addFavorite(node.name, node.path),
      },
    ]);
  }

  return (
    <nav aria-label="Klasör ağacı" className="flex h-full flex-col gap-1 overflow-y-auto p-2 text-sm">
      <div className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-inkDim">Sürücüler</div>
      <button
        type="button"
        onClick={() => select({ name: root, path: root, loaded: true, expanded: true, children: [] })}
        className="focus-ring flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface2"
      >
        <HardDrive size={15} className="text-accent" />
        <span className="truncate">{root}</span>
      </button>

      <div className="mb-1 mt-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-inkDim">Sık Kullanılanlar</div>
      {favorites.map((f) => (
        <div key={f.id} className="group flex items-center">
          <button
            type="button"
            onClick={() => useWorkspace.getState().addTab((useWorkspace.getState().panels.find((p) => p.id === useWorkspace.getState().activePanelId) ?? useWorkspace.getState().panels[0]).id, f.path)}
            onContextMenu={(e) => {
              e.preventDefault();
              ctx.open(e.clientX, e.clientY, [
                { label: 'Kaldır', icon: <Star size={14} />, danger: true, onSelect: () => removeFavorite(f.id) },
              ]);
            }}
            className="focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface2"
          >
            <Star size={14} className="shrink-0 text-warn" />
            <span className="truncate">{f.name}</span>
            <span className="ml-auto text-[10px] text-inkDim opacity-0 group-hover:opacity-100">{f.group}</span>
          </button>
        </div>
      ))}

      <div className="mb-1 mt-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-inkDim">Ağaç</div>
      <TreeNodeRow node={tree} depth={0} currentPath={currentPath} onToggle={toggle} onSelect={select} onMenu={rowMenu} />
    </nav>
  );
}

function TreeNodeRow({ node, depth, currentPath, onToggle, onSelect, onMenu }: {
  node: TreeNode;
  depth: number;
  currentPath: string;
  onToggle(n: TreeNode): void;
  onSelect(n: TreeNode): void;
  onMenu(e: React.MouseEvent, n: TreeNode): void;
}) {
  const isActive = currentPath === node.path;
  return (
    <div>
      <div
        className={`group flex cursor-pointer items-center gap-1 rounded-lg py-1 pr-2 text-left transition-colors hover:bg-surface2 ${
          isActive ? 'bg-accentSoft text-accent' : 'text-ink'
        }`}
        style={{ paddingLeft: depth * 14 + 4 }}
        onClick={() => onSelect(node)}
        onDoubleClick={() => onToggle(node)}
        onContextMenu={(e) => onMenu(e, node)}
        role="treeitem"
        aria-expanded={node.expanded}
        aria-selected={isActive}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSelect(node);
          if (e.key === 'ArrowRight' && !node.expanded) onToggle(node);
          if (e.key === 'ArrowLeft' && node.expanded) onToggle(node);
        }}
      >
        <button
          type="button"
          tabIndex={-1}
          className="grid h-4 w-4 shrink-0 place-items-center rounded text-inkDim hover:text-ink"
          onClick={(e) => { e.stopPropagation(); onToggle(node); }}
          aria-label={node.expanded ? 'Daralt' : 'Genişlet'}
        >
          {node.expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        {node.expanded ? <FolderOpen size={14} className="shrink-0 text-accent" /> : <Folder size={14} className="shrink-0 text-inkDim" />}
        <span className="truncate text-[13px]">{node.name}</span>
      </div>
      {node.expanded && node.children.map((c) => (
        <TreeNodeRow key={c.path} node={c} depth={depth + 1} currentPath={currentPath} onToggle={onToggle} onSelect={onSelect} onMenu={onMenu} />
      ))}
      {node.expanded && node.loaded && node.children.length === 0 && (
        <div className="py-0.5 text-[12px] text-inkDim" style={{ paddingLeft: depth * 14 + 24 }}>boş</div>
      )}
    </div>
  );
}

function updateNode(node: TreeNode, path: string, fn: (n: TreeNode) => TreeNode): TreeNode {
  if (node.path === path) return fn(node);
  return { ...node, children: node.children.map((c) => updateNode(c, path, fn)) };
}

function parentOf(path: string, root: string): string {
  if (path === root) return '';
  const sep = path.includes('\\') ? '\\' : '/';
  const rel = path.startsWith(root) ? path.slice(root.length) : path;
  return rel.replace(/^\\+|^\/+/, '').split(sep).slice(0, -1).join(sep);
}

function joinChild(parent: string, name: string): string {
  const sep = parent.includes('\\') ? '\\' : '/';
  return parent.endsWith(sep) ? parent + name : parent + sep + name;
}
