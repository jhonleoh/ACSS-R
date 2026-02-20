import { describe, expect, it } from 'vitest';
import {
  hashAnswer,
  cocDocId,
  loKey,
  parseCocNumberFromDocId,
  clamp,
  percent,
  safeNumber,
  effectiveUnlockedCoc,
} from '../lib/utils';

describe('hashAnswer', () => {
  it('returns a string starting with h_', () => {
    const result = hashAnswer('Option A');
    expect(result).toMatch(/^h_[0-9a-f]{8}$/);
  });

  it('produces deterministic output', () => {
    expect(hashAnswer('Hello World')).toBe(hashAnswer('Hello World'));
  });

  it('is case-insensitive', () => {
    expect(hashAnswer('Option A')).toBe(hashAnswer('option a'));
  });

  it('trims whitespace', () => {
    expect(hashAnswer('  Option A  ')).toBe(hashAnswer('Option A'));
  });

  it('produces different hashes for different inputs', () => {
    expect(hashAnswer('Option A')).not.toBe(hashAnswer('Option B'));
  });

  it('handles empty string', () => {
    const result = hashAnswer('');
    expect(result).toMatch(/^h_[0-9a-f]{8}$/);
  });

  it('handles null/undefined coercion', () => {
    const result = hashAnswer(null as unknown as string);
    expect(result).toMatch(/^h_[0-9a-f]{8}$/);
  });
});

describe('cocDocId', () => {
  it('formats COC number to doc ID', () => {
    expect(cocDocId(1)).toBe('coc_1');
    expect(cocDocId(3)).toBe('coc_3');
  });
});

describe('loKey', () => {
  it('formats COC number and LO ID to key', () => {
    expect(loKey(1, 'lo1')).toBe('coc1_lo1');
    expect(loKey(2, 'lo3')).toBe('coc2_lo3');
  });
});

describe('parseCocNumberFromDocId', () => {
  it('parses valid doc IDs', () => {
    expect(parseCocNumberFromDocId('coc_1')).toBe(1);
    expect(parseCocNumberFromDocId('coc_42')).toBe(42);
  });

  it('returns null for invalid IDs', () => {
    expect(parseCocNumberFromDocId('invalid')).toBeNull();
    expect(parseCocNumberFromDocId('coc_')).toBeNull();
    expect(parseCocNumberFromDocId('coc_abc')).toBeNull();
    expect(parseCocNumberFromDocId('')).toBeNull();
  });
});

describe('clamp', () => {
  it('clamps values within range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });

  it('handles equal min and max', () => {
    expect(clamp(5, 3, 3)).toBe(3);
  });
});

describe('percent', () => {
  it('calculates percentage', () => {
    expect(percent(1, 4)).toBe(25);
    expect(percent(3, 4)).toBe(75);
    expect(percent(1, 1)).toBe(100);
  });

  it('returns 0 for zero total', () => {
    expect(percent(5, 0)).toBe(0);
  });

  it('returns 0 for negative total', () => {
    expect(percent(5, -1)).toBe(0);
  });
});

describe('safeNumber', () => {
  it('parses valid numbers', () => {
    expect(safeNumber('42', 0)).toBe(42);
    expect(safeNumber('3.14', 0)).toBe(3.14);
  });

  it('returns fallback for undefined/empty', () => {
    expect(safeNumber(undefined, 99)).toBe(99);
    expect(safeNumber('', 99)).toBe(99);
  });

  it('returns fallback for NaN', () => {
    expect(safeNumber('abc', 99)).toBe(99);
  });
});

describe('effectiveUnlockedCoc', () => {
  it('returns current_coc when no overrides', () => {
    expect(effectiveUnlockedCoc({ current_coc: 3 })).toBe(3);
  });

  it('uses manual_unlock_coc if higher', () => {
    expect(effectiveUnlockedCoc({ current_coc: 2, manual_unlock_coc: 5 })).toBe(5);
  });

  it('respects manual_lock_coc as upper bound', () => {
    expect(effectiveUnlockedCoc({ current_coc: 5, manual_lock_coc: 3 })).toBe(3);
  });

  it('uses max of current_coc and manual_unlock_coc, capped by manual_lock_coc', () => {
    expect(effectiveUnlockedCoc({ current_coc: 2, manual_unlock_coc: 6, manual_lock_coc: 4 })).toBe(4);
  });

  it('returns at least 1', () => {
    expect(effectiveUnlockedCoc({ current_coc: 0 })).toBe(1);
  });
});
