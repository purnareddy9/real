import skylineBackdropUrl from '@/assets/skyline-backdrop.jpg';

/**
 * Fixed low-contrast monochrome grey skyline & undulating mist backdrop.
 * Gently visible behind frosted-glass panels, inputs, and footer while scrolling.
 */
export function HighRiseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-[#eff3f8] dark:bg-[#090e1a]"
    >
      <img
        src={skylineBackdropUrl}
        alt=""
        decoding="async"
        className="h-full w-full object-cover object-bottom opacity-85 contrast-[1.05] dark:opacity-25 dark:invert dark:hue-rotate-180"
      />
      {/* Gentle atmospheric veil so foreground text across panels and footer stays crisp */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#f5f7fa]/35 via-transparent to-slate-900/5 dark:from-[#090e1a]/55 dark:via-[#090e1a]/30 dark:to-[#090e1a]/65" />
    </div>
  );
}
