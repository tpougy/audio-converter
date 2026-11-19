/**
 * File validation, formatting and download helpers
 */

export const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
export const SUPPORTED_EXTENSIONS = ['.opus', '.ogg', '.oga', '.webm'];
export const ACCEPT_ATTRIBUTE = 'audio/opus,audio/ogg,audio/webm,audio/*,.opus,.ogg,.oga,.webm';

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${parseFloat((bytes / 1024 ** i).toFixed(1)).toLocaleString('pt-BR')} ${units[i]}`;
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot === -1 ? '' : filename.substring(lastDot).toLowerCase();
}

export function getOutputFileName(inputFileName: string): string {
  const lastDot = inputFileName.lastIndexOf('.');
  return (lastDot === -1 ? inputFileName : inputFileName.substring(0, lastDot)) + '.mp3';
}

/** Returns an error message, or null when the file is acceptable. */
export function validateFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE) {
    return `Arquivo muito grande. O tamanho máximo é ${formatFileSize(MAX_FILE_SIZE)}.`;
  }
  const validExtension = SUPPORTED_EXTENSIONS.includes(getFileExtension(file.name));
  const validMime = file.type.toLowerCase().startsWith('audio/');
  if (!validExtension && !validMime) {
    return 'Este formato não é suportado. Selecione um áudio .opus ou .ogg.';
  }
  return null;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before revoking
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
