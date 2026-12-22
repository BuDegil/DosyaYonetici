import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

export interface ContextMenuItem {
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

interface CtxState {
  x: number;
  y: number;
  items: ContextMenuItem[];
}

const Ctx = createContext<{
  open(x: number, y: number, items: ContextMenuItem[]): void;
  close(): void;
}>({ open: () => {}, close: () => {} });

export function useContextMenu() {
  return useContext(Ctx);
}

export function ContextMenuProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CtxState | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const open = useCallback((x: number, y: number, items: ContextMenuItem[]) => {
    setState({ x, y, items });
  }, []);
  const close = useCallback(() => setState(null), []);

  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[60]" onClick={close} onContextMenu={(e) => { e.preventDefault(); close(); }}>
          <div
            ref={ref}
            role="menu"
            className="animate-fade-in fixed min-w-48 rounded-xl border border-line bg-elevated p-1 shadow-[var(--shadow)]"
            style={{ left: Math.min(state.x, window.innerWidth - 220), top: Math.min(state.y, window.innerHeight - state.items.length * 34 - 16) }}
          >
            {state.items.map((item, i) => (
              <button
                key={i}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => { close(); item.onSelect(); }}
                className={`focus-ring flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm transition-colors disabled:opacity-40 ${
                  item.danger ? 'text-bad hover:bg-bad/10' : 'text-ink hover:bg-surface2'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
