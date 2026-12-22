/**
 * Parakeet Ultra model files: manifest, download and storage.
 *
 * The model (~667 MB for CPU) is downloaded from Hugging Face only when the
 * user asks for it, and kept in the Origin Private File System (OPFS).
 *
 * Each file is split into 64 MiB parts fetched with HTTP Range requests.
 * A part is written with createWritable() and committed on close(), so a
 * part either exists complete or not at all. Closing the tab mid-download
 * loses at most the parts in flight; the next download skips finished parts.
 * When loading, the parts are joined with `new Blob([...])`, which stays
 * disk-backed (no 667 MB copy in memory).
 */

export type Device = 'cpu' | 'gpu';

export const MODEL_REPO = 'Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx';
/** Pinned commit: the sizes below are only valid for this revision. */
export const MODEL_REVISION = '1024c48eabd5238be40858ec784ddd2c67ab0a5a';
export const MODEL_NAME = 'Parakeet Ultra';
export const PART_SIZE = 64 * 2 ** 20;

const STORAGE_DIR = 'models';
const MODEL_DIR = `parakeet-ultra-${MODEL_REVISION.slice(0, 8)}`;
const CONCURRENCY = 3;
const RETRIES = 2;
/**
 * Headroom on top of the model size when checking the storage quota:
 * createWritable() keeps a swap copy of every part being written.
 */
const QUOTA_MARGIN = (CONCURRENCY + 1) * PART_SIZE;

export function quotaNeeded(bytes: number): number {
  return bytes + QUOTA_MARGIN;
}

/** fetch() itself failed (offline, connection dropped): worth resuming later. */
export class NetworkError extends Error {
  constructor(options?: ErrorOptions) {
    super('Falha de conexão ao baixar o modelo.', options);
    this.name = 'NetworkError';
  }
}

/** A user-facing (pt-BR) message for anything thrown by downloadModel(). */
export function describeDownloadError(error: unknown): string {
  if ((error as DOMException)?.name === 'QuotaExceededError') {
    return 'Sem espaço para o modelo no armazenamento do navegador. Libere espaço em disco e tente de novo.';
  }
  if (error instanceof NetworkError) {
    return 'Falha de conexão ao baixar o modelo. Tente de novo para continuar de onde parou.';
  }
  if (error instanceof Error && error.message && !(error instanceof TypeError)) {
    return error.message;
  }
  return 'Não foi possível baixar o modelo. Tente de novo para continuar de onde parou.';
}

export interface ModelFile {
  /** Stable storage name */
  id: string;
  /** Path inside the Hugging Face repo */
  path: string;
  size: number;
}

const ENCODER_INT8: ModelFile = {
  id: 'encoder-int8',
  path: 'int8/encoder-model.int8.onnx',
  size: 649431593,
};
const ENCODER_FP16: ModelFile = {
  id: 'encoder-fp16',
  path: 'fp16/encoder-model.fp16.onnx',
  size: 1218170745,
};
const DECODER_INT8: ModelFile = {
  id: 'decoder-int8',
  path: 'int8/decoder_joint-model.int8.onnx',
  size: 18203490,
};
const VOCAB: ModelFile = { id: 'vocab', path: 'vocab.txt', size: 93939 };

/** Files needed to run on a device, encoder first. */
export function modelFiles(device: Device): ModelFile[] {
  return [device === 'gpu' ? ENCODER_FP16 : ENCODER_INT8, DECODER_INT8, VOCAB];
}

export function totalBytes(device: Device): number {
  return modelFiles(device).reduce((sum, f) => sum + f.size, 0);
}

export interface Part {
  index: number;
  start: number;
  /** Inclusive, as in HTTP Range */
  end: number;
}

export function planParts(size: number, partSize = PART_SIZE): Part[] {
  const parts: Part[] = [];
  for (let index = 0, start = 0; start < size; index++, start += partSize) {
    parts.push({ index, start, end: Math.min(start + partSize, size) - 1 });
  }
  return parts;
}

/** Throws unless `res` is exactly the requested byte range. */
export function checkRangeResponse(res: Response, start: number, end: number): void {
  if (res.status !== 206) {
    throw new Error(
      res.ok
        ? 'O servidor do modelo não aceitou download em partes.'
        : `Falha ao baixar o modelo (HTTP ${res.status}).`,
    );
  }
  const match = /^bytes (\d+)-(\d+)\//.exec(res.headers.get('Content-Range') ?? '');
  if (!match || Number(match[1]) !== start || Number(match[2]) !== end) {
    throw new Error('O servidor do modelo respondeu com um trecho inesperado.');
  }
}

export function fileUrl(file: ModelFile): string {
  return `https://huggingface.co/${MODEL_REPO}/resolve/${MODEL_REVISION}/${file.path}`;
}

const partName = (file: ModelFile, part: Part) =>
  `${file.id}.${String(part.index).padStart(3, '0')}`;

const partLength = (part: Part) => part.end - part.start + 1;

/** OPFS with writable streams (Chrome/Edge 86+, Firefox 111+, Safari 26+). */
export function isStorageSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.storage?.getDirectory &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createWritable' in FileSystemFileHandle.prototype
  );
}

async function modelDir(create: boolean): Promise<FileSystemDirectoryHandle | null> {
  try {
    const root = await navigator.storage.getDirectory();
    const models = await root.getDirectoryHandle(STORAGE_DIR, { create });
    return await models.getDirectoryHandle(MODEL_DIR, { create });
  } catch (error) {
    if (!create && (error as DOMException)?.name === 'NotFoundError') return null;
    throw error;
  }
}

/** The stored part, or null when missing or incomplete. */
async function storedPart(
  dir: FileSystemDirectoryHandle,
  file: ModelFile,
  part: Part,
): Promise<File | null> {
  try {
    const handle = await dir.getFileHandle(partName(file, part));
    const stored = await handle.getFile();
    return stored.size === partLength(part) ? stored : null;
  } catch {
    return null;
  }
}

export interface ModelStatus {
  downloaded: number;
  total: number;
  complete: boolean;
}

export async function getModelStatus(device: Device): Promise<ModelStatus> {
  const total = totalBytes(device);
  const dir = isStorageSupported() ? await modelDir(false) : null;
  if (!dir) return { downloaded: 0, total, complete: false };

  let downloaded = 0;
  for (const file of modelFiles(device)) {
    for (const part of planParts(file.size)) {
      if (await storedPart(dir, file, part)) downloaded += partLength(part);
    }
  }
  return { downloaded, total, complete: downloaded === total };
}

/** Fails early, with a readable message, when the model won't fit. */
export async function ensureQuota(bytesNeeded: number): Promise<void> {
  const { quota, usage } = (await navigator.storage.estimate?.()) ?? {};
  if (quota === undefined || usage === undefined) return;
  if (quota - usage < quotaNeeded(bytesNeeded)) {
    const free = Math.max(0, (quota - usage) / 1e6);
    throw new Error(
      `Sem espaço para o modelo: faltam ${Math.ceil(quotaNeeded(bytesNeeded) / 1e6 - free)} MB ` +
        'no armazenamento do navegador. Libere espaço em disco e tente de novo.',
    );
  }
}

export interface DownloadOptions {
  signal?: AbortSignal;
  /** Bytes already stored + bytes received in this session */
  onProgress?: (loaded: number, total: number) => void;
}

export async function downloadModel(device: Device, options: DownloadOptions = {}): Promise<void> {
  const { onProgress } = options;
  const dir = await modelDir(true);
  if (!dir) throw new Error('Armazenamento indisponível.');

  // Ask the browser not to evict the model under storage pressure. Not
  // awaited: Firefox shows a prompt that may never be answered.
  void navigator.storage.persist?.().catch(() => false);

  // Stopped by the caller, or by the first part that fails for good: the
  // other loops must not keep downloading in the background.
  const abort = new AbortController();
  const onCallerAbort = () => abort.abort(options.signal?.reason);
  if (options.signal?.aborted) onCallerAbort();
  options.signal?.addEventListener('abort', onCallerAbort, { once: true });
  const signal = abort.signal;

  const total = totalBytes(device);
  let loaded = 0;
  const pending: { file: ModelFile; part: Part }[] = [];
  for (const file of modelFiles(device)) {
    for (const part of planParts(file.size)) {
      if (await storedPart(dir, file, part)) loaded += partLength(part);
      else pending.push({ file, part });
    }
  }
  onProgress?.(loaded, total);
  if (pending.length === 0) return;

  await ensureQuota(pending.reduce((sum, p) => sum + partLength(p.part), 0));

  const report = (bytes: number) => {
    loaded += bytes;
    onProgress?.(loaded, total);
  };

  let next = 0;
  const worker = async () => {
    while (next < pending.length) {
      signal?.throwIfAborted();
      const { file, part } = pending[next++];
      await withRetries(() => downloadPart(dir, file, part, report, signal), signal);
    }
  };
  // Wait for every loop (even after a failure) so no part file is still open
  // when this returns: callers may delete the directory right away.
  let failure: unknown = null;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, pending.length) }, () =>
      worker().catch((error) => {
        failure ??= error;
        abort.abort(error);
      }),
    ),
  );
  options.signal?.removeEventListener('abort', onCallerAbort);
  if (failure) throw failure;
}

async function withRetries(run: () => Promise<void>, signal?: AbortSignal): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (signal?.aborted || attempt >= RETRIES) throw error;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}

async function downloadPart(
  dir: FileSystemDirectoryHandle,
  file: ModelFile,
  part: Part,
  report: (bytes: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  let received = 0;
  try {
    const res = await fetch(fileUrl(file), {
      headers: { Range: `bytes=${part.start}-${part.end}` },
      signal,
    }).catch((error: unknown) => {
      throw signal?.aborted ? error : new NetworkError({ cause: error });
    });
    checkRangeResponse(res, part.start, part.end);
    if (!res.body) throw new Error('Resposta vazia ao baixar o modelo.');

    const handle = await dir.getFileHandle(partName(file, part), { create: true });
    const writable = await handle.createWritable();
    const counter = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        received += chunk.byteLength;
        report(chunk.byteLength);
        controller.enqueue(chunk);
      },
    });
    // pipeTo closes (commits) the file on success and aborts it on failure
    await res.body.pipeThrough(counter).pipeTo(writable, { signal });

    if ((await handle.getFile()).size !== partLength(part)) {
      throw new Error('Download do modelo incompleto.');
    }
  } catch (error) {
    // Undo this part's progress; a retry or resume starts it over
    if (received) report(-received);
    await dir.removeEntry(partName(file, part)).catch(() => {});
    throw error;
  }
}

/** One model file as a disk-backed Blob (joined parts). */
export async function readModelBlob(file: ModelFile): Promise<Blob> {
  const dir = await modelDir(false);
  if (!dir) throw new Error('Modelo não encontrado. Baixe-o novamente.');
  const parts: File[] = [];
  for (const part of planParts(file.size)) {
    const stored = await storedPart(dir, file, part);
    if (!stored) throw new Error('Modelo incompleto. Baixe-o novamente.');
    parts.push(stored);
  }
  return new Blob(parts);
}

/** Removes every stored model (all devices, all revisions). */
export async function deleteModel(): Promise<void> {
  if (!isStorageSupported()) return;
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(STORAGE_DIR, { recursive: true }).catch((error: DOMException) => {
    if (error?.name !== 'NotFoundError') throw error;
  });
}
