import { MIN_PARTICIPANTS } from '@onlinedraw/shared';

export type RandomFn = () => number;

export interface ExclusionPair {
  participantId: string;
  excludedParticipantId: string;
}

export interface DerangementOptions {
  exclusions?: readonly ExclusionPair[];
  rng?: RandomFn;
}

export class ImpossibleDrawError extends Error {
  constructor(
    message = 'No valid gift pairing is possible with the current exclusion rules. Try removing one or more rules.',
  ) {
    super(message);
    this.name = 'ImpossibleDrawError';
  }
}

function defaultCryptoRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 0x100000000;
}

function shuffleInPlace<T>(arr: T[], rng: RandomFn): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates a random derangement (bijection with zero self-matches) that
 * respects optional forbidden pairs (`exclusions`).
 *
 * - Without exclusions: uses unbiased Fisher-Yates rejection sampling.
 * - With exclusions: uses randomized backtracking with Most-Constrained-Variable
 *   (MRV) selection to find a valid pairing or throw `ImpossibleDrawError`.
 */
export function generateDerangement(
  participantIds: readonly string[],
  rngOrOptions: RandomFn | DerangementOptions = defaultCryptoRandom,
): Map<string, string> {
  const rng =
    typeof rngOrOptions === 'function'
      ? rngOrOptions
      : (rngOrOptions.rng ?? defaultCryptoRandom);
  const exclusions =
    typeof rngOrOptions === 'function' ? [] : (rngOrOptions.exclusions ?? []);

  if (participantIds.length < MIN_PARTICIPANTS) {
    throw new Error(
      `At least ${MIN_PARTICIPANTS} participants are required to run a draw`,
    );
  }

  const uniqueIds = new Set(participantIds);
  if (uniqueIds.size !== participantIds.length) {
    throw new Error('Participant IDs must be unique');
  }

  const n = participantIds.length;

  // Fast unbiased path when no exclusion rules exist
  if (exclusions.length === 0) {
    const maxAttempts = 10_000;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const shuffled = shuffleInPlace([...participantIds], rng);
      let valid = true;
      for (let i = 0; i < n; i++) {
        if (shuffled[i] === participantIds[i]) {
          valid = false;
          break;
        }
      }
      if (valid) {
        const assignments = new Map<string, string>();
        for (let i = 0; i < n; i++) {
          assignments.set(participantIds[i]!, shuffled[i]!);
        }
        return assignments;
      }
    }
    throw new ImpossibleDrawError();
  }

  // Build forbidden adjacency map
  const forbidden = new Map<string, Set<string>>();
  for (const id of participantIds) {
    forbidden.set(id, new Set([id]));
  }
  for (const rule of exclusions) {
    const set = forbidden.get(rule.participantId);
    if (set && uniqueIds.has(rule.excludedParticipantId)) {
      set.add(rule.excludedParticipantId);
    }
  }

  // Build shuffled allowed recipient lists per giver
  const allowed = new Map<string, string[]>();
  const incomingCount = new Map<string, number>();
  for (const id of participantIds) {
    incomingCount.set(id, 0);
  }

  for (const giver of participantIds) {
    const blocked = forbidden.get(giver)!;
    const candidates = participantIds.filter((r) => !blocked.has(r));
    if (candidates.length === 0) {
      throw new ImpossibleDrawError();
    }
    for (const r of candidates) {
      incomingCount.set(r, (incomingCount.get(r) ?? 0) + 1);
    }
    allowed.set(giver, shuffleInPlace(candidates, rng));
  }

  for (const count of incomingCount.values()) {
    if (count === 0) {
      throw new ImpossibleDrawError();
    }
  }

  const assignments = new Map<string, string>();
  const usedRecipients = new Set<string>();
  const unassigned = new Set<string>(participantIds);
  let steps = 0;
  const maxSteps = 50_000;

  function backtrack(): boolean {
    if (unassigned.size === 0) return true;
    if (++steps > maxSteps) return false;

    // Pick the unassigned giver with the fewest remaining available recipients (MRV)
    let bestGiver: string | null = null;
    let bestOptions: string[] | null = null;

    for (const giver of unassigned) {
      const options = allowed
        .get(giver)!
        .filter((r) => !usedRecipients.has(r));
      if (options.length === 0) {
        return false;
      }
      if (bestOptions === null || options.length < bestOptions.length) {
        bestGiver = giver;
        bestOptions = options;
        if (options.length === 1) break;
      }
    }

    if (!bestGiver || !bestOptions) return false;

    unassigned.delete(bestGiver);
    for (const recipient of bestOptions) {
      assignments.set(bestGiver, recipient);
      usedRecipients.add(recipient);

      if (backtrack()) {
        return true;
      }

      assignments.delete(bestGiver);
      usedRecipients.delete(recipient);
    }
    unassigned.add(bestGiver);
    return false;
  }

  if (!backtrack()) {
    throw new ImpossibleDrawError();
  }

  return assignments;
}
