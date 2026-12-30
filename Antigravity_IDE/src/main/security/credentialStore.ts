import { safeStorage } from 'electron';
import { ProviderCredentialStatus, ProviderId } from '../../shared/types';
import { PROVIDER_META } from '../../shared/constants';
import { SqliteService } from '../services/db/sqliteService';

function maskKey(raw: string): string {
  if (!raw) return '';
  if (raw.length <= 8) return '••••••••';
  return `${raw.slice(0, 4)}••••${raw.slice(-4)}`;
}

export class CredentialStore {
  private sqlite: SqliteService;

  constructor(sqlite: SqliteService) {
    this.sqlite = sqlite;
  }

  public saveCredential(provider: ProviderId, apiKey: string, baseUrl?: string): ProviderCredentialStatus {
    const cleanKey = apiKey.trim();
    const cleanUrl = (baseUrl ?? PROVIDER_META[provider]?.defaultBaseUrl ?? '').trim();
    if (!cleanKey) {
      this.sqlite.deleteCredential(provider);
      return { provider, hasKey: false, masked: '', baseUrl: cleanUrl };
    }

    const canEncrypt = safeStorage && safeStorage.isEncryptionAvailable();
    const stored = canEncrypt
      ? safeStorage.encryptString(cleanKey).toString('base64')
      : Buffer.from(cleanKey, 'utf8').toString('base64');

    this.sqlite.saveCredential(provider, stored, cleanUrl, !canEncrypt);
    return {
      provider,
      hasKey: true,
      masked: maskKey(cleanKey),
      baseUrl: cleanUrl,
    };
  }

  public getRawKey(provider: ProviderId): string {
    const row = this.sqlite.getCredential(provider);
    if (!row || !row.encrypted_key) return '';
    try {
      const buf = Buffer.from(row.encrypted_key, 'base64');
      if (row.is_plain === 1) {
        return buf.toString('utf8');
      }
      if (safeStorage && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(buf);
      }
      return '';
    } catch {
      return '';
    }
  }

  public getBaseUrl(provider: ProviderId): string {
    const row = this.sqlite.getCredential(provider);
    return row?.base_url || PROVIDER_META[provider]?.defaultBaseUrl || '';
  }

  public listStatuses(): ProviderCredentialStatus[] {
    const providers: ProviderId[] = ['ollama', 'gemini', 'anthropic', 'openai', 'openai-compatible'];
    return providers.map((provider) => {
      const row = this.sqlite.getCredential(provider);
      const raw = row ? this.getRawKey(provider) : '';
      return {
        provider,
        hasKey: Boolean(raw),
        masked: maskKey(raw),
        baseUrl: row?.base_url || PROVIDER_META[provider]?.defaultBaseUrl || '',
      };
    });
  }

  public deleteCredential(provider: ProviderId): void {
    this.sqlite.deleteCredential(provider);
  }
}
