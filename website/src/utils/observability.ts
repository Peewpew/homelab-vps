import crypto from 'node:crypto';
import os from 'node:os';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import type { PersistedMetricSnapshot, VisitorStatsSummary } from '../db/portfolio.ts';
import { isSafeHttpUrl } from './cvProfile.ts';

export interface RouteCounter {
  route: string;
  method: string;
  statusGroup: string;
  count: number;
}

export interface LatencyBucketCount {
  label: string;
  count: number;
}

export interface PrometheusTargetSummary {
  job: string;
  instance: string;
  endpoint: string;
  health: 'up' | 'down';
  scrapeInterval: string;
  lastError: string | null;
}

export interface ObservabilitySeriesPoint {
  timestamp: string;
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedMb: number;
  requestsTotal: number;
  avgLatencyMs: number;
}

export interface ObservabilitySnapshot {
  source: 'prometheus' | 'runtime';
  prometheusConfigured: boolean;
  prometheusReachable: boolean;
  grafanaUrl: string | null;
  scrapeEndpoint: string;
  collectedAt: string;
  current: {
    cpuPercent: number;
    loadAvg1m: number;
    memoryUsedMb: number;
    memoryTotalMb: number;
    memoryPercent: number;
    heapUsedMb: number;
    rssMb: number;
    eventLoopLagMs: number;
    httpRequestsTotal: number;
    httpErrorsTotal: number;
    cvViewsTotal: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    uptimeSeconds: number;
  };
  visitors: VisitorStatsSummary;
  runtimeInfo: {
    nodeVersion: string;
    platform: string;
    arch: string;
  };
  latencyDistribution: LatencyBucketCount[];
  series: ObservabilitySeriesPoint[];
  targets: PrometheusTargetSummary[];
  routeBreakdown: RouteCounter[];
}

const LATENCY_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000];
const BOT_UA_PATTERN =
  /prometheus|kube-probe|googlehc|uptimerobot|pingdom|googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|ahrefsbot|semrushbot|mj12bot|dotbot/i;

const eventLoopMonitor = monitorEventLoopDelay({ resolution: 20 });
eventLoopMonitor.enable();

const recentLatenciesMs: number[] = [];
const routeCounters = new Map<string, RouteCounter>();
let totalHttpRequests = 0;
let totalHttpErrors = 0;
let totalCvViews = 0;
let cachedVisitorsToday = 0;
let cachedVisitors7d = 0;
let sumLatencyMs = 0;
let lastCpuUsage = process.cpuUsage();
let lastCpuTimestampNs = process.hrtime.bigint();
let cachedCpuPercent = 0;

export function getUtcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function isLikelyHumanUserAgent(userAgent: string): boolean {
  const normalized = userAgent.trim();
  if (!normalized) return false;
  return !BOT_UA_PATTERN.test(normalized);
}

export function computeDailyVisitorHash(input: {
  dayKey: string;
  ip: string;
  userAgent: string;
  salt: string;
}): string {
  return crypto
    .createHmac('sha256', input.salt)
    .update(`${input.dayKey}|${input.ip}|${input.userAgent}`)
    .digest('hex')
    .slice(0, 24);
}

export function recordCvPdfView(): void {
  totalCvViews += 1;
}

export function updateVisitorMetricCache(stats: Pick<VisitorStatsSummary, 'todayUnique' | 'last7dUnique'>): void {
  cachedVisitorsToday = Math.max(0, stats.todayUnique);
  cachedVisitors7d = Math.max(0, stats.last7dUnique);
}

export function recordHttpMetric(input: {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
}): void {
  const safeDuration = Number.isFinite(input.durationMs) && input.durationMs >= 0 ? input.durationMs : 0;
  totalHttpRequests += 1;
  if (input.statusCode >= 500) {
    totalHttpErrors += 1;
  }
  sumLatencyMs += safeDuration;

  recentLatenciesMs.push(safeDuration);
  if (recentLatenciesMs.length > 250) {
    recentLatenciesMs.shift();
  }

  const statusGroup = `${Math.floor(input.statusCode / 100)}xx`;
  const key = `${input.method}:${input.route}:${statusGroup}`;
  const existing = routeCounters.get(key);
  if (existing) {
    existing.count += 1;
  } else {
    routeCounters.set(key, {
      method: input.method,
      route: input.route,
      statusGroup,
      count: 1,
    });
  }
}

function sampleCpuPercent(): number {
  const nowNs = process.hrtime.bigint();
  const elapsedUs = Number(nowNs - lastCpuTimestampNs) / 1000;
  if (elapsedUs > 250_000) {
    const delta = process.cpuUsage(lastCpuUsage);
    const cpuCount = Math.max(os.cpus().length, 1);
    const rawPct = ((delta.user + delta.system) / elapsedUs / cpuCount) * 100;
    cachedCpuPercent = Math.min(100, Math.max(0, Math.round(rawPct * 10) / 10));
    lastCpuUsage = process.cpuUsage();
    lastCpuTimestampNs = nowNs;
  }
  return cachedCpuPercent;
}

export function getRuntimeSummary() {
  const mem = process.memoryUsage();
  const totalMb = Math.max(1, Math.round(os.totalmem() / (1024 * 1024)));
  const freeMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMb = Math.max(1, totalMb - freeMb);
  const memoryPercent = Math.min(100, Math.round((usedMb / totalMb) * 1000) / 10);
  const heapUsedMb = Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10;
  const rssMb = Math.round((mem.rss / (1024 * 1024)) * 10) / 10;
  const rawLagNs = eventLoopMonitor.percentile(95);
  const eventLoopLagMs = Number.isFinite(rawLagNs)
    ? Math.max(0, Math.round((rawLagNs / 1e6) * 10) / 10)
    : 0;
  const cpuPercent = sampleCpuPercent();
  const loadAvg1m = Math.round((os.loadavg()[0] ?? 0) * 100) / 100;
  const uptimeSeconds = Math.round(process.uptime());

  const avgLatencyMs =
    totalHttpRequests > 0 ? Math.round((sumLatencyMs / totalHttpRequests) * 10) / 10 : 0;

  let p95LatencyMs = 0;
  if (recentLatenciesMs.length > 0) {
    const sorted = [...recentLatenciesMs].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    p95LatencyMs = Math.round(sorted[idx] * 10) / 10;
  }

  return {
    cpuPercent,
    loadAvg1m,
    memoryUsedMb: usedMb,
    memoryTotalMb: totalMb,
    memoryPercent,
    heapUsedMb,
    rssMb,
    eventLoopLagMs,
    rssBytes: mem.rss,
    heapUsedBytes: mem.heapUsed,
    httpRequestsTotal: totalHttpRequests,
    httpErrorsTotal: totalHttpErrors,
    cvViewsTotal: totalCvViews,
    avgLatencyMs,
    p95LatencyMs,
    uptimeSeconds,
  };
}

function buildLatencyDistribution(): LatencyBucketCount[] {
  const buckets = [
    { label: '<= 10 ms', max: 10, min: 0 },
    { label: '11-25 ms', max: 25, min: 10 },
    { label: '26-50 ms', max: 50, min: 25 },
    { label: '51-100 ms', max: 100, min: 50 },
    { label: '101-250 ms', max: 250, min: 100 },
    { label: '> 250 ms', max: Number.POSITIVE_INFINITY, min: 250 },
  ];

  return buckets.map((bucket) => ({
    label: bucket.label,
    count: recentLatenciesMs.filter((val) =>
      bucket.min === 0 ? val <= bucket.max : val > bucket.min && val <= bucket.max
    ).length,
  }));
}

export function formatPrometheusMetrics(): string {
  const runtime = getRuntimeSummary();
  const lines: string[] = [
    '# HELP portfolio_process_uptime_seconds Process uptime in seconds.',
    '# TYPE portfolio_process_uptime_seconds gauge',
    `portfolio_process_uptime_seconds ${runtime.uptimeSeconds}`,
    '',
    '# HELP portfolio_process_resident_memory_bytes Resident memory size in bytes.',
    '# TYPE portfolio_process_resident_memory_bytes gauge',
    `portfolio_process_resident_memory_bytes ${runtime.rssBytes}`,
    '',
    '# HELP portfolio_process_heap_used_bytes Node.js heap used in bytes.',
    '# TYPE portfolio_process_heap_used_bytes gauge',
    `portfolio_process_heap_used_bytes ${runtime.heapUsedBytes}`,
    '',
    '# HELP portfolio_nodejs_eventloop_lag_p95_ms Node.js event loop p95 lag in milliseconds.',
    '# TYPE portfolio_nodejs_eventloop_lag_p95_ms gauge',
    `portfolio_nodejs_eventloop_lag_p95_ms ${runtime.eventLoopLagMs}`,
    '',
    '# HELP portfolio_host_cpu_percent Host CPU utilization percentage.',
    '# TYPE portfolio_host_cpu_percent gauge',
    `portfolio_host_cpu_percent ${runtime.cpuPercent}`,
    '',
    '# HELP portfolio_host_load_1m 1-minute system load average.',
    '# TYPE portfolio_host_load_1m gauge',
    `portfolio_host_load_1m ${runtime.loadAvg1m}`,
    '',
    '# HELP portfolio_host_memory_used_bytes Host memory used in bytes.',
    '# TYPE portfolio_host_memory_used_bytes gauge',
    `portfolio_host_memory_used_bytes ${runtime.memoryUsedMb * 1024 * 1024}`,
    '',
    '# HELP portfolio_host_memory_total_bytes Total host memory in bytes.',
    '# TYPE portfolio_host_memory_total_bytes gauge',
    `portfolio_host_memory_total_bytes ${runtime.memoryTotalMb * 1024 * 1024}`,
    '',
    '# HELP portfolio_unique_visitors_today Unique daily visitors recorded today (UTC, salted hash).',
    '# TYPE portfolio_unique_visitors_today gauge',
    `portfolio_unique_visitors_today ${cachedVisitorsToday}`,
    '',
    '# HELP portfolio_unique_visitors_7d Unique daily visitor sessions summed over the last 7 UTC days.',
    '# TYPE portfolio_unique_visitors_7d gauge',
    `portfolio_unique_visitors_7d ${cachedVisitors7d}`,
    '',
    '# HELP portfolio_cv_pdf_views_total Total CV PDF opens and downloads served.',
    '# TYPE portfolio_cv_pdf_views_total counter',
    `portfolio_cv_pdf_views_total ${runtime.cvViewsTotal}`,
    '',
    '# HELP portfolio_http_requests_total Total HTTP requests handled by route and status group.',
    '# TYPE portfolio_http_requests_total counter',
  ];

  for (const counter of routeCounters.values()) {
    lines.push(
      `portfolio_http_requests_total{method="${counter.method}",route="${counter.route}",status="${counter.statusGroup}"} ${counter.count}`
    );
  }
  if (routeCounters.size === 0) {
    lines.push('portfolio_http_requests_total{method="GET",route="/api/health",status="2xx"} 0');
  }

  lines.push('');
  lines.push('# HELP portfolio_http_request_duration_ms HTTP request latency histogram in milliseconds.');
  lines.push('# TYPE portfolio_http_request_duration_ms histogram');

  for (const bucket of LATENCY_BUCKETS_MS) {
    const count = recentLatenciesMs.filter((val) => val <= bucket).length;
    lines.push(`portfolio_http_request_duration_ms_bucket{le="${bucket}"} ${count}`);
  }
  lines.push(`portfolio_http_request_duration_ms_bucket{le="+Inf"} ${recentLatenciesMs.length}`);
  lines.push(`portfolio_http_request_duration_ms_sum ${Math.round(sumLatencyMs * 100) / 100}`);
  lines.push(`portfolio_http_request_duration_ms_count ${totalHttpRequests}`);
  lines.push('');

  return lines.join('\n');
}

async function queryPrometheusInstant(baseUrl: string, promql: string): Promise<number | null> {
  try {
    const url = new URL('/api/v1/query', baseUrl);
    url.searchParams.set('query', promql);
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: string;
      data?: { result?: Array<{ value?: [number, string] }> };
    };
    const rawVal = json?.data?.result?.[0]?.value?.[1];
    if (typeof rawVal !== 'string') return null;
    const num = Number(rawVal);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
  } catch {
    return null;
  }
}

async function fetchPrometheusTargets(baseUrl: string): Promise<PrometheusTargetSummary[] | null> {
  try {
    const url = new URL('/api/v1/targets', baseUrl);
    url.searchParams.set('state', 'active');
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: string;
      data?: {
        activeTargets?: Array<{
          labels?: { job?: string; instance?: string };
          scrapeUrl?: string;
          health?: string;
          scrapeInterval?: string;
          lastError?: string;
        }>;
      };
    };
    const targets = json?.data?.activeTargets;
    if (!Array.isArray(targets)) return null;
    return targets.slice(0, 10).map((t) => ({
      job: t.labels?.job || 'unknown',
      instance: t.labels?.instance || 'unknown',
      endpoint: t.scrapeUrl || '/metrics',
      health: t.health === 'up' ? 'up' : 'down',
      scrapeInterval: t.scrapeInterval || '15s',
      lastError: t.lastError || null,
    }));
  } catch {
    return null;
  }
}

export async function buildObservabilitySnapshot(
  persistedHistory: PersistedMetricSnapshot[],
  visitorStats?: VisitorStatsSummary
): Promise<ObservabilitySnapshot> {
  const runtime = getRuntimeSummary();
  const promUrlRaw = process.env.PROMETHEUS_URL?.trim() || '';
  const promUrl = promUrlRaw && isSafeHttpUrl(promUrlRaw) ? promUrlRaw : '';
  const grafanaRaw = process.env.GRAFANA_URL?.trim() || '';
  const grafanaUrl = grafanaRaw && isSafeHttpUrl(grafanaRaw) ? grafanaRaw : null;

  let prometheusReachable = false;
  let remoteTargets: PrometheusTargetSummary[] | null = null;
  let remoteCpu: number | null = null;
  let remoteMemBytes: number | null = null;

  if (promUrl) {
    const [targets, cpu, mem] = await Promise.all([
      fetchPrometheusTargets(promUrl),
      queryPrometheusInstant(promUrl, 'portfolio_host_cpu_percent'),
      queryPrometheusInstant(promUrl, 'portfolio_host_memory_used_bytes'),
    ]);
    if (targets !== null || cpu !== null) {
      prometheusReachable = true;
      remoteTargets = targets;
      remoteCpu = cpu;
      remoteMemBytes = mem;
    }
  }

  const series: ObservabilitySeriesPoint[] = persistedHistory.map((row) => ({
    timestamp: row.recordedAt,
    cpuPercent: row.cpuPercent,
    memoryPercent:
      row.memoryTotalMb > 0
        ? Math.min(100, Math.round((row.memoryUsedMb / row.memoryTotalMb) * 1000) / 10)
        : 0,
    memoryUsedMb: row.memoryUsedMb,
    requestsTotal: row.httpRequestsTotal,
    avgLatencyMs: row.avgLatencyMs,
  }));

  series.push({
    timestamp: new Date().toISOString(),
    cpuPercent: remoteCpu ?? runtime.cpuPercent,
    memoryPercent: runtime.memoryPercent,
    memoryUsedMb:
      remoteMemBytes !== null
        ? Math.round(remoteMemBytes / (1024 * 1024))
        : runtime.memoryUsedMb,
    requestsTotal: runtime.httpRequestsTotal,
    avgLatencyMs: Math.round(runtime.avgLatencyMs),
  });

  const defaultTargets: PrometheusTargetSummary[] = [
    {
      job: 'portfolio-web',
      instance: `${os.hostname()}:3000`,
      endpoint: '/metrics',
      health: 'up',
      scrapeInterval: '15s',
      lastError: null,
    },
    {
      job: 'node-runtime',
      instance: `${process.version} (${os.platform()})`,
      endpoint: '/api/observability',
      health: 'up',
      scrapeInterval: '15s',
      lastError: null,
    },
  ];

  const routeBreakdown = Array.from(routeCounters.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const fallbackVisitors: VisitorStatsSummary = visitorStats ?? {
    todayUnique: cachedVisitorsToday,
    last7dUnique: cachedVisitors7d,
    dailySeries: [{ day: getUtcDayKey(), uniqueCount: cachedVisitorsToday }],
  };
  updateVisitorMetricCache(fallbackVisitors);

  return {
    source: prometheusReachable ? 'prometheus' : 'runtime',
    prometheusConfigured: Boolean(promUrl),
    prometheusReachable,
    grafanaUrl,
    scrapeEndpoint: '/metrics',
    collectedAt: new Date().toISOString(),
    current: {
      cpuPercent: remoteCpu ?? runtime.cpuPercent,
      loadAvg1m: runtime.loadAvg1m,
      memoryUsedMb:
        remoteMemBytes !== null
          ? Math.round(remoteMemBytes / (1024 * 1024))
          : runtime.memoryUsedMb,
      memoryTotalMb: runtime.memoryTotalMb,
      memoryPercent: runtime.memoryPercent,
      heapUsedMb: runtime.heapUsedMb,
      rssMb: runtime.rssMb,
      eventLoopLagMs: runtime.eventLoopLagMs,
      httpRequestsTotal: runtime.httpRequestsTotal,
      httpErrorsTotal: runtime.httpErrorsTotal,
      cvViewsTotal: runtime.cvViewsTotal,
      avgLatencyMs: runtime.avgLatencyMs,
      p95LatencyMs: runtime.p95LatencyMs,
      uptimeSeconds: runtime.uptimeSeconds,
    },
    visitors: fallbackVisitors,
    runtimeInfo: {
      nodeVersion: process.version,
      platform: os.platform(),
      arch: os.arch(),
    },
    latencyDistribution: buildLatencyDistribution(),
    series: series.slice(-24),
    targets: remoteTargets && remoteTargets.length > 0 ? remoteTargets : defaultTargets,
    routeBreakdown,
  };
}
