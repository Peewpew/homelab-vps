import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CV_PDF_BYTES,
  PORTFOLIO_PROFILE,
  formatFileSize,
  isPdfContentType,
  isPdfMagicHeader,
  isSafeHttpUrl,
  normalizeLinkedinUrl,
  parseGithubRepoInput,
  validateIntroFields,
  validatePdfFileMeta,
} from './cvProfile.ts';
import { TECH_STACK_MODULES, filterTechStackModules } from '../data/techStackContent.ts';
import {
  buildObservabilitySnapshot,
  computeDailyVisitorHash,
  formatPrometheusMetrics,
  isLikelyHumanUserAgent,
  recordCvPdfView,
  recordHttpMetric,
} from './observability.ts';

test('PORTFOLIO_PROFILE and validation helpers validate inputs accurately', () => {
  assert.equal(validateIntroFields(PORTFOLIO_PROFILE).valid, true);
  assert.equal(
    validateIntroFields({ fullName: ' ', headline: '', introBio: '' }).valid,
    false
  );
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(
    validatePdfFileMeta({ name: 'cv.pdf', type: 'application/pdf', size: 1024 }).valid,
    true
  );
  assert.equal(
    validatePdfFileMeta({ name: 'cv.pdf', type: 'application/pdf', size: MAX_CV_PDF_BYTES + 1 })
      .valid,
    false
  );
  assert.equal(isPdfMagicHeader(Buffer.from('%PDF-1.4')), true);
  assert.equal(isPdfMagicHeader(Buffer.from('<html')), false);
  assert.equal(isPdfContentType('application/pdf'), true);
  assert.equal(isPdfContentType('text/html'), false);
  assert.equal(isSafeHttpUrl('https://github.com/Peewpew'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
});

test('LinkedIn and GitHub repo parsers normalize and reject invalid entries', () => {
  const ln = normalizeLinkedinUrl('linkedin.com/in/peewpeew');
  assert.equal(ln.valid, true);
  assert.equal(ln.url, 'https://linkedin.com/in/peewpeew');
  assert.equal(normalizeLinkedinUrl('invalid link').valid, false);

  const gh = parseGithubRepoInput({
    repoOrUrl: 'https://github.com/Peewpew/homelab-vps.git',
    description: 'Homelab repo',
  });
  assert.equal(gh.valid, true);
  assert.equal(gh.repo?.label, 'Peewpew/homelab-vps');
  assert.equal(parseGithubRepoInput({ repoOrUrl: 'bad repo' }).valid, false);
});

test('filterTechStackModules returns 5 compact summaries covering all core categories', () => {
  assert.equal(TECH_STACK_MODULES.length, 5);
  assert.deepEqual(
    filterTechStackModules('All').map((m) => m.id),
    ['Docker', 'Kubernetes', 'Git', 'Infrastructure', 'Python & SQL']
  );
  assert.equal(filterTechStackModules('Docker').length, 1);
  assert.equal(filterTechStackModules('Infrastructure').length, 1);
  assert.equal(filterTechStackModules('Python & SQL').length, 1);
});

test('observability records HTTP telemetry, unique visitor hashes, and formats Prometheus exposition', async () => {
  recordHttpMetric({
    method: 'GET',
    route: '/api/profile',
    statusCode: 200,
    durationMs: 14.5,
  });
  recordCvPdfView();

  assert.equal(isLikelyHumanUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), true);
  assert.equal(isLikelyHumanUserAgent('Prometheus/2.55.0'), false);
  assert.equal(isLikelyHumanUserAgent(''), false);

  const hashA = computeDailyVisitorHash({
    dayKey: '2026-12-04',
    ip: '198.51.100.10',
    userAgent: 'Mozilla/5.0',
    salt: 'secret-salt',
  });
  const hashB = computeDailyVisitorHash({
    dayKey: '2026-12-05',
    ip: '198.51.100.10',
    userAgent: 'Mozilla/5.0',
    salt: 'secret-salt',
  });
  assert.equal(hashA.length, 24);
  assert.notEqual(hashA, hashB);

  const metricsText = formatPrometheusMetrics();
  assert.match(metricsText, /# TYPE portfolio_http_requests_total counter/);
  assert.match(metricsText, /portfolio_http_requests_total\{method="GET",route="\/api\/profile",status="2xx"\}/);
  assert.match(metricsText, /# TYPE portfolio_http_request_duration_ms histogram/);
  assert.match(metricsText, /portfolio_unique_visitors_today /);
  assert.match(metricsText, /portfolio_cv_pdf_views_total /);
  assert.match(metricsText, /portfolio_nodejs_eventloop_lag_p95_ms /);

  const snapshot = await buildObservabilitySnapshot(
    [
      {
        cpuPercent: 12,
        memoryUsedMb: 512,
        memoryTotalMb: 2048,
        httpRequestsTotal: 1,
        httpErrorsTotal: 0,
        avgLatencyMs: 14,
        uptimeSeconds: 120,
        recordedAt: new Date().toISOString(),
      },
    ],
    {
      todayUnique: 3,
      last7dUnique: 9,
      dailySeries: [
        { day: '2026-12-03', uniqueCount: 6 },
        { day: '2026-12-04', uniqueCount: 3 },
      ],
    }
  );

  assert.equal(snapshot.scrapeEndpoint, '/metrics');
  assert.equal(snapshot.series.length, 2);
  assert.ok(snapshot.targets.length >= 2);
  assert.ok(snapshot.current.httpRequestsTotal >= 1);
  assert.equal(snapshot.visitors.todayUnique, 3);
  assert.equal(snapshot.visitors.last7dUnique, 9);
  assert.ok(snapshot.latencyDistribution.length === 6);
  assert.ok(snapshot.current.cvViewsTotal >= 1);
});
