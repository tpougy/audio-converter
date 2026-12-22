import { describe, expect, test } from 'bun:test';
import {
  LOAD_TIMEOUT_MS,
  describeTranscriberError,
  isOutOfMemory,
  loadTimeoutMessage,
  workerCrashMessage,
} from '../src/lib/transcription/errors';

describe('isOutOfMemory', () => {
  test.each([
    new RangeError('WebAssembly.Memory(): could not allocate memory'),
    new RangeError('Array buffer allocation failed'),
    new Error('std::bad_alloc'),
    new Error('Out of memory'),
    new Error('failed to allocate a buffer of size 123'),
    'abort(OOM)',
  ])('recognizes %p', (error) => {
    expect(isOutOfMemory(error)).toBe(true);
  });

  test('ignores unrelated errors', () => {
    expect(isOutOfMemory(new Error('invalid model file'))).toBe(false);
  });
});

describe('describeTranscriberError', () => {
  test('explains a memory failure in Portuguese', () => {
    const message = describeTranscriberError(new RangeError('Array buffer allocation failed'), 'cpu');
    expect(message).toContain('memória');
    expect(message).toContain('outras abas');
  });

  test('suggests the CPU when the GPU runs out of memory', () => {
    const message = describeTranscriberError(new Error('Out of memory'), 'gpu');
    expect(message).toContain('memória');
    expect(message).toContain('CPU');
  });

  test('keeps the detail of other errors', () => {
    expect(describeTranscriberError(new Error('boom'), 'cpu')).toBe('A transcrição falhou: boom');
    expect(describeTranscriberError(new Error('boom'), 'gpu')).toContain('Tente usar a CPU');
  });
});

describe('watchdog messages', () => {
  test('gives a slow load plenty of time before giving up', () => {
    expect(LOAD_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000);
  });

  test('blames memory for a stuck load or a dead worker', () => {
    for (const msg of [loadTimeoutMessage('cpu'), workerCrashMessage('cpu')]) {
      expect(msg).toContain('memória');
      expect(msg).toContain('outras abas');
    }
    expect(loadTimeoutMessage('gpu')).toContain('CPU');
    expect(workerCrashMessage('gpu')).toContain('CPU');
  });
});
