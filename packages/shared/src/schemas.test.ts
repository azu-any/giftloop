import { describe, expect, it } from 'vitest';
import {
  createDrawSchema,
  createParticipantSchema,
  EMERGENCY_REVEAL_PHRASE,
  emergencyRevealSchema,
  RESET_DRAW_PHRASE,
  resetDrawSchema,
  saveWishlistSchema,
} from './schemas.js';

describe('shared Zod schemas', () => {
  it('normalizes optional empty strings to null in createDrawSchema', () => {
    const parsed = createDrawSchema.parse({
      name: '  Family Christmas 2026  ',
      budget: '   ',
      eventDate: '',
      notes: '  Bring wrapped gifts  ',
      passcode: '',
    });

    expect(parsed).toEqual({
      name: 'Family Christmas 2026',
      budget: null,
      eventDate: null,
      notes: 'Bring wrapped gifts',
      passcode: null,
    });
  });

  it('rejects invalid calendar dates like Feb 30', () => {
    const result = createDrawSchema.safeParse({
      name: 'Winter Draw',
      eventDate: '2026-02-30',
    });
    expect(result.success).toBe(false);
  });

  it('validates optional organizer passcode length', () => {
    expect(
      createDrawSchema.safeParse({ name: 'Draw', passcode: '123' }).success,
    ).toBe(false);
    expect(
      createDrawSchema.safeParse({ name: 'Draw', passcode: '1234' }).success,
    ).toBe(true);
  });

  it('blocks non-http(s) wishlist item URLs to prevent XSS', () => {
    expect(
      saveWishlistSchema.safeParse({
        items: [{ title: 'Sneaky', url: 'javascript:alert(1)' }],
      }).success,
    ).toBe(false);

    expect(
      saveWishlistSchema.safeParse({
        items: [{ title: 'Data', url: 'data:text/html,<h1>x</h1>' }],
      }).success,
    ).toBe(false);

    const ok = saveWishlistSchema.safeParse({
      items: [{ title: 'Coffee Mug', url: 'https://example.com/mug', notes: 'Blue' }],
    });
    expect(ok.success).toBe(true);
  });

  it('validates participant email and phone formats', () => {
    expect(
      createParticipantSchema.safeParse({
        name: 'Mom',
        phone: '+1 (555) 123-4567',
        email: 'mom@example.com',
      }).success,
    ).toBe(true);

    expect(
      createParticipantSchema.safeParse({
        name: 'Dad',
        phone: '123',
      }).success,
    ).toBe(false);
  });

  it('requires exact confirmation phrases for danger actions', () => {
    expect(
      emergencyRevealSchema.safeParse({
        confirmationPhrase: EMERGENCY_REVEAL_PHRASE,
      }).success,
    ).toBe(true);
    expect(
      emergencyRevealSchema.safeParse({ confirmationPhrase: 'reveal all matches' })
        .success,
    ).toBe(false);

    expect(
      resetDrawSchema.safeParse({ confirmationPhrase: RESET_DRAW_PHRASE }).success,
    ).toBe(true);
    expect(resetDrawSchema.safeParse({ confirmationPhrase: 'reset' }).success).toBe(
      false,
    );
  });
});
