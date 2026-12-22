/**
 * Conversion flow state (Svelte 5 runes): idle → ready → converting → done | error
 */

import { convertToMp3, ConversionAbortedError } from '$lib/audio/converter';
import { downloadBlob, getOutputFileName, validateFile } from '$lib/files';
import { settings } from '$lib/settings.svelte';
import { shareFile } from '$lib/pwa';
import { transcription } from '$lib/transcription/transcription.svelte';

export type ConversionStatus = 'idle' | 'ready' | 'converting' | 'done' | 'error';

export interface ConversionOutput {
  blob: Blob;
  fileName: string;
  /** Settings summary used to produce this file, e.g. "mono, 64 kbps, 48 kHz" */
  summary: string;
  durationMs: number;
}

class ConversionFlow {
  status = $state<ConversionStatus>('idle');
  file = $state.raw<File | null>(null);
  progress = $state(0);
  message = $state('');
  output = $state.raw<ConversionOutput | null>(null);
  error = $state<string | null>(null);

  #abort: AbortController | null = null;

  /** Validates and selects a file. Returns false (and shows an error) when invalid. */
  select(file: File): boolean {
    this.cancel();
    const error = validateFile(file);
    if (error) {
      this.file = null;
      this.#fail(error);
      return false;
    }
    this.file = file;
    this.output = null;
    this.error = null;
    this.status = 'ready';
    transcription.reset();
    transcription.warmUp();
    return true;
  }

  async start(): Promise<void> {
    const file = this.file;
    if (!file) return;

    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;

    this.status = 'converting';
    this.progress = 0;
    this.message = '';
    this.error = null;

    const startedAt = performance.now();
    const options = { ...settings.value, bitrate: settings.effectiveBitrate };
    const summary = settings.summary;

    try {
      const blob = await convertToMp3(file, {
        ...options,
        signal: abort.signal,
        onProgress: (pct, msg) => {
          if (abort.signal.aborted) return;
          this.progress = pct;
          this.message = msg;
        },
      });
      if (abort.signal.aborted) return;

      this.output = {
        blob,
        fileName: getOutputFileName(file.name),
        summary,
        durationMs: performance.now() - startedAt,
      };
      this.status = 'done';
      if (options.autoDownload) this.download();
      transcription.autoStart(file);
    } catch (error) {
      if (abort.signal.aborted || error instanceof ConversionAbortedError) return;
      this.#fail(
        error instanceof Error
          ? error.message
          : 'Ocorreu um erro durante a conversão. Tente novamente.',
      );
    } finally {
      if (this.#abort === abort) this.#abort = null;
    }
  }

  /** Stops an in-flight conversion and goes back to the selected file. */
  cancel(): void {
    if (!this.#abort) return;
    this.#abort.abort();
    this.#abort = null;
    this.status = this.file ? 'ready' : 'idle';
  }

  /** Shows an error not tied to the current file (e.g. a paste without audio). */
  showError(message: string): void {
    this.cancel();
    transcription.reset();
    this.file = null;
    this.output = null;
    this.#fail(message);
  }

  retry(): void {
    if (this.file) void this.start();
    else this.reset();
  }

  reset(): void {
    this.cancel();
    transcription.reset();
    this.file = null;
    this.output = null;
    this.error = null;
    this.progress = 0;
    this.status = 'idle';
  }

  download(): void {
    if (this.output) downloadBlob(this.output.blob, this.output.fileName);
  }

  async share(): Promise<void> {
    if (!this.output) return;
    const shared = await shareFile(this.output.blob, this.output.fileName);
    if (!shared) this.download();
  }

  #fail(message: string): void {
    this.error = message;
    this.status = 'error';
  }
}

export const conversion = new ConversionFlow();
