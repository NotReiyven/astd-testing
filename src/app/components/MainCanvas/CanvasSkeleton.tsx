const SKEL_TILTS = [
  "md:-rotate-[0.55deg]",
  "md:rotate-[0.45deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.2deg]",
  "md:rotate-[0.35deg]",
];

export function CanvasSkeleton({
  viewMode,
}: {
  viewMode: "grid" | "list" | "compact";
}) {
  if (viewMode === "list" || viewMode === "compact") {
    const isCompact = viewMode === "compact";

    return (
      <div className="w-full p-cut-sm border border-border-strong bg-card overflow-hidden">
        {[...Array(isCompact ? 15 : 8)].map((_, i) => (
          <div
            key={i}
            className={`flex md:grid ${
              isCompact
                ? "md:grid-cols-[minmax(0,1fr)_130px_56px_64px_190px]"
                : "md:grid-cols-[44px_minmax(0,1fr)_130px_56px_64px_190px]"
            } items-center border-b border-border last:border-b-0 ${
              isCompact ? "min-h-[38px] px-4 py-1.5" : "min-h-[60px] px-4 py-2.5"
            } gap-4`}
          >
            {!isCompact && (
              <div className="hidden md:flex items-center justify-center">
                <div className="w-10 h-10 rounded-[2px] bg-muted p-halftone border border-border-strong" />
              </div>
            )}

            <div className="flex flex-col justify-center gap-1.5 flex-1 min-w-0">
              <div className="h-3.5 w-2/3 bg-muted p-halftone" />
              {!isCompact && <div className="h-2.5 w-1/3 bg-muted/70" />}
            </div>

            <div className="hidden md:flex justify-end">
              <div className="h-3.5 w-16 bg-muted p-halftone" />
            </div>

            <div className="hidden md:flex justify-center">
              <div className="h-3 w-8 bg-muted/80" />
            </div>

            <div className="hidden md:flex justify-center">
              <div className="h-3 w-10 bg-muted/80" />
            </div>

            <div className="hidden md:flex pl-4 border-l border-border">
              <div className="h-3 w-24 bg-muted/60" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="grid gap-4 w-full"
      style={{
        gridTemplateColumns:
          window.innerWidth >= 768
            ? "repeat(auto-fill, minmax(200px, 1fr))"
            : "repeat(auto-fill, minmax(min(100%, 155px), 1fr))",
      }}
    >
      {[...Array(12)].map((_, i) => (
        <div
          key={i}
          className={`flex flex-col h-[285px] md:h-[345px] p-cut-sm bg-card border-2 border-border-strong overflow-hidden ${
            SKEL_TILTS[i % SKEL_TILTS.length]
          }`}
        >
          <div className="w-full aspect-square bg-muted p-halftone border-b border-border-strong flex items-start justify-end p-2">
            <div className="h-4 w-11 p-skew bg-card border border-border-strong" />
          </div>
          <div className="p-2.5 flex flex-col gap-2 flex-1">
            <div className="h-4 bg-muted p-skew border border-border w-16" />
            <div className="mt-auto pt-2 border-t border-border-strong flex flex-col gap-2">
              <div className="h-5 bg-muted p-halftone w-24" />
              <div className="grid grid-cols-2 divide-x divide-border pt-1.5 border-t border-border">
                <div className="pr-2 flex flex-col gap-1">
                  <div className="h-2 w-8 bg-muted/60" />
                  <div className="h-3 w-6 bg-muted" />
                </div>
                <div className="pl-2 flex flex-col gap-1">
                  <div className="h-2 w-10 bg-muted/60" />
                  <div className="h-3 w-12 bg-muted" />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
