/** Messages between the main thread and the transcription worker. */

import type { Device } from './model';

/** Parakeet expects mono 16 kHz audio. */
export const SAMPLE_RATE = 16000;

export type TranscriberRequest =
  | { type: 'load'; device: Device }
  | { type: 'transcribe'; id: number; device: Device; pcm: Float32Array };

export type TranscriberResponse =
  | { type: 'loaded'; device: Device; ms: number }
  | { type: 'result'; id: number; text: string; ms: number }
  | { type: 'error'; id?: number; message: string };
