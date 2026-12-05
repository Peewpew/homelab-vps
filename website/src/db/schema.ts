import { integer, pgTable, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const portfolioProfiles = pgTable('portfolio_profiles', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  ownerUid: text('owner_uid').notNull(),
  fullName: text('full_name').notNull(),
  headline: text('headline').notNull(),
  location: text('location').notNull(),
  availability: text('availability').notNull(),
  introBio: text('intro_bio').notNull(),
  linkedinUrl: text('linkedin_url').notNull(),
  reposJson: text('repos_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cvDocuments = pgTable('cv_documents', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  ownerUid: text('owner_uid').notNull(),
  fileName: text('file_name').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  contentBase64: text('content_base64').notNull(),
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

export const metricSnapshots = pgTable('metric_snapshots', {
  id: serial('id').primaryKey(),
  cpuPercent: integer('cpu_percent').notNull(),
  memoryUsedMb: integer('memory_used_mb').notNull(),
  memoryTotalMb: integer('memory_total_mb').notNull(),
  httpRequestsTotal: integer('http_requests_total').notNull(),
  httpErrorsTotal: integer('http_errors_total').notNull(),
  avgLatencyMs: integer('avg_latency_ms').notNull(),
  uptimeSeconds: integer('uptime_seconds').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const dailyVisitors = pgTable(
  'daily_visitors',
  {
    id: serial('id').primaryKey(),
    dayKey: text('day_key').notNull(),
    visitorHash: text('visitor_hash').notNull(),
    firstSeenAt: timestamp('first_seen_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('daily_visitors_day_hash_idx').on(table.dayKey, table.visitorHash)]
);
