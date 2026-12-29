const SKEL_CHAOS = [
  "md:-rotate-[0.6deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.6deg]",
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.3deg]",
];

export function InventoryVaultSkeleton() {
  return (
    <div
      className="flex flex-col"
      role="status"
      aria-label="Loading inventory vault"
    >
      {/* Portfolio Dashboard Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5 mb-8">
        <div className="p-cut-sm bg-card border border-border-strong p-5 sm:p-6 flex flex-col justify-between gap-5 md:-rotate-[0.4deg]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 bg-muted p-halftone p-skew" />
              <div className="h-5 w-24 bg-muted border border-border-strong p-skew" />
            </div>
            <div className="h-10 w-52 bg-muted p-halftone" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border-strong">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <div className="h-2.5 w-14 bg-muted/70" />
                  <div className="h-4 w-16 bg-muted p-halftone" />
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="w-full h-2.5 p-skew bg-muted p-halftone border border-border-strong" />
            <div className="w-full h-1.5 p-skew bg-muted border border-border" />
          </div>
        </div>

        <div className="p-cut-sm bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3 md:rotate-[0.45deg]">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 bg-muted p-halftone p-skew" />
            <div className="h-6 w-28 bg-muted border border-border-strong p-skew" />
          </div>
          <div className="flex flex-col gap-2 flex-1 justify-center">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 p-cut-sm bg-background border border-border-strong"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-5 h-4 bg-muted" />
                  <div className="w-9 h-9 rounded-[2px] bg-muted p-halftone border border-border-strong shrink-0" />
                  <div className="flex flex-col gap-1.5">
                    <div className="h-3.5 w-28 bg-muted p-halftone" />
                    <div className="h-2.5 w-20 bg-muted/70" />
                  </div>
                </div>
                <div className="h-4 w-16 bg-muted shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tier Section & Unit Cards Grid Skeleton */}
      <div className="flex flex-col gap-8">
        {[6, 6].map((cardCount, sectionIdx) => (
          <div key={sectionIdx} className="flex flex-col gap-4">
            <div className="flex items-center gap-3 pb-2 border-b border-border-strong">
              <div className="h-6 w-24 p-skew bg-muted p-halftone border border-border-strong" />
              <div className="h-5 w-16 p-skew bg-muted/70 border border-border" />
              <div className="hidden md:flex items-center gap-2 ml-4">
                <div className="h-3 w-24 bg-muted/60" />
                <div className="w-20 h-2 p-skew bg-muted border border-border" />
              </div>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-5">
              {Array.from({ length: cardCount }).map((_, idx) => (
                <div
                  key={idx}
                  className={`bg-card border-2 border-border-strong p-cut-sm overflow-hidden flex flex-col h-full ${
                    SKEL_CHAOS[idx % SKEL_CHAOS.length]
                  }`}
                >
                  <div className="w-full aspect-square bg-muted p-halftone border-b border-border-strong relative p-2 flex items-start justify-end gap-1.5">
                    <div className="h-4 w-11 p-skew bg-card border border-border-strong" />
                    <div className="h-4 w-7 p-skew bg-card border border-border-strong" />
                  </div>
                  <div className="flex flex-col flex-1 p-2.5 gap-2 bg-card">
                    <div className="h-4 w-14 p-skew bg-muted border border-border" />
                    <div className="mt-auto pt-1 flex flex-col gap-2">
                      <div className="h-5 w-20 bg-muted p-halftone" />
                      <div className="grid grid-cols-2 divide-x divide-border pt-1.5 border-t border-border-strong">
                        <div className="flex flex-col gap-1 pr-2">
                          <div className="h-2 w-8 bg-muted/60" />
                          <div className="h-3 w-7 bg-muted" />
                        </div>
                        <div className="flex flex-col gap-1 pl-2">
                          <div className="h-2 w-8 bg-muted/60" />
                          <div className="h-3 w-9 bg-muted" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
