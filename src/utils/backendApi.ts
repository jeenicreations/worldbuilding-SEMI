import { AppDataStore } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface BackendHealth {
  ok: boolean;
  mongoConfigured: boolean;
  mongoConnected: boolean;
  dbName: string | null;
  error: string | null;
}

export async function fetchBackendHealth(): Promise<BackendHealth | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as BackendHealth;
  } catch {
    return null;
  }
}

export async function fetchStoreFromBackend(): Promise<{
  ok: boolean;
  store?: AppDataStore;
  code?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/api/store`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return { ok: false, code: data.code, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, store: data.store as AppDataStore };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function pushStoreToBackend(store: AppDataStore): Promise<{
  ok: boolean;
  syncedAt?: string;
  code?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/api/store`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(store),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return { ok: false, code: data.code, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, syncedAt: data.syncedAt };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}
