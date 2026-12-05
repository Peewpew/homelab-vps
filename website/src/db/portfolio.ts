import { count, desc, eq, gte, lt } from 'drizzle-orm';
import { db } from './index.ts';
import { cvDocuments, dailyVisitors, metricSnapshots, portfolioProfiles } from './schema.ts';
import {
  PORTFOLIO_PROFILE,
  isSafeHttpUrl,
} from '../utils/cvProfile.ts';
import type {
  CuratedGithubRepo,
  CvProfileState,
  UploadedPdfMeta,
} from '../utils/cvProfile.ts';

const PROFILE_SLUG = 'main';
const CV_SLUG = 'active';
const MAX_TRANSIENT_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 500;
const TRANSIENT_PG_CODES = new Set(['57P01', '57P02', '57P03', '08000', '08003', '08006']);

function isTransientConnectionError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === 'object') {
      const record = current as { code?: unknown; message?: unknown; cause?: unknown };
      if (typeof record.code === 'string' && TRANSIENT_PG_CODES.has(record.code)) {
        return true;
      }
      if (typeof record.message === 'string') {
        const msg = record.message.toLowerCase();
        if (
          msg.includes('connection terminated unexpectedly') ||
          msg.includes('econnreset') ||
          msg.includes('epipe') ||
          msg.includes('client has encountered a connection error')
        ) {
          return true;
        }
      }
      current = record.cause;
    } else {
      break;
    }
  }
  return false;
}

async function withTransientDbRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= MAX_TRANSIENT_ATTEMPTS || !isTransientConnectionError(error)) {
        throw error;
      }
      const backoffMs = BASE_RETRY_DELAY_MS * 2 ** (attempt - 1);
      const jitterMs = Math.floor(Math.random() * 200);
      await new Promise((resolve) => setTimeout(resolve, backoffMs + jitterMs));
    }
  }
  throw lastError;
}

export interface StoredPdfDocument {
  meta: UploadedPdfMeta;
  buffer: Buffer;
}

export interface PersistedMetricSnapshot {
  cpuPercent: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  httpRequestsTotal: number;
  httpErrorsTotal: number;
  avgLatencyMs: number;
  uptimeSeconds: number;
  recordedAt: string;
}

function parseReposJson(raw: string): CuratedGithubRepo[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return PORTFOLIO_PROFILE.repos;
    return parsed
      .filter((item): item is CuratedGithubRepo => Boolean(item && typeof item === 'object'))
      .slice(0, 12)
      .flatMap((item, index) => {
        if (
          typeof item.label !== 'string' ||
          typeof item.url !== 'string' ||
          !isSafeHttpUrl(item.url)
        ) {
          return [];
        }
        return [
          {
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
          },
        ];
      });
  } catch {
    return PORTFOLIO_PROFILE.repos;
  }
}

export async function getPortfolioProfileRecord(): Promise<{
  profile: CvProfileState;
  ownerUid: string | null;
}> {
  try {
    const rows = await withTransientDbRetry(() =>
      db
        .select()
        .from(portfolioProfiles)
        .where(eq(portfolioProfiles.slug, PROFILE_SLUG))
        .limit(1)
    );

    const row = rows[0];
    if (!row) {
      return { profile: PORTFOLIO_PROFILE, ownerUid: null };
    }

    return {
      ownerUid: row.ownerUid || null,
      profile: {
        fullName: row.fullName,
        headline: row.headline,
        location: row.location,
        availability: row.availability,
        introBio: row.introBio,
        linkedinUrl: isSafeHttpUrl(row.linkedinUrl)
          ? row.linkedinUrl
          : PORTFOLIO_PROFILE.linkedinUrl,
        repos: parseReposJson(row.reposJson),
      },
    };
  } catch (error) {
    console.error('Database query failed while loading portfolio profile:', error);
    throw new Error('Failed to load portfolio profile.', { cause: error });
  }
}

export async function savePortfolioProfileRecord(
  ownerUid: string,
  profile: CvProfileState
): Promise<CvProfileState> {
  try {
    const reposJson = JSON.stringify(profile.repos);
    await db
      .insert(portfolioProfiles)
      .values({
        slug: PROFILE_SLUG,
        ownerUid,
        fullName: profile.fullName,
        headline: profile.headline,
        location: profile.location,
        availability: profile.availability,
        introBio: profile.introBio,
        linkedinUrl: profile.linkedinUrl,
        reposJson,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: portfolioProfiles.slug,
        set: {
          ownerUid,
          fullName: profile.fullName,
          headline: profile.headline,
          location: profile.location,
          availability: profile.availability,
          introBio: profile.introBio,
          linkedinUrl: profile.linkedinUrl,
          reposJson,
          updatedAt: new Date(),
        },
      });

    return profile;
  } catch (error) {
    console.error('Database mutation failed while saving portfolio profile:', error);
    throw new Error('Failed to save portfolio profile.', { cause: error });
  }
}

export async function getActiveCvMeta(): Promise<UploadedPdfMeta | null> {
  try {
    const rows = await withTransientDbRetry(() =>
      db
        .select({
          fileName: cvDocuments.fileName,
          sizeBytes: cvDocuments.sizeBytes,
          uploadedAt: cvDocuments.uploadedAt,
        })
        .from(cvDocuments)
        .where(eq(cvDocuments.slug, CV_SLUG))
        .limit(1)
    );

    const row = rows[0];
    if (!row) return null;
    return {
      fileName: row.fileName,
      sizeBytes: row.sizeBytes,
      uploadedAt: row.uploadedAt.toISOString(),
    };
  } catch (error) {
    console.error('Database query failed while checking CV metadata:', error);
    throw new Error('Failed to load CV metadata.', { cause: error });
  }
}

export async function getActiveCvDocument(): Promise<StoredPdfDocument | null> {
  try {
    const rows = await withTransientDbRetry(() =>
      db
        .select()
        .from(cvDocuments)
        .where(eq(cvDocuments.slug, CV_SLUG))
        .limit(1)
    );

    const row = rows[0];
    if (!row) return null;

    return {
      meta: {
        fileName: row.fileName,
        sizeBytes: row.sizeBytes,
        uploadedAt: row.uploadedAt.toISOString(),
      },
      buffer: Buffer.from(row.contentBase64, 'base64'),
    };
  } catch (error) {
    console.error('Database query failed while loading CV document:', error);
    throw new Error('Failed to load CV PDF document.', { cause: error });
  }
}

export async function saveActiveCvDocument(input: {
  ownerUid: string;
  fileName: string;
  sizeBytes: number;
  contentBase64: string;
}): Promise<UploadedPdfMeta> {
  try {
    const now = new Date();
    const rows = await db
      .insert(cvDocuments)
      .values({
        slug: CV_SLUG,
        ownerUid: input.ownerUid,
        fileName: input.fileName,
        sizeBytes: input.sizeBytes,
        contentBase64: input.contentBase64,
        uploadedAt: now,
      })
      .onConflictDoUpdate({
        target: cvDocuments.slug,
        set: {
          ownerUid: input.ownerUid,
          fileName: input.fileName,
          sizeBytes: input.sizeBytes,
          contentBase64: input.contentBase64,
          uploadedAt: now,
        },
      })
      .returning({
        fileName: cvDocuments.fileName,
        sizeBytes: cvDocuments.sizeBytes,
        uploadedAt: cvDocuments.uploadedAt,
      });

    const saved = rows[0];
    return {
      fileName: saved.fileName,
      sizeBytes: saved.sizeBytes,
      uploadedAt: saved.uploadedAt.toISOString(),
    };
  } catch (error) {
    console.error('Database mutation failed while storing CV PDF:', error);
    throw new Error('Failed to store CV PDF.', { cause: error });
  }
}

export async function deleteActiveCvDocument(): Promise<void> {
  try {
    await db.delete(cvDocuments).where(eq(cvDocuments.slug, CV_SLUG));
  } catch (error) {
    console.error('Database mutation failed while deleting CV PDF:', error);
    throw new Error('Failed to remove CV PDF.', { cause: error });
  }
}

export async function recordMetricSnapshot(
  snapshot: Omit<PersistedMetricSnapshot, 'recordedAt'>
): Promise<void> {
  try {
    await db.insert(metricSnapshots).values({
      cpuPercent: snapshot.cpuPercent,
      memoryUsedMb: snapshot.memoryUsedMb,
      memoryTotalMb: snapshot.memoryTotalMb,
      httpRequestsTotal: snapshot.httpRequestsTotal,
      httpErrorsTotal: snapshot.httpErrorsTotal,
      avgLatencyMs: snapshot.avgLatencyMs,
      uptimeSeconds: snapshot.uptimeSeconds,
    });
  } catch (error) {
    console.error('Database insert failed while recording metric snapshot:', error);
    throw new Error('Failed to persist metric snapshot.', { cause: error });
  }
}

export async function getRecentMetricSnapshots(
  limitCount = 24
): Promise<PersistedMetricSnapshot[]> {
  try {
    const rows = await withTransientDbRetry(() =>
      db
        .select()
        .from(metricSnapshots)
        .orderBy(desc(metricSnapshots.recordedAt))
        .limit(limitCount)
    );

    return rows.reverse().map((row) => ({
      cpuPercent: row.cpuPercent,
      memoryUsedMb: row.memoryUsedMb,
      memoryTotalMb: row.memoryTotalMb,
      httpRequestsTotal: row.httpRequestsTotal,
      httpErrorsTotal: row.httpErrorsTotal,
      avgLatencyMs: row.avgLatencyMs,
      uptimeSeconds: row.uptimeSeconds,
      recordedAt: row.recordedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query failed while reading metric history:', error);
    throw new Error('Failed to load metric history.', { cause: error });
  }
}

export interface VisitorStatsSummary {
  todayUnique: number;
  last7dUnique: number;
  dailySeries: Array<{ day: string; uniqueCount: number }>;
}

let lastVisitorPruneDay = '';

function shiftUtcDays(baseDate: Date, deltaDays: number): string {
  const shifted = new Date(
    Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate() + deltaDays)
  );
  return shifted.toISOString().slice(0, 10);
}

export async function recordDailyVisitorHit(
  dayKey: string,
  visitorHash: string
): Promise<void> {
  try {
    const now = new Date();
    await withTransientDbRetry(() =>
      db
        .insert(dailyVisitors)
        .values({
          dayKey,
          visitorHash,
          firstSeenAt: now,
          lastSeenAt: now,
        })
        .onConflictDoUpdate({
          target: [dailyVisitors.dayKey, dailyVisitors.visitorHash],
          set: {
            lastSeenAt: now,
          },
        })
    );

    if (lastVisitorPruneDay !== dayKey) {
      lastVisitorPruneDay = dayKey;
      const cutoffDay = shiftUtcDays(now, -30);
      await db.delete(dailyVisitors).where(lt(dailyVisitors.dayKey, cutoffDay));
    }
  } catch (error) {
    console.error('Database mutation failed while recording visitor hit:', error);
    throw new Error('Failed to record visitor hit.', { cause: error });
  }
}

export async function getDailyVisitorStats(days = 7): Promise<VisitorStatsSummary> {
  const safeDays = Math.min(Math.max(days, 1), 30);
  const now = new Date();
  const todayKey = shiftUtcDays(now, 0);
  const startDayKey = shiftUtcDays(now, -(safeDays - 1));

  try {
    const rows = await withTransientDbRetry(() =>
      db
        .select({
          dayKey: dailyVisitors.dayKey,
          total: count(),
        })
        .from(dailyVisitors)
        .where(gte(dailyVisitors.dayKey, startDayKey))
        .groupBy(dailyVisitors.dayKey)
    );

    const countsByDay = new Map<string, number>();
    for (const row of rows) {
      countsByDay.set(row.dayKey, Number(row.total) || 0);
    }

    const dailySeries: Array<{ day: string; uniqueCount: number }> = [];
    let last7dUnique = 0;
    for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
      const day = shiftUtcDays(now, -offset);
      const uniqueCount = countsByDay.get(day) ?? 0;
      dailySeries.push({ day, uniqueCount });
      last7dUnique += uniqueCount;
    }

    return {
      todayUnique: countsByDay.get(todayKey) ?? 0,
      last7dUnique,
      dailySeries,
    };
  } catch (error) {
    console.error('Database query failed while reading visitor metrics:', error);
    throw new Error('Failed to load visitor metrics.', { cause: error });
  }
}
