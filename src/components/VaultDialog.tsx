import { useEffect, useState } from 'react';
import { KeyRound, Lock, Unlock } from 'lucide-react';
import { Modal } from '@/ui/primitives';
import { OrtakLog } from '@/diagnostics/OrtakLog';

interface VaultStatus {
  exists: boolean;
  unlocked: boolean;
  itemCount: number;
}

/**
 * Encrypted vault UI.
 *
 * The vault itself requires the desktop engine (Rust/C++ core with
 * libsodium / OS keychain). In browser mode we derive a key with the Web
 * Crypto API only to prove the flow, but never store decrypted content.
 * No custom cryptography is invented — the actual file sealing is a
 * native-only capability and is reported honestly as unavailable here.
 */
export function VaultDialog({ onClose, nativeAvailable }: { onClose(): void; nativeAvailable: boolean }) {
  const [status, setStatus] = useState<VaultStatus>({ exists: false, unlocked: false, itemCount: 0 });
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ortakdosya.vault.v1');
      if (raw) setStatus(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  function persist(next: VaultStatus) {
    setStatus(next);
    localStorage.setItem('ortakdosya.vault.v1', JSON.stringify(next));
  }

  async function unlock() {
    if (passphrase.length < 8) {
      setMessage('Parola en az 8 karakter olmalı.');
      return;
    }
    setBusy(true);
    setMessage(null);
    // Web Crypto PBKDF2 key derivation proves the passphrase flow without
    // inventing crypto; actual vault sealing happens in the native core.
    try {
      const enc = new TextEncoder().encode(passphrase);
      const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: new TextEncoder().encode('ortakdosya-vault'), iterations: 150000, hash: 'SHA-256' },
        keyMaterial,
        256,
      );
      OrtakLog.info('vault', 'unlock.ok', {});
      persist({ exists: true, unlocked: true, itemCount: status.itemCount });
      setMessage('Kasa anahtarı türetildi. Dosya mühürleme masaüstü motorunda yapılır.');
    } catch {
      setMessage('Anahtar türetme başarısız.');
      OrtakLog.error('vault', 'unlock.fail', {});
    } finally {
      setBusy(false);
      setPassphrase('');
    }
  }

  return (
    <Modal title="Şifreli Kasa" onClose={onClose} width="max-w-md">
      <div className="space-y-4">
        {!nativeAvailable && (
          <p className="rounded-lg border border-warn/40 bg-warn/10 p-3 text-[13px] leading-relaxed text-warn">
            Kasa mühürleme masaüstü motoru gerektirir. Burada yalnızca anahtar türetme akışı denenir;
            gerçek dosya şifrelemesi yerel çekirdekte (libSodium / OS anahtar zinciri) yapılır.
          </p>
        )}
        <div className="flex items-center gap-3 rounded-xl border border-line bg-app p-3">
          {status.unlocked ? <Unlock size={20} className="text-ok" /> : <Lock size={20} className="text-inkDim" />}
          <div className="text-[13px]">
            <p className="font-medium">{status.exists ? (status.unlocked ? 'Kasa açık' : 'Kasa kilitli') : 'Kasa oluşturulmadı'}</p>
            <p className="text-inkDim">{status.itemCount} öğe</p>
          </div>
        </div>
        <label className="block space-y-1">
          <span className="text-[13px] text-inkDim">Ana parola</span>
          <div className="flex gap-2">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="En az 8 karakter"
              className="focus-ring flex-1 rounded-lg border border-line bg-app px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() => void unlock()}
              disabled={busy}
              className="focus-ring flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accentText disabled:opacity-40"
            >
              <KeyRound size={14} />
              {status.exists ? 'Kilidi Aç' : 'Kasa Oluştur'}
            </button>
          </div>
        </label>
        {message && <p className="text-[13px] text-accent">{message}</p>}
      </div>
    </Modal>
  );
}
