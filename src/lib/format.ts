export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const v = bytes / Math.pow(1024, i);
  const text = v >= 100 || i === 0 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, '');
  return `${text} ${units[i]}`;
}

export function formatDate(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

export function joinPath(root: string, relative: string, name: string): string {
  const sep = root.includes('\\') || /^[A-Za-z]:$/.test(root) ? '\\' : '/';
  const prefix = root.endsWith(sep) ? root : root + sep;
  const base = relative === '' || relative === '.' ? '' : relative.replace(/^[\\/]+/, '');
  if (base === '') return prefix + name;
  const mid = base.endsWith(sep) ? base : base + sep;
  return prefix + mid + name;
}

export function fileKind(entryKind: 'file' | 'directory', ext?: string): string {
  if (entryKind === 'directory') return 'Klasör';
  const e = (ext ?? '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(e)) return 'Resim';
  if (['mp3', 'wav', 'ogg', 'flac', 'm4a'].includes(e)) return 'Ses';
  if (['mp4', 'mkv', 'webm', 'avi', 'mov'].includes(e)) return 'Video';
  if (e === 'pdf') return 'PDF';
  if (['txt', 'md', 'log', 'json', 'csv'].includes(e)) return 'Metin';
  if (['doc', 'docx', 'odt'].includes(e)) return 'Belge';
  if (['xls', 'xlsx', 'ods'].includes(e)) return 'Tablo';
  if (['zip', '7z', 'rar', 'tar', 'gz'].includes(e)) return 'Arşiv';
  if (['exe', 'dll', 'msi'].includes(e)) return 'Uygulama';
  return 'Dosya';
}

export function kindIconName(kind: string): string {
  switch (kind) {
    case 'Klasör': return 'folder';
    case 'Resim': return 'image';
    case 'Ses': return 'audio';
    case 'Video': return 'video';
    case 'PDF':
    case 'Belge': return 'document';
    case 'Tablo': return 'table';
    case 'Arşiv': return 'archive';
    case 'Uygulama': return 'app';
    default: return 'file';
  }
}

export function parentPath(path: string): string {
  const sep = path.includes('\\') ? '\\' : '/';
  const idx = path.lastIndexOf(sep);
  if (idx > 0 && path[1] === ':' && idx <= 2) return path.slice(0, 3).replace(sep, '');
  return idx > 0 ? path.slice(0, idx) : path;
}
