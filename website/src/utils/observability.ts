import os from 'node:os';
import type { PersistedMetricSnapshot } from '../db/portfolio.ts';
import { isSafeHttpUrl } from './cvProfile.ts';

export interface RouteCounter {
  route: string;
  method: string;
  statusGroup: string;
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
    httpRequestsTotal: number;
    httpErrorsTotal: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    uptimeSeconds: number;
  };
  series: ObservabilitySeriesPoint[];
  targets: PrometheusTargetSummary[];
  routeBreakdown: RouteCounter[];
}

const LATENCY_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000];
const recentLatenciesMs: number[] = [];
const routeCounters = new Map<string, RouteCounter>();
let totalHttpRequests = 0;
let totalHttpErrors = 0;
let sumLatencyMs = 0;
let lastCpuUsage = process.cpuUsage();
let lastCpuTimestampNs = process.hrtime.bigint();
let cachedCpuPercent = 0;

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
    rssBytes: mem.rss,
    heapUsedBytes: mem.heapUsed,
    httpRequestsTotal: totalHttpRequests,
    httpErrorsTotal: totalHttpErrors,
    avgLatencyMs,
    p95LatencyMs,
    uptimeSeconds,
  };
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
  persistedHistory: PersistedMetricSnapshot[]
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
      httpRequestsTotal: runtime.httpRequestsTotal,
      httpErrorsTotal: runtime.httpErrorsTotal,
      avgLatencyMs: runtime.avgLatencyMs,
      p95LatencyMs: runtime.p95LatencyMs,
      uptimeSeconds: runtime.uptimeSeconds,
    },
    series: series.slice(-24),
    targets: remoteTargets && remoteTargets.length > 0 ? remoteTargets : defaultTargets,
    routeBreakdown,
  };
}
