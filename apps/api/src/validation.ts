import { z } from 'zod';

const safeText = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replaceAll('\u0000', ''));

const annotationText = (max: number) =>
  z
    .string()
    .transform((value) => value.replaceAll('\u0000', '').trim())
    .pipe(z.string().max(max));

const isoDate = safeText(40).refine((value) => !Number.isNaN(Date.parse(value)), {
  message: 'Invalid ISO date',
});

export const surfaceSchema = z.enum(['sdk', 'cli', 'extension', 'crawler']);
export const impactSchema = z.enum(['critical', 'serious', 'moderate', 'minor']);
export const levelSchema = z.enum(['A', 'AA', 'AAA', 'unknown']);

export const sourceSchema = z.object({
  file: safeText(500).pipe(z.string().min(1)),
  line: z.number().int().positive(),
  column: z.number().int().positive().optional(),
});

export const issueSchema = z.object({
  id: safeText(200).pipe(z.string().min(1)),
  scanId: safeText(200).pipe(z.string().min(1)),
  projectId: safeText(200).optional(),
  ruleId: safeText(200).pipe(z.string().min(1)),
  wcag: z.array(safeText(20)).max(20),
  level: levelSchema,
  impact: impactSchema,
  title: safeText(1000),
  description: safeText(5000),
  helpUrl: safeText(2000),
  selector: safeText(2000),
  html: safeText(20000),
  failureSummary: safeText(5000),
  surface: surfaceSchema,
  pageUrl: safeText(2000),
  fingerprint: safeText(200).pipe(z.string().min(1)),
  status: z.enum(['open', 'fixed', 'ignored', 'manual-required']),
  source: sourceSchema.optional(),
});

export const manualCheckSchema = z.object({
  criterion: safeText(20).pipe(z.string().min(1)),
  name: safeText(500),
  level: levelSchema,
  prompt: safeText(2000),
  status: z.enum(['manual-required', 'pass', 'fail']),
  notes: safeText(5000).optional(),
});

export const manualCheckUpdateSchema = z.object({
  status: z.enum(['manual-required', 'pass', 'fail']),
  notes: annotationText(5000).optional(),
  reviewer: annotationText(200).optional(),
});

export const pageSchema = z.object({
  url: safeText(2000),
  issues: z.number().int().nonnegative(),
  scannedAt: isoDate,
});

export const scanInputSchema = z.object({
  scanId: safeText(200).pipe(z.string().min(1)),
  projectId: safeText(200).optional(),
  surface: surfaceSchema,
  startedAt: isoDate,
  finishedAt: isoDate,
  pages: z.array(pageSchema).max(5000),
  issues: z.array(issueSchema).max(20000),
  manualChecks: z.array(manualCheckSchema).max(500).default([]),
});

export const projectInputSchema = z.object({
  name: safeText(200).pipe(z.string().min(1)),
});

export type ScanInput = z.infer<typeof scanInputSchema>;
