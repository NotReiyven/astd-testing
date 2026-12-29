import { Compass, ArrowLeft, Calculator } from "lucide-react";
import { usePrefersReducedMotion } from "../../lib/motionTokens";

export function NotFoundChannel() {
  const reducedMotion = usePrefersReducedMotion();

  const handleGoToValueList = () => {
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "value-list" })
    );
  };

  const handleOpenCalculator = () => {
    window.dispatchEvent(new Event("open-analyzer"));
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center select-none bg-background min-h-[400px]">
      <div className="w-14 h-14 rounded-[12px] bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-5 shadow-sm">
        <Compass className={`w-7 h-7 ${reducedMotion ? "" : "animate-pulse"}`} />
      </div>

      <span className="text-[11px] font-mono font-semibold tracking-[0.14em] uppercase text-muted-foreground mb-2">
        Error 404
      </span>

      <h1 className="text-[24px] sm:text-[28px] font-semibold text-foreground tracking-tight mb-2.5">
        Page not found
      </h1>

      <p className="text-[13.5px] text-muted-foreground max-w-md mb-7 leading-relaxed">
        The destination you are trying to reach doesn&apos;t exist or has moved.
        Return to the live Value List or open the Trade Analyzer below.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={handleGoToValueList}
          className="inline-flex items-center gap-2 px-4 h-9 rounded-[6px] bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Value List
        </button>

        <button
          type="button"
          onClick={handleOpenCalculator}
          className="inline-flex items-center gap-2 px-4 h-9 rounded-[6px] bg-secondary hover:bg-accent text-secondary-foreground text-[13px] font-semibold border border-border shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
        >
          <Calculator className="w-4 h-4" />
          Open Trade Analyzer
        </button>
      </div>
    </div>
  );
}
