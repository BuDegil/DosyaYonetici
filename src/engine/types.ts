export type EntryKind = 'file' | 'directory';

export interface Entry {
  name: string;
  kind: EntryKind;
  bytes: number;
  hidden: boolean;
  modified?: number;
  ext?: string;
  tags?: string[];
  favorite?: boolean;
}

export interface ListResult {
  schema: 1;
  status: 'ok' | 'error' | 'unavailable';
  total: number;
  skipped: number;
  offset: number;
  returned: number;
  entries: Entry[];
  message?: string;
}

export interface ListParams {
  root: string;
  relative: string;
  offset: number;
  limit: number;
  query?: string;
  showHidden?: boolean;
}

export interface FileContent {
  kind: 'text' | 'image' | 'audio' | 'video' | 'pdf' | 'binary';
  mime: string;
  /** For text: decoded string. For media/pdf: object/data URL. */
  data: string;
  truncated?: boolean;
}

export interface TransferPlanItem {
  name: string;
  sourceRelative: string;
  targetRelative: string;
  conflict: boolean;
  bytes: number;
}

export interface TransferPlan {
  operation: 'copy' | 'move' | 'rename' | 'recycle';
  items: TransferPlanItem[];
}

export interface TransferItemResult {
  name: string;
  ok: boolean;
  skipped?: boolean;
  message?: string;
}

export interface TransferResult {
  status: 'ok' | 'partial' | 'error' | 'unavailable';
  results: TransferItemResult[];
  journalId?: string;
}

export interface JournalEntry {
  id: string;
  at: number;
  operation: TransferPlan['operation'];
  engine: string;
  root: string;
  items: TransferPlanItem[];
  results: TransferItemResult[];
  undone?: boolean;
}

export interface EngineInfo {
  id: string;
  label: string;
  native: boolean;
  /** True when destructive ops genuinely execute. Demo data engine reports false. */
  destructiveCapable: boolean;
  capabilities: string[];
}

export interface FileEngine {
  readonly info: EngineInfo;
  list(params: ListParams): Promise<ListResult>;
  read(relativePath: string, mimeHint?: string): Promise<FileContent | null>;
  planTransfer(plan: TransferPlan): Promise<TransferPlan>;
  executeTransfer(plan: TransferPlan, onProgress?: (done: number, total: number, name: string) => void): Promise<TransferResult>;
  /** Returns names of entries at directory, used by demo tree. */
  stat?(relativePath: string): Promise<Entry | null>;
}

export const LIST_SCHEMA = 1;
