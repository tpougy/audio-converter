/**
 * Readable messages for transcription failures.
 *
 * The model needs ~1.3 GB of RAM. When that is not available the worker
 * either throws an allocation error, dies, or just stops answering: all
 * three must end in a message the person can act on.
 */

import type { Device } from './model';

/**
 * How long loading the model may take before we give up on the worker.
 * A normal load takes a few seconds; this only catches a stuck worker.
 */
export const LOAD_TIMEOUT_MS = 90_000;

/** After this long, the panel warns that the load is unusually slow. */
export const SLOW_LOAD_MS = 20_000;

const OOM_PATTERN =
  /out of memory|\boom\b|bad_alloc|could not allocate|allocation failed|failed to allocate|cannot allocate/i;

export function isOutOfMemory(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return OOM_PATTERN.test(text);
}

const MEMORY_HINT = 'Feche outras abas ou programas e tente de novo.';
const gpuHint = (device: Device) =>
  device === 'gpu' ? ' Se continuar, use a CPU nas configurações.' : '';

const memoryMessage = (what: string, device: Device) =>
  `${what} Provavelmente faltou memória (o modelo precisa de cerca de 1,3 GB livres). ${MEMORY_HINT}${gpuHint(device)}`;

export function describeTranscriberError(error: unknown, device: Device): string {
  if (isOutOfMemory(error)) return memoryMessage('A transcrição falhou.', device);
  const detail = error instanceof Error ? error.message : String(error);
  if (device === 'gpu') {
    return `A transcrição pela GPU falhou (${detail}). Tente usar a CPU nas configurações.`;
  }
  return `A transcrição falhou: ${detail}`;
}

export function loadTimeoutMessage(device: Device): string {
  return memoryMessage('O modelo demorou demais para carregar e foi interrompido.', device);
}

export function workerCrashMessage(device: Device): string {
  return memoryMessage('A transcrição parou inesperadamente.', device);
}
