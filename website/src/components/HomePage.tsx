import { ArrowRight, ExternalLink, FileText, Layers, Moon, Sun } from 'lucide-react';
import { CvProfileState } from '../utils/cvProfile';
import { HERO_WORKSPACE_IMAGE } from '../data/techStackContent';
import { PortfolioPage } from './TopBar';
import { ResilientImage } from './ResilientImage';

interface HomePageProps {
  profile: CvProfileState;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (page: PortfolioPage) => void;
}

export function HomePage({ profile, theme, onToggleTheme, onNavigate }: HomePageProps) {
  return (
    <div>
      {/* Hero Introduction */}
      <section className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    <span>{profile.location}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-600 dark:text-blue-400">{profile.availability}</span>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Light mode</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-zinc-600" />
                        <span>Dark mode</span>
                      </>
                    )}
                  </button>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 leading-[1.08] [text-wrap:balance]">
                  Hi, I’m {profile.fullName}. {profile.headline}.
                </h1>

                <p className="text-base text-zinc-600 dark:text-zinc-300 dark:tracking-[0.01em] leading-relaxed max-w-xl">
                  {profile.introBio}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('cv')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <FileText className="w-4 h-4" />
                  <span>View CV &amp; Links</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('stack')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <Layers className="w-4 h-4" />
                  <span>Explore Tech Stack</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-[440px] aspect-square rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                <ResilientImage
                  src={HERO_WORKSPACE_IMAGE}
                  alt={`Portrait of ${profile.fullName} — ${profile.headline}`}
                  fallbackTitle={`${profile.fullName} — ${profile.headline}`}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Highlights Strip Below Hero */}
          <div className="mt-12 pt-8 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Containers</p>
              <p className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-100 tracking-tight">
                Docker &amp; Compose
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                App &amp; Postgres stacks
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Orchestration</p>
              <p className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-100 tracking-tight">
                Kubernetes &amp; Ansible
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Deployments, probes &amp; rolling updates
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Version Control</p>
              <p className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-100 tracking-tight">
                Git &amp; GitHub Actions
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Clean branching &amp; CI verification
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Systems</p>
              <p className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-100 tracking-tight">
                Ubuntu Linux &amp; Nginx
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Self-hosted VPS &amp; systemd services
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Selected Repositories */}
      <section className="py-14 lg:py-16 bg-zinc-50 dark:bg-zinc-950">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Featured Repositories
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                Selected GitHub work
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cv')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>See full CV &amp; links</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {profile.repos.map((repo) => (
              <a
                key={repo.id}
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-2xl p-6 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                    {repo.label}
                  </span>
                  <ExternalLink className="w-4 h-4 text-zinc-400 dark:text-zinc-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0" />
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {repo.description}
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
