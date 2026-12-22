import { describe, expect, test } from 'bun:test';
import {
  PART_SIZE,
  checkRangeResponse,
  modelFiles,
  planParts,
  totalBytes,
} from '../src/lib/transcription/model';

describe('planParts', () => {
  test('splits the int8 encoder into 64 MiB parts with an inclusive last end', () => {
    const parts = planParts(649431593);
    expect(parts).toHaveLength(10);
    expect(parts[0]).toEqual({ index: 0, start: 0, end: PART_SIZE - 1 });
    expect(parts[9]).toEqual({ index: 9, start: 9 * PART_SIZE, end: 649431592 });
  });

  test('keeps a small file in a single part', () => {
    expect(planParts(93939)).toEqual([{ index: 0, start: 0, end: 93938 }]);
  });

  test('does not create an empty trailing part for exact multiples', () => {
    expect(planParts(2 * PART_SIZE)).toHaveLength(2);
  });
});

describe('model manifest', () => {
  test('CPU uses the int8 encoder: 667 MB in total', () => {
    expect(totalBytes('cpu')).toBe(667729022);
    expect(modelFiles('cpu').map((f) => f.path)).toEqual([
      'int8/encoder-model.int8.onnx',
      'int8/decoder_joint-model.int8.onnx',
      'vocab.txt',
    ]);
  });

  test('GPU swaps in the fp16 encoder and shares decoder and vocab', () => {
    expect(totalBytes('gpu')).toBe(1218170745 + 18203490 + 93939);
    expect(modelFiles('gpu')[0].path).toBe('fp16/encoder-model.fp16.onnx');
  });
});

describe('checkRangeResponse', () => {
  const res = (status: number, contentRange?: string) =>
    new Response('x', {
      status,
      headers: contentRange ? { 'Content-Range': contentRange } : {},
    });

  test('accepts a 206 whose Content-Range matches the request', () => {
    expect(() => checkRangeResponse(res(206, 'bytes 0-99/200'), 0, 99)).not.toThrow();
  });

  test('rejects a 200 (server ignored the Range header)', () => {
    expect(() => checkRangeResponse(res(200), 0, 99)).toThrow();
  });

  test('rejects a 206 for a different range', () => {
    expect(() => checkRangeResponse(res(206, 'bytes 0-50/200'), 0, 99)).toThrow();
  });

  test('rejects HTTP errors', () => {
    expect(() => checkRangeResponse(res(404), 0, 99)).toThrow();
  });
});
