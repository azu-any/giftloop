import { MIN_PARTICIPANTS } from '@onlinedraw/shared';

export type RandomFn = () => number;

function defaultCryptoRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 0x100000000;
}

/**
 * Generates an unbiased random derangement (bijection with no fixed points)
 * using Fisher-Yates rejection sampling.
 *
 * Returns a Map<giverId, recipientId> where every participant gives to
 * and receives from exactly one other participant, and never themselves.
 */
export function generateDerangement(
  participantIds: readonly string[],
  rng: RandomFn = defaultCryptoRandom,
): Map<string, string> {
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
  const maxAttempts = 10_000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const shuffled = [...participantIds];

    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = shuffled[i]!;
      shuffled[i] = shuffled[j]!;
      shuffled[j] = tmp;
    }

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

  throw new Error('Failed to generate a valid derangement within attempt limit');
}
