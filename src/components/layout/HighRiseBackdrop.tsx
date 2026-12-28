const LOW_GREY_TOWERS = [
  { x: 18, y: 120, w: 72, h: 140 },
  { x: 102, y: 78, w: 94, h: 182 },
  { x: 210, y: 102, w: 78, h: 158 },
  { x: 304, y: 46, w: 112, h: 214, topW: 62, topH: 20 },
  { x: 432, y: 90, w: 86, h: 170 },
  { x: 534, y: 60, w: 104, h: 200, topW: 58, topH: 18 },
  { x: 656, y: 108, w: 88, h: 152 },
  { x: 760, y: 34, w: 122, h: 226, topW: 70, topH: 22 },
  { x: 900, y: 82, w: 96, h: 178 },
  { x: 1012, y: 54, w: 108, h: 206, topW: 60, topH: 18 },
  { x: 1138, y: 96, w: 84, h: 164 },
  { x: 1238, y: 44, w: 118, h: 216, topW: 66, topH: 20 },
  { x: 1372, y: 86, w: 92, h: 174 },
  { x: 1478, y: 112, w: 108, h: 148 },
];

export function HighRiseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-gradient-to-b from-[#f3f5f8] via-[#ebeef3] to-[#e4e8ef] dark:from-[#0b101b] dark:via-[#101726] dark:to-[#151e30]"
    >
      {/* Low-contrast cool grey high-rise skyline occupying only the bottom 25% of screen height */}
      <svg
        className="absolute inset-x-0 bottom-0 h-[25vh] min-h-[140px] max-h-[260px] w-full text-slate-400/35 dark:text-slate-500/25"
        viewBox="0 0 1600 260"
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <linearGradient id="low-grey-skyline" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.65" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        <g fill="url(#low-grey-skyline)">
          {LOW_GREY_TOWERS.map((t) => (
            <g key={t.x}>
              <rect x={t.x} y={t.y} width={t.w} height={t.h} rx="2" />
              {t.topW && t.topH && (
                <rect
                  x={t.x + (t.w - t.topW) / 2}
                  y={t.y - t.topH}
                  width={t.topW}
                  height={t.topH}
                  rx="1.5"
                />
              )}
            </g>
          ))}
        </g>

        {/* Subtle pale floor bands so silhouette reads clearly as modern apartments */}
        <g fill="white" fillOpacity="0.35">
          {LOW_GREY_TOWERS.map((t) =>
            [0, 1, 2, 3, 4].map((row) => (
              <rect
                key={`${t.x}-${row}`}
                x={t.x + 12}
                y={t.y + 16 + row * 22}
                width={Math.max(16, t.w - 24)}
                height="4"
                rx="1"
              />
            ))
          )}
        </g>
      </svg>
    </div>
  );
}
