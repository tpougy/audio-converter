/**
 * Pasted audio (Ctrl+V)
 *
 * When a file is on the OS clipboard (e.g. WhatsApp Desktop → right click →
 * Compartilhar → Copiar, or Ctrl+C in Explorer), Chromium/Firefox expose it
 * to the page's `paste` event as a File. The async Clipboard API can't read
 * files, so the paste event is the only way in.
 */

import { getFileExtension, SUPPORTED_EXTENSIONS } from '$lib/files';

export type PasteResult =
  | { kind: 'file'; file: File }
  /** Nothing usable; `types` lists what the clipboard had, for diagnostics. */
  | { kind: 'empty'; types: string[] };

function isAudio(file: File): boolean {
  return (
    file.type.toLowerCase().startsWith('audio/') ||
    SUPPORTED_EXTENSIONS.includes(getFileExtension(file.name))
  );
}

/** Some sources hand over files without a usable name. */
function withName(file: File): File {
  if (file.name && getFileExtension(file.name)) return file;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const ext = file.type.includes('webm') ? '.webm' : '.ogg';
  return new File([file], `audio-whatsapp-${stamp}${ext}`, { type: file.type });
}

export function readPastedAudio(data: DataTransfer | null): PasteResult {
  if (!data) return { kind: 'empty', types: [] };

  const files: File[] = [...data.files];
  if (files.length === 0) {
    for (const item of data.items) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }

  // Prefer something that looks like audio; otherwise let validation explain
  const file = files.find(isAudio) ?? files[0];
  if (file) return { kind: 'file', file: withName(file) };

  const types = [...new Set([...data.types, ...[...data.items].map((i) => `${i.kind}:${i.type}`)])];
  return { kind: 'empty', types };
}
