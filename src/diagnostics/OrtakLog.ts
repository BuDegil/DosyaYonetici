/**
 * OrtakLog — local structured JSONL diagnostics.
 * Line-delimited JSON, appended in-memory and flushed to localStorage in
 * bounded chunks. Never logs file contents or credentials — paths, event
 * names, durations and status codes only.
 */
export type OrtakLogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface OrtakLogRecord {
  t: number;
  level: OrtakLogLevel;
  scope: string;
  event: string;
  detail?: Record<string, string | number | boolean | null>;
}

const MAX_RECORDS = 2000;
const STORAGE_KEY = 'ortakdosya.log.v1';

class OrtakLogImpl {
  private records: OrtakLogRecord[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.records = JSON.parse(raw).slice(-MAX_RECORDS);
    } catch {
      this.records = [];
    }
  }

  log(level: OrtakLogLevel, scope: string, event: string, detail?: OrtakLogRecord['detail']) {
    const rec: OrtakLogRecord = { t: Date.now(), level, scope, event, detail };
    this.records.push(rec);
    if (this.records.length > MAX_RECORDS) this.records.splice(0, this.records.length - MAX_RECORDS);
    this.persist();
    this.emit();
  }

  debug = (scope: string, event: string, detail?: OrtakLogRecord['detail']) => this.log('debug', scope, event, detail);
  info = (scope: string, event: string, detail?: OrtakLogRecord['detail']) => this.log('info', scope, event, detail);
  warn = (scope: string, event: string, detail?: OrtakLogRecord['detail']) => this.log('warn', scope, event, detail);
  error = (scope: string, event: string, detail?: OrtakLogRecord['detail']) => this.log('error', scope, event, detail);

  all(): OrtakLogRecord[] {
    return [...this.records];
  }

  /** Export as JSONL string for the diagnostics viewer. */
  jsonl(): string {
    return this.records.map((r) => JSON.stringify(r)).join('\n');
  }

  clear() {
    this.records = [];
    this.persist();
    this.emit();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records.slice(-500)));
    } catch {
      // storage full — drop silently, diagnostics must never break the app
    }
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }
}

export const OrtakLog = new OrtakLogImpl();
