/**
 * Transcription worker: Parakeet Ultra on ONNX Runtime Web.
 *
 * Keeps the model in memory between transcriptions (loading takes a few
 * seconds). Reads the model straight from OPFS; nothing is downloaded here.
 */

import * as ort from 'onnxruntime-web';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url';
import { fromUrls, type ParakeetModel } from 'parakeet.js';
import { modelFiles, readModelBlob, type Device } from './model';
import {
  SAMPLE_RATE,
  WORKER_NAME,
  type TranscriberRequest,
  type TranscriberResponse,
} from './protocol';

// Self-hosted runtime (parakeet.js would otherwise fetch it from a CDN)
ort.env.wasm.wasmPaths = { wasm: ortWasmUrl };

let loaded: { device: Device; model: ParakeetModel } | null = null;

const post = (msg: TranscriberResponse) => (self as unknown as Worker).postMessage(msg);

async function load(device: Device): Promise<ParakeetModel> {
  if (loaded?.device === device) return loaded.model;
  loaded = null;

  const [encoder, decoder, vocab] = modelFiles(device);
  const urls = await Promise.all(
    [encoder, decoder, vocab].map(async (f) => URL.createObjectURL(await readModelBlob(f))),
  );
  try {
    const model = await fromUrls({
      encoderUrl: urls[0],
      decoderUrl: urls[1],
      tokenizerUrl: urls[2],
      // GPU: encoder on WebGPU, decoder on WASM (parakeet.js "hybrid" mode)
      backend: device === 'gpu' ? 'webgpu-hybrid' : 'wasm',
      preprocessorBackend: 'js',
    });
    loaded = { device, model };
    return model;
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}

async function handle(msg: TranscriberRequest): Promise<void> {
  if (msg.type === 'load') {
    const startedAt = performance.now();
    try {
      await load(msg.device);
      post({ type: 'loaded', device: msg.device, ms: performance.now() - startedAt });
    } catch (error) {
      post({ type: 'error', message: describe(error, msg.device) });
    }
    return;
  }

  try {
    const model = await load(msg.device);
    const startedAt = performance.now();
    const result = await model.transcribeLongAudio(msg.pcm, SAMPLE_RATE);
    post({
      type: 'result',
      id: msg.id,
      text: result.text.trim(),
      ms: performance.now() - startedAt,
    });
  } catch (error) {
    post({ type: 'error', id: msg.id, message: describe(error, msg.device) });
  }
}

function describe(error: unknown, device: Device): string {
  const detail = error instanceof Error ? error.message : String(error);
  console.error('[transcriber]', error);
  if (device === 'gpu') {
    return `A transcrição pela GPU falhou (${detail}). Tente usar a CPU nas configurações.`;
  }
  return `A transcrição falhou: ${detail}`;
}

// ONNX Runtime's threads also run this script: leave their messages alone
if ((self as unknown as DedicatedWorkerGlobalScope).name === WORKER_NAME) {
  // Handle messages one at a time, in order
  let queue = Promise.resolve();
  self.onmessage = (event: MessageEvent<TranscriberRequest>) => {
    queue = queue.then(() => handle(event.data));
  };
}
