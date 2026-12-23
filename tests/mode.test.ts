import { describe, expect, test } from 'bun:test';
import { availableMode, makesMp3, migrateMode, transcribes } from '../src/lib/mode';

describe('migrateMode', () => {
  test('defaults to transcribing only', () => {
    expect(migrateMode({})).toBe('transcribe');
    expect(migrateMode({ autoTranscribe: true, autoDownload: true })).toBe('transcribe');
  });

  test('keeps a stored mode, even next to the old switch', () => {
    expect(migrateMode({ mode: 'both' })).toBe('both');
    expect(migrateMode({ mode: 'transcribe', autoTranscribe: false })).toBe('transcribe');
  });

  test('who had turned transcription off keeps getting just the MP3', () => {
    expect(migrateMode({ autoTranscribe: false })).toBe('convert');
  });

  test('ignores an unknown mode', () => {
    expect(migrateMode({ mode: 'video' })).toBe('transcribe');
  });
});

test('only converting is available where transcription is not supported', () => {
  expect(availableMode('transcribe', false)).toBe('convert');
  expect(availableMode('both', false)).toBe('convert');
  expect(availableMode('both', true)).toBe('both');
});

test('what each mode produces', () => {
  expect([transcribes('transcribe'), makesMp3('transcribe')]).toEqual([true, false]);
  expect([transcribes('both'), makesMp3('both')]).toEqual([true, true]);
  expect([transcribes('convert'), makesMp3('convert')]).toEqual([false, true]);
});
