import { jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import type { IssueSource, PageResult, ScanSummary } from '@ally/core';

export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  apiKeyHash: text('api_key_hash').notNull().unique(),
  ingestKeyHash: text('ingest_key_hash').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const scans = pgTable('scans', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  surface: text('surface').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  finishedAt: timestamp('finished_at', { withTimezone: true }).notNull(),
  pages: jsonb('pages').$type<PageResult[]>().notNull(),
  summary: jsonb('summary').$type<ScanSummary>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const issues = pgTable(
  'issues',
  {
    scanId: text('scan_id')
      .notNull()
      .references(() => scans.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    projectId: text('project_id').notNull(),
    ruleId: text('rule_id').notNull(),
    wcag: jsonb('wcag').$type<string[]>().notNull(),
    level: text('level').notNull(),
    impact: text('impact').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    helpUrl: text('help_url').notNull(),
    selector: text('selector').notNull(),
    html: text('html').notNull(),
    failureSummary: text('failure_summary').notNull(),
    surface: text('surface').notNull(),
    pageUrl: text('page_url').notNull(),
    fingerprint: text('fingerprint').notNull(),
    status: text('status').notNull(),
    source: jsonb('source').$type<IssueSource | null>(),
  },
  (t) => [primaryKey({ columns: [t.scanId, t.id] })],
);

export const issueHistory = pgTable(
  'issue_history',
  {
    scanId: text('scan_id').notNull(),
    fingerprint: text('fingerprint').notNull(),
    ruleId: text('rule_id').notNull(),
    pageUrl: text('page_url').notNull(),
    status: text('status').notNull(),
  },
  (t) => [primaryKey({ columns: [t.scanId, t.fingerprint] })],
);

export const manualChecks = pgTable(
  'manual_checks',
  {
    scanId: text('scan_id').notNull(),
    criterion: text('criterion').notNull(),
    name: text('name').notNull(),
    level: text('level').notNull(),
    prompt: text('prompt').notNull(),
    status: text('status').notNull(),
    notes: text('notes'),
    reviewer: text('reviewer'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.scanId, t.criterion] })],
);
