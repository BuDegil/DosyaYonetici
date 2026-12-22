import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function IconButton({ title, onClick, active, children, disabled }: {
  title: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`focus-ring grid h-8 w-8 place-items-center rounded-lg border text-sm transition-colors ${
        active
          ? 'border-accent bg-accentSoft text-accent'
          : 'border-transparent text-inkDim hover:border-line hover:bg-surface2 hover:text-ink'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, width = 'max-w-lg' }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className={`animate-fade-in w-full ${width} rounded-2xl border border-line bg-elevated shadow-[var(--shadow)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <IconButton title="Kapat" onClick={onClose}><X size={15} /></IconButton>
        </header>
        <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function Select({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="text-inkDim">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring rounded-lg border border-line bg-surface px-2 py-1.5 text-ink"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      <span className="text-inkDim">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`focus-ring relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-surface2 border border-line'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

export function useNow(active: boolean, intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  const ref = useRef(active);
  ref.current = active;
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return now;
}
