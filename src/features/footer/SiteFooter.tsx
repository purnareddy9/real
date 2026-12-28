import { Building2 } from 'lucide-react';
import { appEnv } from '@/app/config/env';
import {
  FOOTER_COLUMNS,
  type FooterLinkTarget,
} from '@/features/footer/footerMeta';

interface SiteFooterProps {
  onNavigateTarget: (target: FooterLinkTarget) => void;
}

export function SiteFooter({ onNavigateTarget }: SiteFooterProps) {
  const year = 2026;

  return (
    <footer
      aria-label="Site Footer"
      className="no-print relative z-10 mt-12 border-t border-white/75 dark:border-slate-800/70 bg-white/45 dark:bg-slate-950/48 backdrop-blur-md"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Compact Brand Column */}
          <div className="lg:col-span-4 space-y-3 max-w-sm">
            <button
              type="button"
              onClick={() => onNavigateTarget({ kind: 'tab', tab: 'home' })}
              className="inline-flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1f242b] text-white shadow-xs">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="leading-none">
                <span className="block font-editorial text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  PropValue<span className="text-[var(--brand-primary)]">.</span>
                </span>
                <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Transparent Property Intelligence
                </span>
              </span>
            </button>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Local-first Indian real estate cost calculator, builder vs investor quote comparison, home loan prepayment scheduler, and salary tax planner.
            </p>
          </div>

          {/* 4 Required Link Columns */}
          <nav
            aria-label="Footer Navigation"
            className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading} className="space-y-2.5">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-primary)]">
                  {col.heading}
                </h2>
                <ul className="space-y-1.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <button
                        type="button"
                        onClick={() => onNavigateTarget(link.target)}
                        className="text-left text-xs text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors cursor-pointer"
                      >
                        {link.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Copyright & Version Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5 text-[11px] text-[var(--text-muted)]">
          <p>
            © {year} {appEnv.appTitle}. Illustrative financial &amp; tax calculations stored locally in your browser.
          </p>
          <p>
            v{appEnv.appVersion} ·{' '}
            <button
              type="button"
              onClick={() => onNavigateTarget({ kind: 'info', pageId: 'disclaimer' })}
              className="underline hover:text-[var(--text-primary)] cursor-pointer"
            >
              Read Disclaimer
            </button>
          </p>
        </div>
      </div>
    </footer>
  );
}
