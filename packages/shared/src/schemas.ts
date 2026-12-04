import { z } from 'zod';

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 100;
export const MAX_WISHLIST_ITEMS = 30;
export const MAX_QA_MESSAGES_PER_THREAD = 50;
export const DRAW_EXPIRY_DAYS = 90;
export const NOTIFICATION_COOLDOWN_MS = 5 * 60 * 1000;
export const EMERGENCY_REVEAL_PHRASE = 'REVEAL ALL MATCHES' as const;
export const RESET_DRAW_PHRASE = 'RESET DRAW' as const;

export const DRAW_STATUSES = ['draft', 'drawn'] as const;
export type DrawStatus = (typeof DRAW_STATUSES)[number];

function normalizeOptionalText(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const optionalTrimmedString = (maxLength: number) =>
  z.preprocess(
    normalizeOptionalText,
    z.string().max(maxLength).nullable().optional(),
  );

export const isoDateSchema = z.preprocess(
  normalizeOptionalText,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .refine((value) => {
      const [yearStr, monthStr, dayStr] = value.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const day = Number(dayStr);
      const date = new Date(Date.UTC(year, month - 1, day));
      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      );
    }, 'Invalid calendar date')
    .nullable()
    .optional(),
);

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://');

export const optionalSafeHttpUrlSchema = z.preprocess(
  normalizeOptionalText,
  safeHttpUrlSchema.nullable().optional(),
);

export const optionalEmailSchema = z.preprocess(
  normalizeOptionalText,
  z.string().email('Invalid email address').max(254).nullable().optional(),
);

export const optionalPhoneSchema = z.preprocess(
  normalizeOptionalText,
  z
    .string()
    .max(30)
    .refine(
      (value) => value.replace(/\D/g, '').length >= 7,
      'Phone number must include at least 7 digits',
    )
    .nullable()
    .optional(),
);

export const optionalPasscodeSchema = z.preprocess(
  normalizeOptionalText,
  z
    .string()
    .min(4, 'Passcode must be at least 4 characters')
    .max(64, 'Passcode must be at most 64 characters')
    .nullable()
    .optional(),
);

export const createDrawSchema = z.object({
  name: z.string().trim().min(1, 'Draw name is required').max(80),
  budget: optionalTrimmedString(40),
  eventDate: isoDateSchema,
  notes: optionalTrimmedString(1000),
  passcode: optionalPasscodeSchema,
});
export type CreateDrawInput = z.infer<typeof createDrawSchema>;

export const updateDrawSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  budget: optionalTrimmedString(40),
  eventDate: isoDateSchema,
  notes: optionalTrimmedString(1000),
});
export type UpdateDrawInput = z.infer<typeof updateDrawSchema>;

export const unlockDrawSchema = z.object({
  passcode: z.string().min(1, 'Passcode is required').max(64),
});
export type UnlockDrawInput = z.infer<typeof unlockDrawSchema>;

export const createParticipantSchema = z.object({
  name: z.string().trim().min(1, 'Participant name is required').max(80),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
});
export type CreateParticipantInput = z.infer<typeof createParticipantSchema>;

export const updateParticipantSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
});
export type UpdateParticipantInput = z.infer<typeof updateParticipantSchema>;

export const wishlistItemInputSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  title: z.string().trim().min(1, 'Item title is required').max(120),
  url: optionalSafeHttpUrlSchema,
  priceHint: optionalTrimmedString(40),
  notes: optionalTrimmedString(500),
});
export type WishlistItemInput = z.infer<typeof wishlistItemInputSchema>;

export const saveWishlistSchema = z.object({
  items: z.array(wishlistItemInputSchema).max(MAX_WISHLIST_ITEMS),
  notifySanta: z.boolean().default(true),
  locale: z.enum(['en', 'es']).optional(),
});
export type SaveWishlistInput = z.infer<typeof saveWishlistSchema>;

export const emergencyRevealSchema = z.object({
  confirmationPhrase: z.literal(EMERGENCY_REVEAL_PHRASE),
});

export const resetDrawSchema = z.object({
  confirmationPhrase: z.literal(RESET_DRAW_PHRASE),
});

export const pushSubscriptionSchema = z.object({
  endpoint: safeHttpUrlSchema,
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const createExclusionSchema = z
  .object({
    participantId: z.string().min(1, 'Select a participant'),
    excludedParticipantId: z.string().min(1, 'Select who they cannot draw'),
    mutual: z.boolean().default(true),
  })
  .refine((data) => data.participantId !== data.excludedParticipantId, {
    message: 'A participant is already excluded from drawing themselves',
  });
export type CreateExclusionInput = z.infer<typeof createExclusionSchema>;

export const QA_SENDER_ROLES = ['santa', 'recipient'] as const;
export type QaSenderRole = (typeof QA_SENDER_ROLES)[number];

export const createQaMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(500),
  locale: z.enum(['en', 'es']).optional(),
});
export type CreateQaMessageInput = z.infer<typeof createQaMessageSchema>;
