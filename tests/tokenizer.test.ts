import { describe, expect, test } from 'bun:test';
// Not in the package's export map: import the source file directly
import { ParakeetTokenizer } from '../node_modules/parakeet.js/src/tokenizer.js';

function decode(tokens: string[]): string {
  const tokenizer = new ParakeetTokenizer([...tokens, '<blk>']);
  return tokenizer.decode(tokens.map((_, i) => i));
}

describe('ParakeetTokenizer.decode', () => {
  test('keeps the space before a word starting with an accented letter', () => {
    expect(decode(['▁sent', 'ados', '▁à', '▁por', 'ta', ','])).toBe('sentados à porta,');
  });

  test('keeps the space before "é"', () => {
    expect(decode(['▁ele', '▁é', '▁bom', '.'])).toBe('ele é bom.');
  });

  test('still removes the space before punctuation', () => {
    expect(decode(['▁oi', '▁,', '▁tudo', '▁bem', '▁?'])).toBe('oi, tudo bem?');
  });
});
