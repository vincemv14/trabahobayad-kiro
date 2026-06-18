import {
  pgTable,
  uuid,
  varchar,
  numeric,
  integer,
  timestamp,
  boolean,
  pgEnum,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ─── Enums ───────────────────────────────────────────────────────────────────

export const debtorStatusEnum = pgEnum('debtor_status', [
  'onboarding',
  'active',
  'holiday',
  'completed',
  'inactive',
]);

export const deviceTypeEnum = pgEnum('device_type', [
  'basic_android',
  'smartphone',
  'laptop',
]);

// ─── Tables ──────────────────────────────────────────────────────────────────

export const debtors = pgTable(
  'debtors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phoneNumber: varchar('phone_number', { length: 20 }).notNull().unique(),
    skills: varchar('skills', { length: 50 }).array().notNull(),
    hoursPerDay: integer('hours_per_day').notNull(),
    deviceType: deviceTypeEnum('device_type').notNull(),
    province: varchar('province', { length: 100 }).notNull(),
    debtAmount: numeric('debt_amount', { precision: 12, scale: 2 }).notNull(),
    currentBalance: numeric('current_balance', { precision: 12, scale: 2 }).notNull(),
    creditorName: varchar('creditor_name', { length: 255 }),
    splitRatio: numeric('split_ratio', { precision: 3, scale: 2 }).notNull().default('0.70'),
    withdrawableBalance: numeric('withdrawable_balance', { precision: 12, scale: 2 })
      .notNull()
      .default('0.00'),
    status: debtorStatusEnum('status').notNull().default('onboarding'),
    xenditVaId: varchar('xendit_va_id', { length: 100 }),
    gcashLinked: boolean('gcash_linked').notNull().default(false),
    onboardingStep: integer('onboarding_step').default(0),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('debt_amount_non_negative', sql`${table.debtAmount} >= 0`),
    check('current_balance_non_negative', sql`${table.currentBalance} >= 0`),
    check('withdrawable_balance_non_negative', sql`${table.withdrawableBalance} >= 0`),
    check(
      'split_ratio_range',
      sql`${table.splitRatio} >= 0.50 AND ${table.splitRatio} <= 0.90`
    ),
  ]
);

export const agencies = pgTable('agencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  xenditAccountId: varchar('xendit_account_id', { length: 100 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const splitTransactions = pgTable(
  'split_transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    debtorId: uuid('debtor_id')
      .notNull()
      .references(() => debtors.id),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id),
    grossAmount: numeric('gross_amount', { precision: 12, scale: 2 }).notNull(),
    debtShare: numeric('debt_share', { precision: 12, scale: 2 }).notNull(),
    debtorShare: numeric('debtor_share', { precision: 12, scale: 2 }).notNull(),
    splitRatio: numeric('split_ratio', { precision: 3, scale: 2 }).notNull(),
    debtBalanceBefore: numeric('debt_balance_before', { precision: 12, scale: 2 }).notNull(),
    debtBalanceAfter: numeric('debt_balance_after', { precision: 12, scale: 2 }).notNull(),
    disbursementId: varchar('disbursement_id', { length: 100 }),
    disbursementStatus: varchar('disbursement_status', { length: 20 })
      .notNull()
      .default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'split_tx_ratio_range',
      sql`${table.splitRatio} >= 0.50 AND ${table.splitRatio} <= 0.90`
    ),
    check('gross_amount_positive', sql`${table.grossAmount} > 0`),
    check('debt_share_non_negative', sql`${table.debtShare} >= 0`),
    check('debtor_share_non_negative', sql`${table.debtorShare} >= 0`),
  ]
);

export const gigs = pgTable('gigs', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: varchar('title', { length: 255 }).notNull(),
  description: varchar('description', { length: 1000 }).notNull(),
  requiredSkills: varchar('required_skills', { length: 50 }).array().notNull(),
  requiredDevice: deviceTypeEnum('required_device'),
  province: varchar('province', { length: 100 }),
  payAmount: numeric('pay_amount', { precision: 12, scale: 2 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const collectionHolidays = pgTable('collection_holidays', {
  id: uuid('id').primaryKey().defaultRandom(),
  debtorId: uuid('debtor_id')
    .notNull()
    .references(() => debtors.id)
    .unique(),
  activatedAt: timestamp('activated_at', { withTimezone: true }).notNull(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  expiredByInactivity: boolean('expired_by_inactivity').notNull().default(false),
});

export const smsTriggers = pgTable('sms_triggers', {
  id: uuid('id').primaryKey().defaultRandom(),
  phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
  message: varchar('message', { length: 500 }).notNull(),
  confidence: numeric('confidence', { precision: 5, scale: 2 }).notNull(),
  isTriggered: boolean('is_triggered').notNull().default(false),
  debtorId: uuid('debtor_id').references(() => debtors.id),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  retryCount: integer('retry_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const walletTransactions = pgTable('wallet_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  debtorId: uuid('debtor_id')
    .notNull()
    .references(() => debtors.id),
  type: varchar('type', { length: 20 }).notNull(), // 'earning', 'withdrawal', 'split'
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  debtPortion: numeric('debt_portion', { precision: 12, scale: 2 }),
  debtorPortion: numeric('debtor_portion', { precision: 12, scale: 2 }),
  reference: varchar('reference', { length: 100 }),
  status: varchar('status', { length: 20 }).notNull().default('completed'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
    .notNull()
    .defaultNow(),
});
