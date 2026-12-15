import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_VERSION, compareVersions, RELEASES_REPO } from '@slovo/core';

export interface LatestRelease {
  version: string;
  notes: string;
  apkUrl: string;
  pageUrl: string;
  date: string;
}

const SKIP_KEY = 'slovo:update-skip';

/** Consulta o último release publicado. Sem internet ou com erro, devolve null e o app segue normal. */
export async function fetchLatest(timeoutMs = 8000): Promise<LatestRelease | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const r = (await res.json()) as {
      tag_name?: string; body?: string | null; html_url: string; published_at?: string;
      assets?: { name: string; browser_download_url: string }[];
    };
    const version = (r.tag_name ?? '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(version)) return null;
    const apk = r.assets?.find((a) => a.name.endsWith('.apk'));
    return { version, notes: (r.body ?? '').trim(), apkUrl: apk?.browser_download_url ?? r.html_url, pageUrl: r.html_url, date: r.published_at ?? '' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const isNewer = (r: LatestRelease | null): r is LatestRelease => !!r && compareVersions(r.version, APP_VERSION) > 0;

export const skippedVersion = () => AsyncStorage.getItem(SKIP_KEY);
export const skipVersion = (v: string) => AsyncStorage.setItem(SKIP_KEY, v);

const NOTIFIED_KEY = 'slovo:update-notified';
/** Versão que já recebeu aviso (notificação ou aviso dentro do app): não avisa de novo. */
export const notifiedVersion = () => AsyncStorage.getItem(NOTIFIED_KEY);
export const markNotified = (v: string) => AsyncStorage.setItem(NOTIFIED_KEY, v);
