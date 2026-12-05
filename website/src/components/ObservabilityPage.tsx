import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  FileText,
  Gauge,
  HardDrive,
  RefreshCw,
  Terminal,
  Users,
} from 'lucide-react';
import { CodeBlock } from './CodeBlock';

interface PrometheusTargetSummary {
  job: string;
  instance: string;
  endpoint: string;
  health: 'up' | 'down';
  scrapeInterval: string;
  lastError: string | null;
}

interface RouteCounter {
  route: string;
  method: string;
  statusGroup: string;
  count: number;
}

interface LatencyBucketCount {
  label: string;
  count: number;
}

interface DailyVisitorPoint {
  day: string;
  uniqueCount: number;
}

interface ObservabilitySeriesPoint {
  timestamp: string;
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedMb: number;
  requestsTotal: number;
  avgLatencyMs: number;
}

interface ObservabilitySnapshot {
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
  visitors: {
    todayUnique: number;
    last7dUnique: number;
    dailySeries: DailyVisitorPoint[];
  };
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

type RefreshOption = '5000' | '15000' | 'paused';

function formatUptime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function buildPolylinePoints(
  values: number[],
  maxY: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): string {
  const safeValues = values.length === 1 ? [values[0], values[0]] : values;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const denom = Math.max(1, safeValues.length - 1);
  const safeMax = Math.max(1, maxY);

  return safeValues
    .map((val, idx) => {
      const x = padX + (idx / denom) * innerW;
      const clamped = Math.min(safeMax, Math.max(0, val));
      const y = padY + innerH - (clamped / safeMax) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function ObservabilityPage() {
  const [snapshot, setSnapshot] = useState<ObservabilitySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<RefreshOption>('5000');
  const [showMetricsRaw, setShowMetricsRaw] = useState(false);
  const [rawMetricsText, setRawMetricsText] = useState<string>('');
  const [loadingRaw, setLoadingRaw] = useState(false);

  const loadSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/observability', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ObservabilitySnapshot;
      setSnapshot(data);
      setError(null);
    } catch {
      setError('Unable to reach the telemetry endpoint.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRawMetrics = useCallback(async () => {
    setLoadingRaw(true);
    try {
      const res = await fetch('/metrics', { cache: 'no-store' });
      if (res.ok) {
        setRawMetricsText(await res.text());
      }
    } catch {
      // Keep previous preview if offline
    } finally {
      setLoadingRaw(false);
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  useEffect(() => {
    if (refreshInterval === 'paused') return;
    const ms = Number(refreshInterval);
    const id = window.setInterval(() => {
      loadSnapshot();
      if (showMetricsRaw) {
        loadRawMetrics();
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [refreshInterval, showMetricsRaw, loadSnapshot, loadRawMetrics]);

  const handleToggleRawMetrics = () => {
    const next = !showMetricsRaw;
    setShowMetricsRaw(next);
    if (next) {
      loadRawMetrics();
    }
  };

  const series = snapshot?.series ?? [];
  const cpuValues = series.map((p) => p.cpuPercent);
  const memValues = series.map((p) => p.memoryPercent);
  const latencyValues = series.map((p) => p.avgLatencyMs);
  const maxLatencyScale = Math.max(25, ...latencyValues, 10);

  const visitorSeries = snapshot?.visitors?.dailySeries ?? [];
  const maxVisitorCount = Math.max(1, ...visitorSeries.map((d) => d.uniqueCount));
  const latencyBuckets = snapshot?.latencyDistribution ?? [];
  const totalBucketSamples = Math.max(
    1,
    latencyBuckets.reduce((acc, b) => acc + b.count, 0)
  );

  const firstTimeLabel = series[0] ? formatClock(series[0].timestamp) : '--:--';
  const lastTimeLabel = series[series.length - 1]
    ? formatClock(series[series.length - 1].timestamp)
    : '--:--';

  return (
    <section className="py-12 lg:py-16 bg-zinc-50 dark:bg-zinc-950 min-h-[calc(100vh-8rem)]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Header & Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Prometheus &amp; Grafana Telemetry
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 [text-wrap:balance]">
              Live Infrastructure &amp; Service Observability
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                Source:{' '}
                <strong className="font-semibold text-zinc-900 dark:text-zinc-200">
                  {snapshot?.source === 'prometheus'
                    ? 'Prometheus Server'
                    : 'Live Container & Node Runtime'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Scrape Endpoint:{' '}
                <code className="font-mono text-zinc-800 dark:text-zinc-200">/metrics</code>
              </span>
              {snapshot && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Uptime {formatUptime(snapshot.current.uptimeSeconds)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    {snapshot.runtimeInfo.nodeVersion} ({snapshot.runtimeInfo.platform}/
                    {snapshot.runtimeInfo.arch})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
              {(
                [
                  { value: '5000', label: '5s' },
                  { value: '15000', label: '15s' },
                  { value: 'paused', label: 'Paused' },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRefreshInterval(option.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    refreshInterval === option.value
                      ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                loadSnapshot();
                if (showMetricsRaw) loadRawMetrics();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>

            {snapshot?.grafanaUrl && (
              <a
                href={snapshot.grafanaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Grafana</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 4 Tabular KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>CPU Utilization</span>
              <Cpu className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : `${snapshot?.current.cpuPercent.toFixed(1)}%`}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              1m load avg: {snapshot ? snapshot.current.loadAvg1m.toFixed(2) : '--'}
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>Memory Usage</span>
              <HardDrive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : `${snapshot?.current.memoryPercent.toFixed(1)}%`}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {snapshot
                ? `${snapshot.current.memoryUsedMb} / ${snapshot.current.memoryTotalMb} MB · Heap ${snapshot.current.heapUsedMb} MB`
                : '--'}
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>HTTP Throughput</span>
              <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : snapshot?.current.httpRequestsTotal.toLocaleString()}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              5xx responses: {snapshot ? snapshot.current.httpErrorsTotal : '--'}
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>P95 Latency</span>
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : `${snapshot?.current.p95LatencyMs.toFixed(1)} ms`}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              Avg latency: {snapshot ? `${snapshot.current.avgLatencyMs.toFixed(1)} ms` : '--'}
            </p>
          </div>
        </div>

        {/* 3 Audience & Node Runtime KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>Unique Visitors (Today)</span>
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : snapshot?.visitors.todayUnique.toLocaleString()}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              7d total: {snapshot ? snapshot.visitors.last7dUnique.toLocaleString() : '--'} · Salted daily hash
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>CV PDF Opens</span>
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : snapshot?.current.cvViewsTotal.toLocaleString()}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              Live /api/cv.pdf views &amp; downloads
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>Event Loop Lag (P95)</span>
              <Gauge className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
              {loading && !snapshot ? '--' : `${snapshot?.current.eventLoopLagMs.toFixed(1)} ms`}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {snapshot
                ? `RSS ${snapshot.current.rssMb} MB · Heap ${snapshot.current.heapUsedMb} MB`
                : '--'}
            </p>
          </div>
        </div>

        {/* 2 Live SVG Time-Series Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: CPU & Memory % */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  CPU &amp; Memory Utilization (%)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Recent sample window ({series.length} points)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                  <span>CPU</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  <span>Memory</span>
                </span>
              </div>
            </div>

            <div className="w-full">
              <svg
                viewBox="0 0 520 180"
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="CPU and Memory utilization percentage over recent snapshots"
              >
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = 12 + (1 - tick / 100) * 144;
                  return (
                    <g key={tick}>
                      <line
                        x1="34"
                        y1={y}
                        x2="508"
                        y2={y}
                        className="stroke-zinc-200 dark:stroke-zinc-800"
                        strokeWidth="1"
                      />
                      <text
                        x="28"
                        y={y + 3}
                        textAnchor="end"
                        className="fill-zinc-400 dark:fill-zinc-500 font-mono text-[10px]"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {memValues.length > 0 && (
                  <polyline
                    fill="none"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="stroke-emerald-600 dark:stroke-emerald-400"
                    points={buildPolylinePoints(memValues, 100, 520, 168, 34, 12)}
                  />
                )}
                {cpuValues.length > 0 && (
                  <polyline
                    fill="none"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="stroke-blue-600 dark:stroke-blue-400"
                    points={buildPolylinePoints(cpuValues, 100, 520, 168, 34, 12)}
                  />
                )}
              </svg>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 dark:text-zinc-500 pl-8 pr-2">
                <span>{firstTimeLabel}</span>
                <span>{lastTimeLabel}</span>
              </div>
            </div>
          </div>

          {/* Chart 2: Average Response Latency */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Average Request Latency (ms)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  HTTP handler execution duration
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                Now: {snapshot ? `${snapshot.current.avgLatencyMs.toFixed(1)} ms` : '--'}
              </span>
            </div>

            <div className="w-full">
              <svg
                viewBox="0 0 520 180"
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Average HTTP response latency in milliseconds"
              >
                {[0, 0.5, 1].map((ratio) => {
                  const val = Math.round(maxLatencyScale * ratio);
                  const y = 12 + (1 - ratio) * 144;
                  return (
                    <g key={ratio}>
                      <line
                        x1="38"
                        y1={y}
                        x2="508"
                        y2={y}
                        className="stroke-zinc-200 dark:stroke-zinc-800"
                        strokeWidth="1"
                      />
                      <text
                        x="32"
                        y={y + 3}
                        textAnchor="end"
                        className="fill-zinc-400 dark:fill-zinc-500 font-mono text-[10px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {latencyValues.length > 0 && (
                  <polyline
                    fill="none"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="stroke-amber-500 dark:stroke-amber-400"
                    points={buildPolylinePoints(
                      latencyValues,
                      maxLatencyScale,
                      520,
                      168,
                      38,
                      12
                    )}
                  />
                )}
              </svg>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 dark:text-zinc-500 pl-9 pr-2">
                <span>{firstTimeLabel}</span>
                <span>{lastTimeLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 7-Day Unique Visitors & Latency Histogram Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Daily Unique Visitors (Last 7 Days)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Deduplicated per UTC day via salted hash · Zero tracking cookies
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                7d: {snapshot ? snapshot.visitors.last7dUnique.toLocaleString() : '--'}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2.5 items-end pt-2">
              {visitorSeries.length === 0 ? (
                <div className="col-span-7 flex items-center justify-center h-36 text-xs text-zinc-500 dark:text-zinc-400">
                  Collecting visitor telemetry...
                </div>
              ) : (
                visitorSeries.map((entry) => {
                  const barHeight =
                    entry.uniqueCount > 0
                      ? Math.max(14, Math.round((entry.uniqueCount / maxVisitorCount) * 88))
                      : 4;
                  const barY = 92 - barHeight;
                  return (
                    <div key={entry.day} className="flex flex-col items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                        {entry.uniqueCount}
                      </span>
                      <svg
                        viewBox="0 0 36 96"
                        className="w-9 h-24"
                        role="img"
                        aria-label={`${entry.day}: ${entry.uniqueCount} unique visitors`}
                      >
                        <rect
                          x="0"
                          y="0"
                          width="36"
                          height="92"
                          rx="6"
                          className="fill-zinc-100 dark:fill-zinc-800/70"
                        />
                        <rect
                          x="0"
                          y={barY}
                          width="36"
                          height={barHeight}
                          rx="6"
                          className={
                            entry.uniqueCount > 0
                              ? 'fill-blue-600 dark:fill-blue-500'
                              : 'fill-zinc-300 dark:fill-zinc-700'
                          }
                        />
                      </svg>
                      <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {entry.day.slice(5)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    HTTP Latency Distribution
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Recent request duration buckets (last {Math.min(250, snapshot?.current.httpRequestsTotal ?? 0)} samples)
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {latencyBuckets.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 py-8 text-center">
                  Collecting request latency histogram...
                </p>
              ) : (
                latencyBuckets.map((bucket) => {
                  const fillWidth =
                    bucket.count > 0
                      ? Math.max(8, Math.round((bucket.count / totalBucketSamples) * 200))
                      : 0;
                  return (
                    <div key={bucket.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <span className="col-span-3 font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                        {bucket.label}
                      </span>
                      <div className="col-span-7">
                        <svg
                          viewBox="0 0 200 10"
                          preserveAspectRatio="none"
                          className="w-full h-2.5 rounded-full overflow-hidden"
                          role="img"
                          aria-label={`${bucket.label}: ${bucket.count} requests`}
                        >
                          <rect
                            x="0"
                            y="0"
                            width="200"
                            height="10"
                            rx="5"
                            className="fill-zinc-100 dark:fill-zinc-800"
                          />
                          {fillWidth > 0 && (
                            <rect
                              x="0"
                              y="0"
                              width={fillWidth}
                              height="10"
                              rx="5"
                              className="fill-amber-500 dark:fill-amber-400"
                            />
                          )}
                        </svg>
                      </div>
                      <span className="col-span-2 text-right font-mono text-zinc-700 dark:text-zinc-300 tabular-nums">
                        {bucket.count}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Scrape Targets & Route Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                Prometheus Scrape Targets
              </h2>
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {snapshot?.targets.length ?? 0} active
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-6">Job</th>
                    <th className="py-3 px-4">Instance</th>
                    <th className="py-3 px-4">Endpoint</th>
                    <th className="py-3 px-4">Interval</th>
                    <th className="py-3 px-6 text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                  {(snapshot?.targets ?? []).map((target) => (
                    <tr key={`${target.job}-${target.instance}`}>
                      <td className="py-3 px-6 font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                        {target.job}
                      </td>
                      <td className="py-3 px-4 font-mono text-zinc-600 dark:text-zinc-300">
                        {target.instance}
                      </td>
                      <td className="py-3 px-4 font-mono text-zinc-500 dark:text-zinc-400">
                        {target.endpoint}
                      </td>
                      <td className="py-3 px-4 font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {target.scrapeInterval}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <span
                          className={`inline-flex items-center justify-end gap-1 font-mono font-semibold ${
                            target.health === 'up'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {target.health === 'up' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{target.health === 'up' ? 'UP' : 'DOWN'}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                HTTP Route Counters
              </h2>
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {snapshot?.routeBreakdown.length ?? 0} routes
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-6">Route</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-6 text-right">Requests</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                  {(snapshot?.routeBreakdown ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-6 px-6 text-center text-zinc-500 dark:text-zinc-400"
                      >
                        Collecting initial HTTP counter samples...
                      </td>
                    </tr>
                  ) : (
                    snapshot?.routeBreakdown.map((item) => (
                      <tr key={`${item.method}-${item.route}-${item.statusGroup}`}>
                        <td className="py-3 px-6 font-mono text-zinc-900 dark:text-zinc-100">
                          <span className="text-zinc-500 dark:text-zinc-400 mr-2">
                            {item.method}
                          </span>
                          <span>{item.route}</span>
                        </td>
                        <td className="py-3 px-3 font-mono text-zinc-600 dark:text-zinc-300">
                          {item.statusGroup}
                        </td>
                        <td className="py-3 px-6 text-right font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                          {item.count.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Toggleable Live /metrics Exposition Preview */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Prometheus Exposition Endpoint
                </h2>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Inspect the live OpenMetrics / Prometheus text payload scraped at{' '}
                <code className="font-mono text-zinc-700 dark:text-zinc-300">/metrics</code>.
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleRawMetrics}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>{showMetricsRaw ? 'Hide /metrics' : 'Inspect /metrics'}</span>
            </button>
          </div>

          {showMetricsRaw && (
            <CodeBlock
              filename="/metrics"
              language="prometheus"
              code={
                loadingRaw && !rawMetricsText
                  ? '# Fetching live Prometheus exposition...'
                  : rawMetricsText
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}
