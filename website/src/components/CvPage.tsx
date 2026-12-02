import { useEffect, useState } from 'react';
import {
  Briefcase,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GraduationCap,
  Linkedin,
  Maximize2,
  Printer,
  Wrench,
  X,
} from 'lucide-react';
import { CV_MOCK_DATA } from '../data/techStackContent';
import { CvProfileState, UploadedPdfMeta, formatFileSize } from '../utils/cvProfile';

interface CvPageProps {
  profile: CvProfileState;
  pdfMeta: UploadedPdfMeta | null;
}

export function CvPage({ profile, pdfMeta }: CvPageProps) {
  const [fullCvOpen, setFullCvOpen] = useState(false);

  const hasPublishedPdf = Boolean(pdfMeta);
  const pdfUrl = '/api/cv.pdf';
  const pdfFileName = pdfMeta?.fileName ?? 'cv.pdf';

  useEffect(() => {
    if (!fullCvOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullCvOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullCvOpen]);

  const primaryEducation = CV_MOCK_DATA.education[0];
  const primaryExperience = CV_MOCK_DATA.experience[1] ?? CV_MOCK_DATA.experience[0];

  return (
    <section className="py-12 lg:py-16 bg-zinc-50 dark:bg-zinc-950 min-h-[calc(100vh-8rem)]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Curriculum Vitae Showcase
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 [text-wrap:balance]">
              {profile.fullName} — {profile.headline}
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 dark:tracking-[0.01em]">
              {profile.location} · {profile.availability}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setFullCvOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Open Full CV</span>
            </button>

            {hasPublishedPdf && (
              <a
                href={pdfUrl}
                download={pdfFileName}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </a>
            )}

            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Linkedin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>LinkedIn</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
            </a>
          </div>
        </div>

        {/* Concise Read-Only Showcase Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Short CV Executive Summary */}
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Executive Summary
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Snapshot of background, education, and operational focus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullCvOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Inspect complete CV</span>
              </button>
            </div>

            <p className="text-sm sm:text-base text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {profile.introBio}
            </p>

            <div className="grid grid-cols-1 gap-4 pt-2">
              {primaryEducation && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <GraduationCap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Education</span>
                    </span>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {primaryEducation.period}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                    {primaryEducation.program}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {primaryEducation.highlights}
                  </p>
                </div>
              )}

              {primaryExperience && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Recent Operations</span>
                    </span>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {primaryExperience.period}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                    {primaryExperience.role}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {primaryExperience.summary}
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-4 space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <Wrench className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Core Capabilities</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {CV_MOCK_DATA.skills.map((skill) => (
                    <div key={skill.group} className="space-y-0.5">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {skill.group}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {skill.items}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Full CV Document Card & GitHub Highlights */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    Full Curriculum Vitae
                  </h2>
                </div>
                {pdfMeta && (
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {formatFileSize(pdfMeta.sizeBytes)}
                  </span>
                )}
              </div>

              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {hasPublishedPdf
                  ? `Open the full published PDF (${pdfFileName}) in the document viewer or download a copy directly.`
                  : 'Open the full structured CV view to inspect complete education history, workplace internships, and technical credentials.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setFullCvOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Open Full CV</span>
                </button>

                {hasPublishedPdf && (
                  <a
                    href={pdfUrl}
                    download={pdfFileName}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </a>
                )}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  LinkedIn
                </span>
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline underline-offset-4 truncate"
                >
                  <span className="truncate">
                    {profile.linkedinUrl.replace(/^https?:\/\//, '')}
                  </span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>

            {/* Selected GitHub Repositories */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <FolderGit2 className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    GitHub Repositories
                  </h2>
                </div>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {profile.repos.length}
                </span>
              </div>

              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
                {profile.repos.map((repo) => (
                  <li key={repo.id} className="py-3.5 space-y-1">
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline underline-offset-4 break-all"
                    >
                      <span>{repo.label}</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400 dark:text-zinc-500 shrink-0" />
                    </a>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {repo.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Full CV Modal Lightbox */}
      {fullCvOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${profile.fullName} Full Curriculum Vitae`}
          className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setFullCvOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-zinc-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                  {hasPublishedPdf
                    ? `${profile.fullName} — ${pdfFileName}`
                    : `${profile.fullName} — Complete Curriculum Vitae`}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasPublishedPdf ? (
                  <a
                    href={pdfUrl}
                    download={pdfFileName}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print CV</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFullCvOpen(false)}
                  aria-label="Close full CV viewer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Modal Content */}
            {hasPublishedPdf ? (
              <iframe
                title={`Full PDF CV of ${profile.fullName}`}
                src={pdfUrl}
                className="w-full h-[78vh] bg-zinc-100 dark:bg-zinc-950"
              />
            ) : (
              <div className="overflow-y-auto p-6 sm:p-10 space-y-8 bg-white dark:bg-zinc-900">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                      {profile.fullName}
                    </h2>
                    <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
                      {profile.headline}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {profile.location} · {profile.availability}
                    </p>
                  </div>
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-4"
                  >
                    <span>{profile.linkedinUrl.replace(/^https?:\/\//, '')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Profile
                  </h3>
                  <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {profile.introBio}
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Experience &amp; Operations
                  </h3>
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
                    {CV_MOCK_DATA.experience.map((item) => (
                      <div key={item.role} className="py-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                            {item.role}
                          </p>
                          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {item.period}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {item.context}
                        </p>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Education
                  </h3>
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
                    {CV_MOCK_DATA.education.map((item) => (
                      <div key={item.program} className="py-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                            {item.program}
                          </p>
                          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {item.period}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {item.institution}
                        </p>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          {item.highlights}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Technical Matrix
                  </h3>
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
                    {CV_MOCK_DATA.skills.map((skill) => (
                      <div
                        key={skill.group}
                        className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4"
                      >
                        <span className="sm:col-span-4 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {skill.group}
                        </span>
                        <span className="sm:col-span-8 text-sm text-zinc-600 dark:text-zinc-300">
                          {skill.items}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Selected Repositories
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.repos.map((repo) => (
                      <li
                        key={repo.id}
                        className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1"
                      >
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                        >
                          <span>{repo.label}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          {repo.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
