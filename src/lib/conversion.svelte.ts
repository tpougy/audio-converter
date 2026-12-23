/**
 * Flow of one audio (Svelte 5 runes): idle → ready → converting → done | error
 *
 * What happens to it depends on the mode. When only transcribing there is no
 * "converting": it goes straight to "done" and the transcription takes over.
 */

import { convertToMp3, ConversionAbortedError } from '$lib/audio/converter';
import { downloadBlob, getOutputFileName, validateFile } from '$lib/files';
import { availableMode, makesMp3, transcribes, type Mode } from '$lib/mode';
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

const describe = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocorreu um erro durante a conversão. Tente novamente.';

class ConversionFlow {
  status = $state<ConversionStatus>('idle');
  file = $state.raw<File | null>(null);
  progress = $state(0);
  message = $state('');
  output = $state.raw<ConversionOutput | null>(null);
  error = $state<string | null>(null);
  /** Mode the current file was started with */
  mode = $state<Mode>('transcribe');
  /** "Baixar em MP3" running, after a transcription without MP3 */
  makingMp3 = $state(false);

  #abort: AbortController | null = null;

  /** Mode the next audio will use. */
  get nextMode(): Mode {
    return availableMode(settings.value.mode, transcription.model !== 'unsupported');
  }

  /** Selects a file and starts working on it right away. */
  open(file: File): void {
    if (this.select(file)) void this.start();
  }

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
    return true;
  }

  async start(): Promise<void> {
    const file = this.file;
    if (!file) return;

    const abort = this.#begin();
    // Opened before we know if this browser can transcribe
    if (transcription.model === 'checking') await transcription.refresh();
    if (abort.signal.aborted) return;

    this.mode = this.nextMode;
    transcription.reset();

    if (makesMp3(this.mode)) {
      this.status = 'converting';
      // Load the model meanwhile, so the transcription starts sooner
      if (transcribes(this.mode)) transcription.warmUp();
      try {
        const { autoDownload } = settings.value;
        const output = await this.#encode(file, abort.signal);
        if (abort.signal.aborted) return;
        this.output = output;
        if (autoDownload) this.download();
      } catch (error) {
        if (abort.signal.aborted || error instanceof ConversionAbortedError) return;
        this.#abort = null;
        this.#fail(describe(error));
        return;
      }
    }

    this.#abort = null;
    this.status = 'done';
    if (transcribes(this.mode)) transcription.request(file);
  }

  /** After transcribing without an MP3: makes one now and downloads it. */
  async downloadAsMp3(): Promise<void> {
    const file = this.file;
    if (!file || this.makingMp3) return;
    // Already made with these same settings
    if (this.output?.summary === settings.summary) return this.download();

    const abort = this.#begin();
    this.makingMp3 = true;
    try {
      const output = await this.#encode(file, abort.signal);
      if (abort.signal.aborted) return;
      this.output = output;
      this.download();
    } catch (error) {
      if (abort.signal.aborted || error instanceof ConversionAbortedError) return;
      this.error = describe(error);
    }
    this.#abort = null;
    this.makingMp3 = false;
  }

  #begin(): AbortController {
    this.#abort?.abort();
    this.#abort = new AbortController();
    this.progress = 0;
    this.message = '';
    this.error = null;
    return this.#abort;
  }

  async #encode(file: File, signal: AbortSignal): Promise<ConversionOutput> {
    const startedAt = performance.now();
    const summary = settings.summary;
    const blob = await convertToMp3(file, {
      ...settings.value,
      bitrate: settings.effectiveBitrate,
      signal,
      onProgress: (pct, msg) => {
        if (signal.aborted) return;
        this.progress = pct;
        this.message = msg;
      },
    });
    return {
      blob,
      fileName: getOutputFileName(file.name),
      summary,
      durationMs: performance.now() - startedAt,
    };
  }

  /** Stops an in-flight conversion and goes back to the selected file. */
  cancel(): void {
    if (!this.#abort) return;
    this.#abort.abort();
    this.#abort = null;
    this.makingMp3 = false;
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
