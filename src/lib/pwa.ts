/**
 * PWA integration: service worker, Web Share Target (incoming) and
 * Web Share API (outgoing).
 */

const SHARED_FILES_CACHE = 'shared-files';
const SHARED_FILE_KEY = 'shared-audio-file';
const SHARE_PARAMS = ['share-target', 'receiving-file-share'];

export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    });
  } catch (error) {
    console.error('Service Worker registration failed:', error);
  }
}

/** File shared into the app via the Android share sheet, if any. */
export async function takeSharedFile(): Promise<File | null> {
  const url = new URL(window.location.href);
  if (!SHARE_PARAMS.some((p) => url.searchParams.has(p))) return null;

  SHARE_PARAMS.forEach((p) => url.searchParams.delete(p));
  window.history.replaceState({}, '', url);

  try {
    const cache = await caches.open(SHARED_FILES_CACHE);
    const response = await cache.match(SHARED_FILE_KEY);
    if (!response) return null;

    const blob = await response.blob();
    const name = response.headers.get('X-File-Name') || 'audio.opus';
    await cache.delete(SHARED_FILE_KEY);
    return new File([blob], name, { type: blob.type });
  } catch (error) {
    console.error('Error retrieving shared file:', error);
    return null;
  }
}

export function canShareFiles(): boolean {
  if (typeof navigator.canShare !== 'function') return false;
  const probe = new File([new Uint8Array(1)], 'probe.mp3', { type: 'audio/mpeg' });
  return navigator.canShare({ files: [probe] });
}

/** Returns false when sharing isn't possible (caller may fall back to download). */
export async function shareFile(blob: Blob, fileName: string): Promise<boolean> {
  const file = new File([blob], fileName, { type: 'audio/mpeg' });
  const data: ShareData = { files: [file], title: fileName };
  if (!navigator.canShare?.(data)) return false;
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    // AbortError = user closed the share sheet; that still counts as handled
    return error instanceof Error && error.name === 'AbortError';
  }
}
