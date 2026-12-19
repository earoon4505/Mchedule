import { AppDataPayload } from '../../types';
import { isWeb, LOCAL_STORAGE_DATA_KEY, LOCAL_STORAGE_WEB_KEYS_KEY } from '../../utils/platform';

export async function loadServerAppData(): Promise<AppDataPayload | null> {
  if (isWeb) {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('Web localStorage read error', e);
    }
    return null;
  }

  try {
    const res = await fetch('/api/db/load');
    if (!res.ok) return null;
    const json = await res.json();
    if (json.success && json.data) {
      return json.data;
    }
    return null;
  } catch (e) {
    console.warn('Could not load from server db, fallback to localStorage', e);
    return null;
  }
}

export async function saveServerAppData(data: AppDataPayload): Promise<boolean> {
  if (isWeb) {
    try {
      localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('Web localStorage save error', e);
      return false;
    }
  }

  try {
    const res = await fetch('/api/db/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch (e) {
    console.error('Failed to save to server db', e);
    return false;
  }
}

export async function resetServerAppData(): Promise<boolean> {
  if (isWeb) {
    try {
      localStorage.removeItem(LOCAL_STORAGE_DATA_KEY);
      localStorage.removeItem(LOCAL_STORAGE_WEB_KEYS_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  try {
    const res = await fetch('/api/db/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.ok;
  } catch (e) {
    console.error('Failed to reset server db', e);
    return false;
  }
}
