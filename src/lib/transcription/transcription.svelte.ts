/**
 * Transcription state (Svelte 5 runes).
 *
 * Two independent pieces:
 * - the model (stored in OPFS): absent → downloading → ready
 * - the job for the current file: idle → confirm → loading → transcribing → done | error
 *
 * The heavy code (worker, ONNX Runtime, parakeet.js) is imported on demand.
 */

import { settings } from '$lib/settings.svelte';
import {
  deleteModel,
  downloadModel,
  getModelStatus,
  isStorageSupported,
  totalBytes,
  type Device,
} from './model';

export type ModelState =
  'checking' | 'unsupported' | 'absent' | 'partial' | 'downloading' | 'ready';
export type JobState = 'idle' | 'confirm' | 'loading' | 'transcribing' | 'done' | 'error';

const client = () => import('./client');

interface GpuNavigator {
  gpu?: { requestAdapter(): Promise<{ features: { has(name: string): boolean } } | null> };
}

class TranscriptionFlow {
  model = $state<ModelState>('checking');
  /** Bytes stored for the selected device */
  stored = $state(0);
  download = $state({ loaded: 0, total: 0, bytesPerSec: 0 });
  downloadError = $state<string | null>(null);

  job = $state<JobState>('idle');
  text = $state('');
  error = $state<string | null>(null);
  /** Transcription time of the last result */
  ms = $state(0);
  device = $state<Device>('cpu');

  gpuAvailable = $state(false);

  #file: File | null = null;
  #jobId = 0;
  #downloadAbort: AbortController | null = null;

  get total(): number {
    return totalBytes(settings.value.device);
  }

  get busy(): boolean {
    return this.job === 'loading' || this.job === 'transcribing';
  }

  /** Reads what is stored for the selected device. */
  async refresh(): Promise<void> {
    if (this.model === 'downloading') return;
    if (!isStorageSupported()) {
      this.model = 'unsupported';
      return;
    }
    try {
      const status = await getModelStatus(settings.value.device);
      // A download may have started while we were reading
      if ((this.model as ModelState) === 'downloading') return;
      this.stored = status.downloaded;
      this.model = status.complete ? 'ready' : status.downloaded > 0 ? 'partial' : 'absent';
    } catch {
      this.model = 'unsupported';
    }
  }

  async detectGpu(): Promise<void> {
    try {
      const adapter = await (navigator as GpuNavigator).gpu?.requestAdapter();
      this.gpuAvailable = !!adapter?.features.has('shader-f16');
    } catch {
      this.gpuAvailable = false;
    }
    if (!this.gpuAvailable && settings.value.device === 'gpu') settings.update({ device: 'cpu' });
  }

  async setDevice(device: Device): Promise<void> {
    if (device === settings.value.device) return;
    this.cancelDownload();
    settings.update({ device });
    await this.refresh();
  }

  /** "Transcrever" button: runs right away, or asks before downloading the model. */
  request(file: File): void {
    this.#file = file;
    this.error = null;
    if (this.model === 'ready') void this.run(file);
    else this.job = 'confirm';
  }

  /** After a conversion: transcribe on its own, but never trigger a download. */
  autoStart(file: File): void {
    if (settings.value.autoTranscribe && this.model === 'ready' && this.job === 'idle') {
      void this.run(file);
    }
  }

  /** Loads the model while the MP3 is being made, so the transcription starts sooner. */
  warmUp(): void {
    if (settings.value.autoTranscribe && this.model === 'ready') {
      void client()
        .then((c) => c.loadTranscriber(settings.value.device))
        .catch(() => {}); // the real run reports errors
    }
  }

  async confirmDownload(): Promise<void> {
    if (this.model === 'downloading') return;
    const device = settings.value.device;
    const abort = new AbortController();
    this.#downloadAbort = abort;
    this.model = 'downloading';
    this.downloadError = null;
    this.download = { loaded: this.stored, total: totalBytes(device), bytesPerSec: 0 };

    let sample = { at: performance.now(), loaded: this.stored };
    try {
      await downloadModel(device, {
        signal: abort.signal,
        onProgress: (loaded, total) => {
          const now = performance.now();
          let { bytesPerSec } = this.download;
          if (now - sample.at >= 1000) {
            const rate = ((loaded - sample.loaded) * 1000) / (now - sample.at);
            bytesPerSec = bytesPerSec ? bytesPerSec * 0.6 + rate * 0.4 : rate;
            sample = { at: now, loaded };
          }
          this.download = { loaded, total, bytesPerSec };
        },
      });
      this.#downloadAbort = null;
      this.model = 'ready';
      this.stored = totalBytes(device);
      if (this.job === 'confirm' && this.#file) void this.run(this.#file);
    } catch (error) {
      this.#downloadAbort = null;
      this.model = 'checking';
      await this.refresh();
      if (!abort.signal.aborted) {
        // fetch() rejects with a TypeError on network failures
        this.downloadError =
          error instanceof Error && !(error instanceof TypeError) && error.message
            ? error.message
            : 'Falha de conexão ao baixar o modelo. Tente de novo para continuar de onde parou.';
      }
    }
  }

  /** Stops the download; finished parts are kept for later. */
  cancelDownload(): void {
    this.#downloadAbort?.abort();
  }

  async run(file: File): Promise<void> {
    const jobId = ++this.#jobId;
    const device = settings.value.device;
    this.#file = file;
    this.job = 'loading';
    this.text = '';
    this.error = null;
    try {
      const c = await client();
      await c.loadTranscriber(device);
      if (jobId !== this.#jobId) return;
      this.job = 'transcribing';
      const pcm = await c.prepareAudio(file);
      const result = await c.transcribePcm(pcm, device);
      if (jobId !== this.#jobId) return;
      this.text = result.text;
      this.ms = result.ms;
      this.device = device;
      this.job = 'done';
    } catch (error) {
      if (jobId !== this.#jobId) return;
      this.error =
        error instanceof Error ? error.message : 'A transcrição falhou. Tente novamente.';
      this.job = 'error';
    }
  }

  retry(): void {
    if (this.#file) this.request(this.#file);
  }

  /** Stops the current transcription (the worker is discarded). */
  cancel(): void {
    if (this.busy) {
      void client().then((c) => c.disposeTranscriber());
    }
    this.#jobId++;
    this.job = 'idle';
  }

  /** New file or back to start: forget the transcript (the download keeps going). */
  reset(): void {
    this.cancel();
    this.#file = null;
    this.text = '';
    this.error = null;
  }

  async removeModel(): Promise<void> {
    this.cancelDownload();
    this.reset();
    await client().then((c) => c.disposeTranscriber());
    await deleteModel();
    this.model = 'checking';
    await this.refresh();
  }

  async copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(this.text);
      return true;
    } catch {
      return false;
    }
  }
}

export const transcription = new TranscriptionFlow();
