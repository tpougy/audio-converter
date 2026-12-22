/**
 * Main-thread side of the transcription worker.
 *
 * This module (and the worker, ONNX Runtime and parakeet.js behind it) is
 * only imported dynamically, when a transcription is requested, so the
 * initial page load stays small.
 */

import { decodeAudio, mixChannels } from '$lib/audio/converter';
import type { Device } from './model';
import {
  SAMPLE_RATE,
  WORKER_NAME,
  type TranscriberRequest,
  type TranscriberResponse,
} from './protocol';

let worker: Worker | null = null;
let nextId = 1;
/** Rejecters of in-flight requests: terminate() fires no event, so dispose settles them. */
const pending = new Set<(error: Error) => void>();

/** The request was dropped because the worker was disposed (cancel, file switch, ...). */
export class TranscriberDisposedError extends Error {
  constructor() {
    super('Transcrição cancelada');
    this.name = 'TranscriberDisposedError';
  }
}

function getWorker(): Worker {
  worker ??= new Worker(new URL('./transcriber.worker.ts', import.meta.url), {
    type: 'module',
    name: WORKER_NAME,
  });
  return worker;
}

function request<T>(
  msg: TranscriberRequest,
  match: (res: TranscriberResponse) => T | undefined,
  transfer: Transferable[] = [],
): Promise<T> {
  const w = getWorker();
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      pending.delete(fail);
    };
    const fail = (error: Error) => {
      cleanup();
      reject(error);
    };
    const onMessage = (event: MessageEvent<TranscriberResponse>) => {
      const res = event.data;
      const id = msg.type === 'transcribe' ? msg.id : undefined;
      if (res.type === 'error' && res.id === id) {
        fail(new Error(res.message));
        return;
      }
      const value = match(res);
      if (value !== undefined) {
        cleanup();
        resolve(value);
      }
    };
    const onError = (event: ErrorEvent) => {
      fail(new Error(`Erro ao iniciar a transcrição: ${event.message || 'worker falhou'}`));
      disposeTranscriber();
    };
    pending.add(fail);
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage(msg, transfer);
  });
}

/** Loads the model into memory ahead of time (no-op if already loaded). */
export function loadTranscriber(device: Device): Promise<number> {
  return request({ type: 'load', device }, (res) =>
    res.type === 'loaded' && res.device === device ? res.ms : undefined,
  );
}

/** Mono, 16 kHz: what the model expects. */
export async function prepareAudio(file: Blob): Promise<Float32Array> {
  const audio = await decodeAudio(file, SAMPLE_RATE);
  return mixChannels(audio, 1)[0];
}

export function transcribePcm(
  pcm: Float32Array,
  device: Device,
): Promise<{ text: string; ms: number }> {
  const id = nextId++;
  return request(
    { type: 'transcribe', id, device, pcm },
    (res) => (res.type === 'result' && res.id === id ? { text: res.text, ms: res.ms } : undefined),
    [pcm.buffer],
  );
}

/** Frees the model's memory; the next request starts a fresh worker. */
export function disposeTranscriber(): void {
  worker?.terminate();
  worker = null;
  for (const fail of [...pending]) fail(new TranscriberDisposedError());
}
