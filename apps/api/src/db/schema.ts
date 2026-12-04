import { relations } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const draws = sqliteTable(
  'draws',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    budget: text('budget'),
    eventDate: text('event_date'),
    notes: text('notes'),
    adminTokenHash: text('admin_token_hash').notNull().unique(),
    adminPasscodeHash: text('admin_passcode_hash'),
    status: text('status', { enum: ['draft', 'drawn'] })
      .notNull()
      .default('draft'),
    drawnAt: integer('drawn_at'),
    emergencyRevealedAt: integer('emergency_revealed_at'),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('idx_draws_expires_at').on(table.expiresAt)],
);

export const participants = sqliteTable(
  'participants',
  {
    id: text('id').primaryKey(),
    drawId: text('draw_id')
      .notNull()
      .references(() => draws.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    inviteToken: text('invite_token').notNull().unique(),
    assignedToId: text('assigned_to_id').references(
      (): AnySQLiteColumn => participants.id,
      { onDelete: 'set null' },
    ),
    viewedAt: integer('viewed_at'),
    wishlistUpdatedAt: integer('wishlist_updated_at'),
    lastNotifiedGiverAt: integer('last_notified_giver_at'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_participants_draw_id').on(table.drawId),
    index('idx_participants_assigned_to_id').on(table.assignedToId),
  ],
);

export const wishlistItems = sqliteTable(
  'wishlist_items',
  {
    id: text('id').primaryKey(),
    participantId: text('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    url: text('url'),
    priceHint: text('price_hint'),
    notes: text('notes'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('idx_wishlist_items_participant_id').on(table.participantId)],
);

export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    id: text('id').primaryKey(),
    participantId: text('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_push_subscriptions_participant_endpoint').on(
      table.participantId,
      table.endpoint,
    ),
  ],
);

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const exclusions = sqliteTable(
  'exclusions',
  {
    id: text('id').primaryKey(),
    drawId: text('draw_id')
      .notNull()
      .references(() => draws.id, { onDelete: 'cascade' }),
    participantId: text('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    excludedParticipantId: text('excluded_participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_exclusions_draw_id').on(table.drawId),
    uniqueIndex('uq_exclusions_draw_pair').on(
      table.drawId,
      table.participantId,
      table.excludedParticipantId,
    ),
  ],
);

export const qaMessages = sqliteTable(
  'qa_messages',
  {
    id: text('id').primaryKey(),
    drawId: text('draw_id')
      .notNull()
      .references(() => draws.id, { onDelete: 'cascade' }),
    recipientId: text('recipient_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    senderRole: text('sender_role', { enum: ['santa', 'recipient'] }).notNull(),
    body: text('body').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_qa_messages_draw_recipient').on(
      table.drawId,
      table.recipientId,
      table.createdAt,
    ),
  ],
);

export const drawsRelations = relations(draws, ({ many }) => ({
  participants: many(participants),
}));

export const participantsRelations = relations(participants, ({ one, many }) => ({
  draw: one(draws, {
    fields: [participants.drawId],
    references: [draws.id],
  }),
  assignedTo: one(participants, {
    fields: [participants.assignedToId],
    references: [participants.id],
    relationName: 'assignment',
  }),
  wishlistItems: many(wishlistItems),
  pushSubscriptions: many(pushSubscriptions),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  participant: one(participants, {
    fields: [wishlistItems.participantId],
    references: [participants.id],
  }),
}));

export const pushSubscriptionsRelations = relations(
  pushSubscriptions,
  ({ one }) => ({
    participant: one(participants, {
      fields: [pushSubscriptions.participantId],
      references: [participants.id],
    }),
  }),
);

export type DrawRow = typeof draws.$inferSelect;
export type NewDrawRow = typeof draws.$inferInsert;
export type ParticipantRow = typeof participants.$inferSelect;
export type NewParticipantRow = typeof participants.$inferInsert;
export type WishlistItemRow = typeof wishlistItems.$inferSelect;
export type NewWishlistItemRow = typeof wishlistItems.$inferInsert;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type NewPushSubscriptionRow = typeof pushSubscriptions.$inferInsert;
export type AppSettingRow = typeof appSettings.$inferSelect;
export type ExclusionRow = typeof exclusions.$inferSelect;
export type NewExclusionRow = typeof exclusions.$inferInsert;
export type QaMessageRow = typeof qaMessages.$inferSelect;
export type NewQaMessageRow = typeof qaMessages.$inferInsert;
