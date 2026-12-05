import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import {
  deleteActiveCvDocument,
  getActiveCvDocument,
  getActiveCvMeta,
  getDailyVisitorStats,
  getPortfolioProfileRecord,
  getRecentMetricSnapshots,
  recordDailyVisitorHit,
  recordMetricSnapshot,
  saveActiveCvDocument,
  savePortfolioProfileRecord,
} from './src/db/portfolio.ts';
import type { PersistedMetricSnapshot, VisitorStatsSummary } from './src/db/portfolio.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  type AuthRequest,
  extractBearerToken,
  isAuthorizedOwner,
  requireAuth,
  requireOwner,
} from './src/middleware/auth.ts';
import {
  MAX_CV_PDF_BYTES,
  PORTFOLIO_PROFILE,
  isPdfMagicHeader,
  isSafeHttpUrl,
  normalizeLinkedinUrl,
  parseGithubRepoInput,
  validateIntroFields,
  validatePdfFileMeta,
} from './src/utils/cvProfile.ts';
import type {
  CuratedGithubRepo,
  CvProfileState,
} from './src/utils/cvProfile.ts';
import {
  buildObservabilitySnapshot,
  computeDailyVisitorHash,
  formatPrometheusMetrics,
  getRuntimeSummary,
  getUtcDayKey,
  isLikelyHumanUserAgent,
  recordCvPdfView,
  recordHttpMetric,
  updateVisitorMetricCache,
} from './src/utils/observability.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST?.trim();
const SNAPSHOT_INTERVAL_MS = 15_000;
const VISITOR_STATS_TTL_MS = 15_000;

let lastSnapshotPersistMs = 0;
let snapshotPersistInFlight = false;
let lastVisitorRefreshMs = 0;
let activeVisitorDay = '';
let activeVisitorSalt = crypto.randomBytes(24).toString('hex');
const seenVisitorHashesToday = new Set<string>();

function trackDailyVisitorFromRequest(req: Request): void {
  const userAgent = req.get('user-agent') || '';
  if (!isLikelyHumanUserAgent(userAgent)) {
    return;
  }

  const dayKey = getUtcDayKey();
  if (activeVisitorDay !== dayKey) {
    activeVisitorDay = dayKey;
    activeVisitorSalt = crypto.randomBytes(24).toString('hex');
    seenVisitorHashesToday.clear();
  }

  const forwardedFor = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  const ip = (rawForwarded?.split(',')[0] || req.socket.remoteAddress || 'unknown').trim();
  const visitorHash = computeDailyVisitorHash({
    dayKey,
    ip,
    userAgent,
    salt: activeVisitorSalt,
  });

  if (seenVisitorHashesToday.has(visitorHash)) {
    return;
  }
  if (seenVisitorHashesToday.size < 10_000) {
    seenVisitorHashesToday.add(visitorHash);
  }

  recordDailyVisitorHit(dayKey, visitorHash).catch(() => {
    seenVisitorHashesToday.delete(visitorHash);
  });
}

function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'cv.pdf').replace(/[^A-Za-z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '');
  const withName = trimmed || 'cv.pdf';
  return withName.toLowerCase().endsWith('.pdf') ? withName : `${withName}.pdf`;
}

function normalizeRouteLabel(rawPath: string): string {
  if (rawPath === '/metrics') return '/metrics';
  if (rawPath.startsWith('/api/profile')) return '/api/profile';
  if (rawPath.startsWith('/api/cv.pdf')) return '/api/cv.pdf';
  if (rawPath.startsWith('/api/cv')) return '/api/cv';
  if (rawPath.startsWith('/api/observability')) return '/api/observability';
  if (rawPath.startsWith('/api/auth/status')) return '/api/auth/status';
  if (rawPath.startsWith('/api/health')) return '/api/health';
  if (rawPath.startsWith('/api/')) return '/api/other';
  if (rawPath.startsWith('/assets/') || rawPath.startsWith('/src/')) return '/assets';
  return '/';
}

function maybePersistRuntimeSnapshot(): void {
  const now = Date.now();
  if (snapshotPersistInFlight || now - lastSnapshotPersistMs < SNAPSHOT_INTERVAL_MS) {
    return;
  }
  lastSnapshotPersistMs = now;
  snapshotPersistInFlight = true;

  const summary = getRuntimeSummary();
  recordMetricSnapshot({
    cpuPercent: Math.round(summary.cpuPercent),
    memoryUsedMb: Math.round(summary.memoryUsedMb),
    memoryTotalMb: Math.round(summary.memoryTotalMb),
    httpRequestsTotal: summary.httpRequestsTotal,
    httpErrorsTotal: summary.httpErrorsTotal,
    avgLatencyMs: Math.round(summary.avgLatencyMs),
    uptimeSeconds: Math.round(summary.uptimeSeconds),
  })
    .catch(() => {
      // Metric persistence is non-fatal when DB is cold or unavailable
    })
    .finally(() => {
      snapshotPersistInFlight = false;
    });
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.use((req, res, next) => {
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const route = normalizeRouteLabel(req.path || '/');
      if (route !== '/assets') {
        recordHttpMetric({
          method: req.method,
          route,
          statusCode: res.statusCode,
          durationMs,
        });
      }
    });
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/metrics', async (_req, res) => {
    maybePersistRuntimeSnapshot();
    const now = Date.now();
    if (now - lastVisitorRefreshMs >= VISITOR_STATS_TTL_MS) {
      lastVisitorRefreshMs = now;
      try {
        const stats = await getDailyVisitorStats(7);
        updateVisitorMetricCache(stats);
      } catch {
        // Keep last cached visitor counters if DB is unavailable
      }
    }
    res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(formatPrometheusMetrics());
  });

  app.get('/api/observability', async (_req, res) => {
    maybePersistRuntimeSnapshot();
    const [historyResult, visitorsResult] = await Promise.allSettled([
      getRecentMetricSnapshots(24),
      getDailyVisitorStats(7),
    ]);

    const history: PersistedMetricSnapshot[] =
      historyResult.status === 'fulfilled' ? historyResult.value : [];
    const visitorStats: VisitorStatsSummary | undefined =
      visitorsResult.status === 'fulfilled' ? visitorsResult.value : undefined;
    if (visitorStats) {
      lastVisitorRefreshMs = Date.now();
    }

    const snapshot = await buildObservabilitySnapshot(history, visitorStats);
    res.json(snapshot);
  });

  app.get('/api/profile', async (req, res) => {
    trackDailyVisitorFromRequest(req);
    try {
      const [profileRecord, pdfMeta] = await Promise.all([
        getPortfolioProfileRecord(),
        getActiveCvMeta(),
      ]);
      res.json({
        profile: profileRecord.profile,
        pdfMeta,
      });
    } catch {
      res.json({
        profile: PORTFOLIO_PROFILE,
        pdfMeta: null,
      });
    }
  });

  app.get('/api/cv.pdf', async (_req, res) => {
    try {
      const document = await getActiveCvDocument();
      if (!document || document.buffer.length <= 0) {
        res.status(404).json({ error: 'No CV PDF has been published yet.' });
        return;
      }

      recordCvPdfView();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${document.meta.fileName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(document.buffer);
    } catch {
      res.status(503).json({ error: 'Unable to retrieve the published CV PDF right now.' });
    }
  });

  app.get('/api/auth/status', async (req: Request, res: Response) => {
    let ownerClaimed = false;
    try {
      const record = await getPortfolioProfileRecord();
      ownerClaimed = Boolean(record.ownerUid);
    } catch {
      ownerClaimed = false;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.json({
        authenticated: false,
        isOwner: false,
        email: null,
        ownerClaimed,
      });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const isOwner = await isAuthorizedOwner(decoded);
      res.json({
        authenticated: true,
        isOwner,
        email: decoded.email ?? null,
        ownerClaimed,
      });
    } catch {
      res.json({
        authenticated: false,
        isOwner: false,
        email: null,
        ownerClaimed,
      });
    }
  });

  app.put('/api/profile', requireAuth, requireOwner, async (req: AuthRequest, res: Response) => {
    const body = req.body as Partial<CvProfileState>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Profile payload is required.' });
      return;
    }

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const headline = typeof body.headline === 'string' ? body.headline.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const availability =
      typeof body.availability === 'string' ? body.availability.trim() : '';
    const introBio = typeof body.introBio === 'string' ? body.introBio.trim() : '';

    const introValidation = validateIntroFields({ fullName, headline, introBio });
    if (!introValidation.valid) {
      const firstError =
        introValidation.errors.fullName ||
        introValidation.errors.headline ||
        introValidation.errors.introBio ||
        'Invalid profile introduction fields.';
      res.status(400).json({ error: firstError });
      return;
    }

    const linkedinCheck = normalizeLinkedinUrl(
      typeof body.linkedinUrl === 'string' ? body.linkedinUrl : ''
    );
    if (!linkedinCheck.valid || !linkedinCheck.url) {
      res.status(400).json({ error: linkedinCheck.error || 'Invalid LinkedIn URL.' });
      return;
    }

    if (!Array.isArray(body.repos)) {
      res.status(400).json({ error: 'Repositories list must be an array.' });
      return;
    }

    const validatedRepos: CuratedGithubRepo[] = [];
    for (let index = 0; index < Math.min(body.repos.length, 12); index += 1) {
      const item = body.repos[index];
      if (!item || typeof item !== 'object') {
        res.status(400).json({ error: 'Invalid repository entry.' });
        return;
      }
      const parsed = parseGithubRepoInput({
        repoOrUrl: typeof item.url === 'string' && item.url ? item.url : String(item.label || ''),
        description: typeof item.description === 'string' ? item.description : '',
      });
      if (!parsed.valid || !parsed.repo) {
        if (
          typeof item.label === 'string' &&
          item.label.trim() &&
          typeof item.url === 'string' &&
          isSafeHttpUrl(item.url)
        ) {
          validatedRepos.push({
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim().slice(0, 80)
                : `repo-${index + 1}`,
            label: item.label.trim().slice(0, 120),
            url: item.url.trim(),
            description:
              typeof item.description === 'string' && item.description.trim()
                ? item.description.trim().slice(0, 280)
                : 'Selected GitHub repository',
          });
          continue;
        }
        res.status(400).json({ error: parsed.error || 'Invalid repository URL.' });
        return;
      }

      validatedRepos.push({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 80)
            : `repo-${crypto.randomUUID().slice(0, 8)}`,
        label: parsed.repo.label,
        url: parsed.repo.url,
        description: parsed.repo.description,
      });
    }

    const updated: CvProfileState = {
      fullName: fullName.slice(0, 120),
      headline: headline.slice(0, 160),
      location: (location || PORTFOLIO_PROFILE.location).slice(0, 120),
      availability: (availability || PORTFOLIO_PROFILE.availability).slice(0, 120),
      introBio: introBio.slice(0, 1200),
      linkedinUrl: linkedinCheck.url,
      repos: validatedRepos,
    };

    try {
      const saved = await savePortfolioProfileRecord(req.user!.uid, updated);
      res.json({ profile: saved });
    } catch {
      res.status(500).json({ error: 'Unable to save profile updates.' });
    }
  });

  app.post('/api/cv', requireAuth, requireOwner, async (req: AuthRequest, res: Response) => {
    const body = req.body as {
      fileName?: unknown;
      contentType?: unknown;
      size?: unknown;
      dataBase64?: unknown;
    };

    const fileName = sanitizeFilename(typeof body?.fileName === 'string' ? body.fileName : '');
    const contentType =
      typeof body?.contentType === 'string' ? body.contentType : 'application/pdf';
    const declaredSize = typeof body?.size === 'number' ? body.size : 0;

    const metaCheck = validatePdfFileMeta({
      name: fileName,
      type: contentType,
      size: declaredSize,
    });
    if (!metaCheck.valid) {
      res.status(400).json({ error: metaCheck.error || 'Invalid PDF file metadata.' });
      return;
    }

    if (typeof body?.dataBase64 !== 'string' || !body.dataBase64.trim()) {
      res.status(400).json({ error: 'PDF content is required.' });
      return;
    }

    const cleanedBase64 = body.dataBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
    const buffer = Buffer.from(cleanedBase64, 'base64');

    if (buffer.length <= 0 || buffer.length > MAX_CV_PDF_BYTES) {
      res.status(400).json({ error: 'PDF size exceeds the 3.50 MB upload limit.' });
      return;
    }

    if (!isPdfMagicHeader(new Uint8Array(buffer.subarray(0, 8)))) {
      res.status(400).json({
        error: 'Uploaded file is not a valid PDF document (missing %PDF- signature).',
      });
      return;
    }

    try {
      const pdfMeta = await saveActiveCvDocument({
        ownerUid: req.user!.uid,
        fileName,
        sizeBytes: buffer.length,
        contentBase64: cleanedBase64,
      });
      res.status(201).json({ pdfMeta });
    } catch {
      res.status(500).json({ error: 'Unable to save CV PDF document.' });
    }
  });

  app.delete('/api/cv', requireAuth, requireOwner, async (_req: AuthRequest, res: Response) => {
    try {
      await deleteActiveCvDocument();
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to remove CV PDF document.' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtml);
    });
  }

  const onListening = () => {
    console.log(`Portfolio server running on http://localhost:${PORT}`);
  };

  if (HOST) {
    httpServer.listen(PORT, HOST, onListening);
  } else {
    httpServer.listen(PORT, onListening);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});