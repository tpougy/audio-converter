/**
 * MP3 output settings: reactive (Svelte 5 runes) and persisted in localStorage.
 */

export type ChannelMode = 'mono' | 'stereo';
export type Bitrate = 64 | 96 | 128 | 192;
export type SampleRate = 48000 | 44100 | 16000;

export interface ConversionSettings {
  channels: ChannelMode;
  bitrate: Bitrate;
  sampleRate: SampleRate;
  autoDownload: boolean;
}

export const BITRATES: readonly Bitrate[] = [64, 96, 128, 192];
export const SAMPLE_RATES: readonly SampleRate[] = [48000, 44100, 16000];

/** MPEG-2 (sample rates below 32 kHz) tops out at 160 kbps. */
export const MAX_BITRATE_LOW_RATE: Bitrate = 128;

export const DEFAULT_SETTINGS: Readonly<ConversionSettings> = {
  channels: 'mono',
  bitrate: 64,
  sampleRate: 48000,
  autoDownload: true,
};

const STORAGE_KEY = 'opus2mp3-settings';

function sanitize(raw: unknown): ConversionSettings {
  const s: ConversionSettings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>;

  if (r.channels === 'mono' || r.channels === 'stereo') s.channels = r.channels;
  if (BITRATES.includes(r.bitrate as Bitrate)) s.bitrate = r.bitrate as Bitrate;
  if (SAMPLE_RATES.includes(r.sampleRate as SampleRate)) s.sampleRate = r.sampleRate as SampleRate;
  if (typeof r.autoDownload === 'boolean') s.autoDownload = r.autoDownload;
  return s;
}

function load(): ConversionSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return sanitize(stored ? JSON.parse(stored) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function formatSampleRate(rate: SampleRate): string {
  return rate === 44100 ? '44,1 kHz' : `${rate / 1000} kHz`;
}

class SettingsStore {
  #value = $state<ConversionSettings>(load());

  get value(): Readonly<ConversionSettings> {
    return this.#value;
  }

  /** Bitrate actually used for encoding, respecting the MPEG-2 limit. */
  get effectiveBitrate(): Bitrate {
    const { bitrate, sampleRate } = this.#value;
    return sampleRate < 32000 ? (Math.min(bitrate, MAX_BITRATE_LOW_RATE) as Bitrate) : bitrate;
  }

  get summary(): string {
    const { channels, sampleRate } = this.#value;
    return `${channels === 'mono' ? 'mono' : 'estéreo'}, ${this.effectiveBitrate} kbps, ${formatSampleRate(sampleRate)}`;
  }

  update(patch: Partial<ConversionSettings>): void {
    this.#value = { ...this.#value, ...patch };
    this.#persist();
  }

  reset(): void {
    this.#value = { ...DEFAULT_SETTINGS };
    this.#persist();
  }

  #persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.#value));
    } catch {
      // Storage unavailable (private mode etc.) - settings just won't persist
    }
  }
}

export const settings = new SettingsStore();
