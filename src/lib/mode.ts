/**
 * What the site does with an audio: transcribe it, make an MP3, or both.
 */

export type Mode = 'transcribe' | 'both' | 'convert';

export const DEFAULT_MODE: Mode = 'transcribe';

export const MODES: readonly Mode[] = ['transcribe', 'both', 'convert'];

export const MODE_COPY: Readonly<
  Record<Mode, { label: string; hint: string; action: string; drop: string; again: string }>
> = {
  transcribe: {
    label: 'Transcrever',
    hint: 'Só o texto do áudio.',
    action: 'Transcrever',
    drop: 'Solte o áudio para transcrever',
    again: 'Transcrever outro áudio',
  },
  both: {
    label: 'Transcrever + MP3',
    hint: 'O texto do áudio e o arquivo em MP3.',
    action: 'Transcrever e converter',
    drop: 'Solte o áudio para transcrever e converter',
    again: 'Transcrever outro áudio',
  },
  convert: {
    label: 'Só MP3',
    hint: 'Só o arquivo em MP3, sem o texto.',
    action: 'Converter para MP3',
    drop: 'Solte o áudio para converter',
    again: 'Converter outro áudio',
  },
};

export const transcribes = (mode: Mode): boolean => mode !== 'convert';
export const makesMp3 = (mode: Mode): boolean => mode !== 'transcribe';

/** Reads the mode from stored settings, including those saved before modes existed. */
export function migrateMode(stored: Record<string, unknown>): Mode {
  if (MODES.includes(stored.mode as Mode)) return stored.mode as Mode;
  // Old "Transcrever automaticamente" switch, turned off by the user
  return stored.autoTranscribe === false ? 'convert' : DEFAULT_MODE;
}

/** The chosen mode, or the only one that works where transcription is not supported. */
export function availableMode(chosen: Mode, canTranscribe: boolean): Mode {
  return canTranscribe ? chosen : 'convert';
}
