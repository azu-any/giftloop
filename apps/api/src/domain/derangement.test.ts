import { describe, expect, it } from 'vitest';
import {
  type ExclusionPair,
  generateDerangement,
  ImpossibleDrawError,
} from './derangement.js';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('generateDerangement', () => {
  it('throws when fewer than 3 participants are provided', () => {
    expect(() => generateDerangement([])).toThrow(/At least 3/);
    expect(() => generateDerangement(['a'])).toThrow(/At least 3/);
    expect(() => generateDerangement(['a', 'b'])).toThrow(/At least 3/);
  });

  it('throws when participant IDs contain duplicates', () => {
    expect(() => generateDerangement(['a', 'b', 'a'])).toThrow(/unique/i);
  });

  it('produces valid bijections with zero self-assignments across sizes', () => {
    const rng = createSeededRng(42);
    for (const size of [3, 4, 5, 10, 50]) {
      const ids = Array.from({ length: size }, (_, i) => `p-${i}`);
      for (let run = 0; run < 20; run++) {
        const result = generateDerangement(ids, rng);
        expect(result.size).toBe(size);

        const recipients = new Set<string>();
        for (const giver of ids) {
          const recipient = result.get(giver);
          expect(recipient).toBeDefined();
          expect(recipient).not.toBe(giver);
          recipients.add(recipient!);
        }
        expect(recipients.size).toBe(size);
      }
    }
  });

  it('samples all 9 derangements of N=4 roughly uniformly', () => {
    const rng = createSeededRng(1337);
    const ids = ['A', 'B', 'C', 'D'];
    const counts = new Map<string, number>();
    const trials = 4500;

    for (let i = 0; i < trials; i++) {
      const map = generateDerangement(ids, rng);
      const key = ids.map((id) => map.get(id)).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    expect(counts.size).toBe(9);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(350);
      expect(count).toBeLessThan(650);
    }
  });

  it('respects mutual couple exclusions and one-way exclusions', () => {
    const rng = createSeededRng(2026);
    const ids = ['Alice', 'Bob', 'Carol', 'Dave', 'Eve', 'Frank'];
    const exclusions: ExclusionPair[] = [
      // Couple 1: Alice <-> Bob
      { participantId: 'Alice', excludedParticipantId: 'Bob' },
      { participantId: 'Bob', excludedParticipantId: 'Alice' },
      // Couple 2: Carol <-> Dave
      { participantId: 'Carol', excludedParticipantId: 'Dave' },
      { participantId: 'Dave', excludedParticipantId: 'Carol' },
      // One-way: Eve cannot draw Frank
      { participantId: 'Eve', excludedParticipantId: 'Frank' },
    ];

    for (let run = 0; run < 50; run++) {
      const result = generateDerangement(ids, { exclusions, rng });
      expect(result.size).toBe(ids.length);
      expect(new Set(result.values()).size).toBe(ids.length);

      for (const giver of ids) {
        expect(result.get(giver)).not.toBe(giver);
      }
      for (const rule of exclusions) {
        expect(result.get(rule.participantId)).not.toBe(rule.excludedParticipantId);
      }
    }
  });

  it('throws ImpossibleDrawError when exclusion rules prevent any valid pairing', () => {
    // 3 participants where A cannot draw B and A cannot draw C
    expect(() =>
      generateDerangement(['A', 'B', 'C'], {
        exclusions: [
          { participantId: 'A', excludedParticipantId: 'B' },
          { participantId: 'A', excludedParticipantId: 'C' },
        ],
      }),
    ).toThrow(ImpossibleDrawError);

    // 3 participants where A <-> B cannot draw each other (forces both A and B to draw C)
    expect(() =>
      generateDerangement(['A', 'B', 'C'], {
        exclusions: [
          { participantId: 'A', excludedParticipantId: 'B' },
          { participantId: 'B', excludedParticipantId: 'A' },
        ],
      }),
    ).toThrow(ImpossibleDrawError);
  });
});
