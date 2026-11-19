/**
 * MP3 encoder worker - LAME compiled to WebAssembly (wasm-media-encoders)
 *
 * Runs off the main thread so the UI stays responsive; cancelling a
 * conversion is just terminating this worker.
 */

import { createEncoder } from 'wasm-media-encoders';
import mp3WasmUrl from 'wasm-media-encoders/wasm/mp3?url';
import type { Bitrate } from '../settings.svelte';

export interface EncodeRequest {
  channelData: Float32Array[];
  sampleRate: number;
  bitrate: Bitrate;
}

export type EncodeResponse =
  | { type: 'progress'; percentage: number }
  | { type: 'done'; mp3: ArrayBuffer }
  | { type: 'error'; message: string };

// ~1s of audio per chunk at 48 kHz: frequent progress updates, low overhead
const CHUNK_SIZE = 48000;

const post = (msg: EncodeResponse, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(msg, transfer);

self.onmessage = async (event: MessageEvent<EncodeRequest>) => {
  try {
    const { channelData, sampleRate, bitrate } = event.data;
    const encoder = await createEncoder('audio/mpeg', mp3WasmUrl);

    encoder.configure({
      channels: channelData.length as 1 | 2,
      sampleRate,
      bitrate,
    });

    const totalSamples = channelData[0].length;
    const parts: Uint8Array[] = [];
    let lastReported = -1;

    for (let offset = 0; offset < totalSamples; offset += CHUNK_SIZE) {
      const end = Math.min(offset + CHUNK_SIZE, totalSamples);
      const chunk = channelData.map((ch) => ch.subarray(offset, end));
      // encode() returns a view into wasm memory that is reused - copy it
      parts.push(encoder.encode(chunk).slice());

      const percentage = Math.round((end / totalSamples) * 100);
      if (percentage !== lastReported) {
        lastReported = percentage;
        post({ type: 'progress', percentage });
      }
    }
    parts.push(encoder.finalize().slice());

    const totalBytes = parts.reduce((sum, p) => sum + p.byteLength, 0);
    const mp3 = new Uint8Array(totalBytes);
    let pos = 0;
    for (const p of parts) {
      mp3.set(p, pos);
      pos += p.byteLength;
    }

    post({ type: 'done', mp3: mp3.buffer }, [mp3.buffer]);
  } catch (error) {
    post({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
