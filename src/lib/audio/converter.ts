/**
 * Audio converter
 *
 * 1. Decode: the browser's native decoder (Web Audio decodeAudioData), which
 *    also resamples to the requested rate. Zero download cost.
 * 2. Encode: LAME (wasm-media-encoders, ~130 KB wasm) inside a Web Worker.
 */

import type { Bitrate, ChannelMode, SampleRate } from '$lib/settings.svelte';
import type { EncodeRequest, EncodeResponse } from './encoder.worker';

export interface ConvertOptions {
  channels: ChannelMode;
  bitrate: Bitrate;
  sampleRate: SampleRate;
  /** 0–100 */
  onProgress?: (percentage: number, message: string) => void;
  signal?: AbortSignal;
}

export class ConversionAbortedError extends Error {
  constructor() {
    super('Conversão cancelada');
    this.name = 'ConversionAbortedError';
  }
}

export async function convertToMp3(file: Blob, options: ConvertOptions): Promise<Blob> {
  const { signal, onProgress } = options;
  const throwIfAborted = () => {
    if (signal?.aborted) throw new ConversionAbortedError();
  };

  onProgress?.(0, 'Lendo áudio...');
  const audio = await decodeAudio(file, options.sampleRate);
  throwIfAborted();

  const channelData = mixChannels(audio, options.channels === 'mono' ? 1 : 2);

  onProgress?.(10, 'Convertendo para MP3...');
  const mp3 = await encode(
    { channelData, sampleRate: audio.sampleRate, bitrate: options.bitrate },
    (pct) => onProgress?.(10 + Math.round(pct * 0.9), 'Convertendo para MP3...'),
    signal,
  );

  onProgress?.(100, 'Conversão concluída!');
  return new Blob([mp3], { type: 'audio/mpeg' });
}

/** Decodes with the browser's native decoder, resampled to `sampleRate`. */
export async function decodeAudio(file: Blob, sampleRate: number): Promise<AudioBuffer> {
  const data = await file.arrayBuffer();
  // decodeAudioData resamples to the context's sample rate
  const ctx = new OfflineAudioContext(1, 1, sampleRate);
  try {
    return await ctx.decodeAudioData(data);
  } catch {
    throw new Error(
      'Não foi possível ler este áudio. Seu navegador pode não suportar o formato — ' +
        'tente no Chrome, Edge ou Firefox.',
    );
  }
}

/**
 * Downmix to mono (average) or upmix mono to stereo (duplicate).
 * Always returns fresh arrays: AudioBuffer's own storage can't be transferred.
 */
export function mixChannels(audio: AudioBuffer, targetChannels: 1 | 2): Float32Array[] {
  const source = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));

  if (targetChannels === 1) {
    if (source.length === 1) return [source[0].slice()];
    const mono = new Float32Array(audio.length);
    for (const ch of source) {
      for (let i = 0; i < mono.length; i++) mono[i] += ch[i];
    }
    for (let i = 0; i < mono.length; i++) mono[i] /= source.length;
    return [mono];
  }

  if (source.length === 1) return [source[0].slice(), source[0].slice()];
  return [source[0].slice(), source[1].slice()];
}

function encode(
  request: EncodeRequest,
  onProgress: (pct: number) => void,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ConversionAbortedError());

    const worker = new Worker(new URL('./encoder.worker.ts', import.meta.url), {
      type: 'module',
    });

    const onAbort = () => {
      cleanup();
      reject(new ConversionAbortedError());
    };
    const cleanup = () => {
      worker.terminate();
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<EncodeResponse>) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        onProgress(msg.percentage);
      } else if (msg.type === 'done') {
        cleanup();
        resolve(msg.mp3);
      } else {
        cleanup();
        reject(new Error(`Erro ao gerar o MP3: ${msg.message}`));
      }
    };

    worker.onerror = () => {
      cleanup();
      reject(new Error('Erro ao iniciar o conversor. Recarregue a página e tente novamente.'));
    };

    // Transfer the sample buffers instead of copying them
    const transfer = [...new Set(request.channelData.map((ch) => ch.buffer as ArrayBuffer))];
    worker.postMessage(request, transfer);
  });
}
