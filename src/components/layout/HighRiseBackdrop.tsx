import skylineBackdropUrl from '@/assets/skyline-backdrop.jpg';

/**
 * Fixed low-contrast monochrome grey skyline & undulating mist backdrop.
 * Uses 100lvh + GPU layer pinning so mobile browser chrome resize never shifts the skyline.
 */
export function HighRiseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed top-0 left-0 right-0 h-[100lvh] min-h-screen z-0 overflow-hidden select-none bg-[#eff3f8] dark:bg-[#090e1a] will-change-transform [transform:translate3d(0,0,0)]"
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
