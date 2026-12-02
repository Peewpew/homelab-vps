/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onIdTokenChanged } from 'firebase/auth';
import { Moon, Sun } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  CvProfileState,
  PORTFOLIO_PROFILE,
  UploadedPdfMeta,
} from './utils/cvProfile';
import { PortfolioPage, TopBar } from './components/TopBar';
import { HomePage } from './components/HomePage';
import { CvPage } from './components/CvPage';
import { TechStackPage } from './components/TechStackPage';
import { ObservabilityPage } from './components/ObservabilityPage';
import { OwnerPage } from './components/OwnerPage';

type AppPage = PortfolioPage | 'owner';
type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'portfolio-theme';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function readPageFromHash(): AppPage {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'cv') return 'cv';
  if (hash === 'stack' || hash === 'tech-stack') return 'stack';
  if (hash === 'observability' || hash === 'metrics') return 'observability';
  if (hash === 'owner') return 'owner';
  return 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(readPageFromHash);
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [profile, setProfile] = useState<CvProfileState>(PORTFOLIO_PROFILE);
  const [pdfMeta, setPdfMeta] = useState<UploadedPdfMeta | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [ownerClaimed, setOwnerClaimed] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);

  const verifyAuthStatus = useCallback(async (token: string | null) => {
    setAuthChecking(Boolean(token));
    try {
      const res = await fetch('/api/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        isOwner?: boolean;
        email?: string | null;
        ownerClaimed?: boolean;
      };
      setOwnerClaimed(Boolean(data.ownerClaimed));
      setIsOwner(Boolean(data.authenticated && data.isOwner));
      if (data.email) {
        setUserEmail(data.email);
      }
    } catch {
      // Ignore auth status errors on initial public render
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(readPageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/api/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { profile?: CvProfileState; pdfMeta?: UploadedPdfMeta | null } | null
        ) => {
          if (!active || !data) return;
          if (data.profile) setProfile(data.profile);
          setPdfMeta(data.pdfMeta ?? null);
        }
      )
      .catch(() => {
        // Keep bundled fallback profile if server is unreachable
      });

    verifyAuthStatus(null);

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setAuthToken(null);
        setUserEmail(null);
        setIsOwner(false);
        return;
      }
      try {
        const token = await user.getIdToken();
        if (!active) return;
        setAuthToken(token);
        setUserEmail(user.email ?? null);
        await verifyAuthStatus(token);
      } catch {
        if (!active) return;
        setAuthToken(null);
        setIsOwner(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [verifyAuthStatus]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNavigate = (page: AppPage) => {
    setActivePage(page);
    window.history.replaceState(null, '', `#${page}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100">
      <TopBar
        brandName={profile.fullName}
        activePage={activePage}
        linkedinUrl={profile.linkedinUrl}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            profile={profile}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'cv' && <CvPage profile={profile} pdfMeta={pdfMeta} />}

        {activePage === 'stack' && <TechStackPage />}

        {activePage === 'observability' && <ObservabilityPage />}

        {activePage === 'owner' && (
          <OwnerPage
            profile={profile}
            pdfMeta={pdfMeta}
            authToken={authToken}
            userEmail={userEmail}
            isOwner={isOwner}
            ownerClaimed={ownerClaimed}
            authChecking={authChecking}
            onAuthTokenRefresh={async (token, email) => {
              setAuthToken(token);
              setUserEmail(email);
              await verifyAuthStatus(token);
            }}
            onSignedOut={() => {
              setAuthToken(null);
              setUserEmail(null);
              setIsOwner(false);
            }}
            onProfileUpdated={setProfile}
            onPdfUpdated={setPdfMeta}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 py-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {profile.fullName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.headline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('home');
              }}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Home
            </a>
            <a
              href="#cv"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('cv');
              }}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              CV
            </a>
            <a
              href="#stack"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('stack');
              }}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Tech Stack
            </a>
            <a
              href="#observability"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('observability');
              }}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Observability
            </a>
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              LinkedIn
            </a>
            <a
              href="#owner"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('owner');
              }}
              className="text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Owner Access
            </a>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-md transition-colors whitespace-nowrap shrink-0"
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
        </div>
      </footer>
    </div>
  );
}
