import { createHash, randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { desc, eq } from 'drizzle-orm';
import {
  summarize,
  type Issue,
  type ManualCheck,
  type PageResult,
  type ScanResult,
  type Surface,
} from '@ally/core';
import { renderHtmlReport } from '@ally/core/report/html';
import type { Db } from './db/client.js';
import {
  issueHistory,
  issues as issuesTable,
  manualChecks as manualChecksTable,
  projects,
  scans,
} from './db/schema.js';
import { projectInputSchema, scanInputSchema } from './validation.js';

export interface AppDeps {
  db: Db;
}

function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function toIso(value: Date | string): string {
  return new Date(value).toISOString();
}

export function buildApp({ db }: AppDeps): FastifyInstance {
  const app = Fastify({ bodyLimit: 5 * 1024 * 1024, logger: false });

  async function requireProject(req: FastifyRequest, reply: FastifyReply) {
    const key = req.headers['x-api-key'];
    if (typeof key !== 'string' || key.length === 0) {
      await reply.code(401).send({ error: 'Missing x-api-key header' });
      return null;
    }
    const project = (
      await db.select().from(projects).where(eq(projects.apiKeyHash, hashKey(key))).limit(1)
    )[0];
    if (!project) {
      await reply.code(401).send({ error: 'Invalid API key' });
      return null;
    }
    return project;
  }

  async function loadScan(scanId: string) {
    const scan = (await db.select().from(scans).where(eq(scans.id, scanId)).limit(1))[0];
    if (!scan) return null;
    const issueRows = await db.select().from(issuesTable).where(eq(issuesTable.scanId, scanId));
    const checkRows = await db
      .select()
      .from(manualChecksTable)
      .where(eq(manualChecksTable.scanId, scanId));
    const histRows = await db.select().from(issueHistory).where(eq(issueHistory.scanId, scanId));
    return { scan, issueRows, checkRows, histRows };
  }

  function toIssue(row: typeof issuesTable.$inferSelect): Issue {
    return {
      id: row.id,
      scanId: row.scanId,
      projectId: row.projectId,
      ruleId: row.ruleId,
      wcag: row.wcag,
      level: row.level as Issue['level'],
      impact: row.impact as Issue['impact'],
      title: row.title,
      description: row.description,
      helpUrl: row.helpUrl,
      selector: row.selector,
      html: row.html,
      failureSummary: row.failureSummary,
      surface: row.surface as Surface,
      pageUrl: row.pageUrl,
      fingerprint: row.fingerprint,
      status: row.status as Issue['status'],
    };
  }

  function toManualCheck(row: typeof manualChecksTable.$inferSelect): ManualCheck {
    return {
      criterion: row.criterion,
      name: row.name,
      level: row.level as ManualCheck['level'],
      prompt: row.prompt,
      status: row.status as ManualCheck['status'],
    };
  }

  function toScanResult(data: NonNullable<Awaited<ReturnType<typeof loadScan>>>): ScanResult {
    return {
      scanId: data.scan.id,
      projectId: data.scan.projectId,
      surface: data.scan.surface as Surface,
      startedAt: toIso(data.scan.startedAt),
      finishedAt: toIso(data.scan.finishedAt),
      pages: data.scan.pages,
      issues: data.issueRows.map(toIssue),
      manualChecks: data.checkRows.map(toManualCheck),
      summary: data.scan.summary,
    };
  }

  app.get('/health', async () => ({ ok: true }));

  app.post('/projects', async (req, reply) => {
    const parsed = projectInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid body', issues: parsed.error.issues });
    }
    const id = `proj_${randomBytes(8).toString('hex')}`;
    const apiKey = `ally_${randomBytes(24).toString('hex')}`;
    const [project] = await db
      .insert(projects)
      .values({ id, name: parsed.data.name, apiKeyHash: hashKey(apiKey) })
      .returning();
    return reply.code(201).send({
      project: { id: project!.id, name: project!.name, createdAt: project!.createdAt },
      apiKey,
    });
  });

  app.get('/me', async (req, reply) => {
    const project = await requireProject(req, reply);
    if (!project) return;
    return { id: project.id, name: project.name };
  });

  app.post('/scans', async (req, reply) => {
    const project = await requireProject(req, reply);
    if (!project) return;

    const parsed = scanInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid scan payload', issues: parsed.error.issues });
    }
    const input = parsed.data;

    const seenIds = new Set<string>();
    for (const issue of input.issues) {
      if (seenIds.has(issue.id)) {
        return reply.code(400).send({ error: `Duplicate issue id "${issue.id}"` });
      }
      seenIds.add(issue.id);
    }

    const existing = await db
      .select({ id: scans.id })
      .from(scans)
      .where(eq(scans.id, input.scanId))
      .limit(1);
    if (existing.length > 0) {
      return reply.code(409).send({ error: 'Scan already exists' });
    }

    const prevScan = (
      await db
        .select()
        .from(scans)
        .where(eq(scans.projectId, project.id))
        .orderBy(desc(scans.finishedAt))
        .limit(1)
    )[0];
    const prevRows = prevScan
      ? await db
          .select({
            fingerprint: issuesTable.fingerprint,
            ruleId: issuesTable.ruleId,
            pageUrl: issuesTable.pageUrl,
          })
          .from(issuesTable)
          .where(eq(issuesTable.scanId, prevScan.id))
      : [];
    const prevByFp = new Map(prevRows.map((r) => [r.fingerprint, r]));

    const normalizedIssues: Issue[] = input.issues.map((issue) => ({
      ...issue,
      scanId: input.scanId,
      projectId: project.id,
      surface: input.surface,
    }));
    const manual: ManualCheck[] = input.manualChecks.map((check) => ({
      criterion: check.criterion,
      name: check.name,
      level: check.level,
      prompt: check.prompt,
      status: check.status,
      notes: check.notes,
    }));
    const pages: PageResult[] = input.pages;
    const summary = summarize(normalizedIssues, manual);

    const currentByFp = new Map<string, { ruleId: string; pageUrl: string }>();
    for (const issue of normalizedIssues) {
      if (!currentByFp.has(issue.fingerprint)) {
        currentByFp.set(issue.fingerprint, { ruleId: issue.ruleId, pageUrl: issue.pageUrl });
      }
    }

    const historyRows: (typeof issueHistory.$inferInsert)[] = [];
    let historyNew = 0;
    let historyPersistent = 0;
    let historyFixed = 0;
    for (const [fingerprint, info] of currentByFp) {
      const persistent = prevByFp.has(fingerprint);
      if (persistent) historyPersistent += 1;
      else historyNew += 1;
      historyRows.push({
        scanId: input.scanId,
        fingerprint,
        ruleId: info.ruleId,
        pageUrl: info.pageUrl,
        status: persistent ? 'persistent' : 'new',
      });
    }
    for (const [fingerprint, info] of prevByFp) {
      if (!currentByFp.has(fingerprint)) {
        historyFixed += 1;
        historyRows.push({
          scanId: input.scanId,
          fingerprint,
          ruleId: info.ruleId,
          pageUrl: info.pageUrl,
          status: 'fixed',
        });
      }
    }

    await db.transaction(async (tx) => {
      await tx.insert(scans).values({
        id: input.scanId,
        projectId: project.id,
        surface: input.surface,
        startedAt: new Date(input.startedAt),
        finishedAt: new Date(input.finishedAt),
        pages,
        summary,
      });
      if (normalizedIssues.length > 0) {
        await tx.insert(issuesTable).values(
          normalizedIssues.map((issue) => ({
            scanId: input.scanId,
            id: issue.id,
            projectId: project.id,
            ruleId: issue.ruleId,
            wcag: issue.wcag,
            level: issue.level,
            impact: issue.impact,
            title: issue.title,
            description: issue.description,
            helpUrl: issue.helpUrl,
            selector: issue.selector,
            html: issue.html,
            failureSummary: issue.failureSummary,
            surface: issue.surface,
            pageUrl: issue.pageUrl,
            fingerprint: issue.fingerprint,
            status: issue.status,
          })),
        );
      }
      if (historyRows.length > 0) {
        await tx.insert(issueHistory).values(historyRows);
      }
      if (manual.length > 0) {
        await tx.insert(manualChecksTable).values(
          manual.map((check) => ({
            scanId: input.scanId,
            criterion: check.criterion,
            name: check.name,
            level: check.level,
            prompt: check.prompt,
            status: check.status,
          })),
        );
      }
    });

    return reply.code(201).send({
      scanId: input.scanId,
      projectId: project.id,
      summary,
      history: { new: historyNew, persistent: historyPersistent, fixed: historyFixed },
    });
  });

  app.get('/projects/:id/scans', async (req, reply) => {
    const project = await requireProject(req, reply);
    if (!project) return;
    const { id } = req.params as { id: string };
    if (id !== project.id) return reply.code(403).send({ error: 'Forbidden' });

    const rows = await db
      .select({
        id: scans.id,
        surface: scans.surface,
        startedAt: scans.startedAt,
        finishedAt: scans.finishedAt,
        summary: scans.summary,
      })
      .from(scans)
      .where(eq(scans.projectId, project.id))
      .orderBy(desc(scans.finishedAt));

    return rows.map((row) => ({
      scanId: row.id,
      surface: row.surface,
      startedAt: toIso(row.startedAt),
      finishedAt: toIso(row.finishedAt),
      summary: row.summary,
    }));
  });

  app.get('/scans/:id', async (req, reply) => {
    const project = await requireProject(req, reply);
    if (!project) return;
    const { id } = req.params as { id: string };
    const data = await loadScan(id);
    if (!data) return reply.code(404).send({ error: 'Scan not found' });
    if (data.scan.projectId !== project.id) return reply.code(403).send({ error: 'Forbidden' });

    return {
      scan: {
        scanId: data.scan.id,
        projectId: data.scan.projectId,
        surface: data.scan.surface,
        startedAt: toIso(data.scan.startedAt),
        finishedAt: toIso(data.scan.finishedAt),
        pages: data.scan.pages,
        summary: data.scan.summary,
      },
      issues: data.issueRows.map(toIssue),
      manualChecks: data.checkRows.map(toManualCheck),
      history: data.histRows.map((row) => ({
        fingerprint: row.fingerprint,
        ruleId: row.ruleId,
        pageUrl: row.pageUrl,
        status: row.status,
      })),
    };
  });

  app.get('/scans/:id/report', async (req, reply) => {
    const project = await requireProject(req, reply);
    if (!project) return;
    const { id } = req.params as { id: string };
    const data = await loadScan(id);
    if (!data) return reply.code(404).send({ error: 'Scan not found' });
    if (data.scan.projectId !== project.id) return reply.code(403).send({ error: 'Forbidden' });

    const html = renderHtmlReport(toScanResult(data));
    return reply.type('text/html; charset=utf-8').send(html);
  });

  return app;
}
