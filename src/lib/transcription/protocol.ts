/** Messages between the main thread and the transcription worker. */

import type { Device } from './model';

/**
 * Name of our worker. ONNX Runtime starts its WASM threads from this same
 * script (import.meta.url of the bundled chunk), named "em-pthread"; only
 * the worker with this name may install the message handler.
 */
export const WORKER_NAME = 'opus2mp3-transcriber';

/** Parakeet expects mono 16 kHz audio. */
export const SAMPLE_RATE = 16000;

export type TranscriberRequest =
  | { type: 'load'; device: Device }
  | { type: 'transcribe'; id: number; device: Device; pcm: Float32Array };

export type TranscriberResponse =
  | { type: 'loaded'; device: Device; ms: number }
  | { type: 'result'; id: number; text: string; ms: number }
  | { type: 'error'; id?: number; message: string };
